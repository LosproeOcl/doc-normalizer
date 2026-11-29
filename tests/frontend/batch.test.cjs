const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { File } = require("node:buffer");
const { test } = require("node:test");
const vm = require("node:vm");

const source = readFileSync(resolve(__dirname, "../../web/static/app.js"), "utf8");

function loadQueue() {
  const nodes = new Map();
  const document = {
    getElementById(id) {
      if (!nodes.has(id)) {
        const classes = new Set();
        nodes.set(id, {
          value: "1",
          style: {},
          disabled: false,
          classList: {
            add: (...names) => names.forEach((name) => classes.add(name)),
            remove: (...names) => names.forEach((name) => classes.delete(name)),
            contains: (name) => classes.has(name),
            toggle(name, enabled) {
              if (enabled) classes.add(name);
              else classes.delete(name);
            },
          },
          getContext: () => ({ clearRect() {} }),
          addEventListener() {},
          setAttribute() {},
          removeAttribute() {},
        });
      }
      return nodes.get(id);
    },
  };
  const context = vm.createContext({ document, localStorage: { getItem: () => null },
    FormData, URL, File });
  // Skip page startup and rendering; exercise the queue's actual request and state logic.
  const startup = source.indexOf("const queryLang =");
  assert.notEqual(startup, -1);
  vm.runInContext(source.slice(0, startup), context);
  vm.runInContext(`
    renderBatch = () => { syncBatchSelection(); updateBatchControls(); };
    showResult = (result) => { state.result = result; };
  `, context);
  const queue = vm.runInContext(
    "({state, analyzeBatch, stopBatch, removeBatch, clearBatch, addFiles})", context
  );
  return { ...queue, context, get: (id) => document.getElementById(id) };
}

function item(id, result = null) {
  return { id, file: new File(["image"], `${id}.png`, { type: "image/png" }),
    url: `blob:${id}`, status: result ? "完成" : "待分析", result,
    calibrated: Boolean(result), selected: Boolean(result), error: "" };
}

test("adding a pending image keeps completed results, calibration and selection", async () => {
  const queue = loadQueue();
  const saved = { result_id: "saved" };
  const completed = item("first", saved);
  queue.state.batchFiles = [completed, item("second")];
  const requests = [];
  queue.context.fetchJSON = async (url, options) => {
    requests.push({ url, file: options.body.get("file").name });
    return { result_id: "new" };
  };
  await queue.analyzeBatch();
  assert.deepEqual(requests, [{ url: "/api/analyze", file: "second.png" }]);
  assert.equal(completed.result, saved);
  assert.equal(completed.calibrated, true);
  assert.equal(completed.selected, true);
  assert.equal(queue.state.batchResults.length, 2);
  assert.equal(queue.get("analyze-btn").disabled, true);
});

test("stop finishes the current image and resume processes only remaining images", async () => {
  const queue = loadQueue();
  queue.state.batchFiles = [item("a"), item("b"), item("c")];
  let finish;
  let calls = 0;
  queue.context.fetchJSON = () => {
    calls += 1;
    return new Promise((resolve) => { finish = resolve; });
  };
  const running = queue.analyzeBatch();
  queue.stopBatch();
  assert.equal(queue.get("stop-batch").disabled, true);
  finish({ result_id: "a" });
  await running;
  assert.equal(calls, 1);
  assert.equal(queue.state.batchFiles[1].status, "待分析");
  assert.equal(queue.get("batch-progress-value").value, 1);
  assert.equal(queue.get("batch-progress-value").max, 3);
  assert.equal(queue.state.batchRunning, false);
  queue.context.fetchJSON = async () => ({ result_id: String(++calls) });
  await queue.analyzeBatch();
  assert.equal(calls, 3);
  assert.equal(queue.state.batchFiles.every((entry) => entry.result), true);
});

test("retry sends failed images only and preserves the successful image", async () => {
  const queue = loadQueue();
  queue.state.batchFiles = [item("bad"), item("good")];
  queue.context.fetchJSON = async (_url, options) => {
    if (options.body.get("file").name === "bad.png") throw new Error("图片读取失败");
    return { result_id: "good" };
  };
  await queue.analyzeBatch();
  const saved = queue.state.batchFiles[1].result;
  assert.equal(queue.state.batchFiles[0].status, "失败");
  assert.equal(queue.get("batch-progress-value").value, 2);
  const retried = [];
  queue.context.fetchJSON = async (_url, options) => {
    retried.push(options.body.get("file").name);
    return { result_id: "retry" };
  };
  await queue.analyzeBatch();
  assert.deepEqual(retried, ["bad.png"]);
  assert.equal(queue.state.batchFiles[1].result, saved);
  assert.equal(queue.state.batchFiles[0].error, "");
});

test("clearing the queue clears the preview, corners and PDF controls", () => {
  const queue = loadQueue();
  queue.state.batchFiles = [item("saved", { result_id: "saved" })];
  queue.state.result = queue.state.batchFiles[0].result;
  queue.state.image = {};
  queue.state.quad = [[1, 1]];
  queue.state.pending = [[2, 2]];
  queue.clearBatch();
  assert.equal(queue.state.batchFiles.length, 0);
  assert.equal(queue.state.result, null);
  assert.equal(queue.state.image, null);
  assert.equal(queue.state.quad.length, 0);
  assert.equal(queue.state.pending.length, 0);
  for (const id of ["pdf-current", "pdf-selected", "pdf-all", "apply-corners", "analyze-btn"]) {
    assert.equal(queue.get(id).disabled, true, id);
  }
  assert.equal(queue.get("result-card").classList.contains("hidden"), true);
  assert.equal(queue.get("batch-progress").classList.contains("hidden"), true);
});

test("removing another image preserves the preview; removing the active one clears it", () => {
  const queue = loadQueue();
  const saved = { result_id: "active" };
  queue.state.batchFiles = [item("a", saved), item("b", { result_id: "other" })];
  queue.state.result = saved;
  queue.removeBatch("b");
  assert.equal(queue.state.result, saved);
  assert.equal(queue.get("pdf-all").disabled, false);
  queue.removeBatch("a");
  assert.equal(queue.state.result, null);
  assert.equal(queue.get("pdf-current").disabled, true);
});

test("processing prevents duplicate runs and queue mutation", async () => {
  const queue = loadQueue();
  queue.state.batchFiles = [item("a")];
  let finish;
  let calls = 0;
  queue.context.fetchJSON = () => {
    calls += 1;
    return new Promise((resolve) => { finish = resolve; });
  };
  const running = queue.analyzeBatch();
  await queue.analyzeBatch();
  queue.removeBatch("a");
  queue.clearBatch();
  queue.addFiles([new File(["image"], "extra.png", { type: "image/png" })]);
  assert.equal(calls, 1);
  assert.equal(queue.state.batchFiles.length, 1);
  assert.equal(queue.get("pick-files").disabled, true);
  assert.equal(queue.get("camera-btn").disabled, true);
  finish({ result_id: "a" });
  await running;
  assert.equal(queue.get("pick-files").disabled, false);
  assert.equal(queue.state.batchRunning, false);
});

test("finishing a run does not enable a missing camera", async () => {
  const queue = loadQueue();
  queue.state.cameraAvailable = false;
  queue.state.batchFiles = [item("a")];
  queue.context.fetchJSON = async () => ({ result_id: "a" });
  await queue.analyzeBatch();
  assert.equal(queue.get("camera-btn").disabled, true);
  assert.equal(queue.get("pick-files").disabled, false);
});
