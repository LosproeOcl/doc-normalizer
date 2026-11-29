const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const source = readFileSync(resolve(__dirname, "../../web/static/app.js"), "utf8");

function loadPdf() {
  const nodes = new Map();
  const document = {
    getElementById(id) {
      if (!nodes.has(id)) {
        nodes.set(id, {
          value: "1", style: {}, disabled: false,
          getContext: () => ({}),
          addEventListener() {},
        });
      }
      return nodes.get(id);
    },
  };
  const context = vm.createContext({ document, localStorage: { getItem: () => null } });
  const startup = source.indexOf("const queryLang =");
  assert.notEqual(startup, -1);
  vm.runInContext(source.slice(0, startup), context);
  const pdf = vm.runInContext(`({state, syncBatchSelection, downloadCurrentPdf,
    downloadSelectedPdf, downloadAllPdf})`, context);
  document.getElementById("pdf-mode").value = "scan";
  return { ...pdf, context, get: (id) => document.getElementById(id) };
}

function item(id, { selected = true, complete = true, calibrated = true } = {}) {
  return { id, selected, calibrated, result: complete ? { result_id: id } : null };
}

test("selected export includes every selected page in queue order", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a"), item("b", { selected: false }), item("c")];
  pdf.state.result = pdf.state.batchFiles[0].result;
  pdf.state.displayMode = "opencv";
  pdf.get("pdf-mode").value = "rectified";
  pdf.syncBatchSelection();
  let request;
  pdf.context.downloadBlob = async (url, options, filename) => {
    request = { url, payload: JSON.parse(options.body), filename };
  };
  await pdf.downloadSelectedPdf();
  assert.deepEqual(request, { url: "/api/pdf", payload: {
    result_ids: ["a", "c"], mode: "rectified", view: "opencv",
  }, filename: "document-selected.pdf" });
  assert.match(pdf.get("status").textContent, /2 页/);
});

test("selected pending pages are not silently omitted", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a"), item("b", { complete: false })];
  pdf.syncBatchSelection();
  let calls = 0;
  pdf.context.downloadBlob = async () => { calls += 1; };
  await pdf.downloadSelectedPdf();
  assert.equal(calls, 0);
  assert.match(pdf.get("status").textContent, /1 张图片未完成分析/);
  assert.equal(pdf.get("batch-selected").textContent, "已选 2 张");
});

test("export all does not silently omit failed or pending pages", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a"), item("failed", { complete: false, selected: false })];
  let calls = 0;
  pdf.context.downloadBlob = async () => { calls += 1; };
  await pdf.downloadAllPdf();
  assert.equal(calls, 0);
  assert.match(pdf.get("status").textContent, /未完成分析/);
});

test("uncalibrated pages still block batch export", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a"), item("b", { calibrated: false })];
  let calls = 0;
  pdf.context.downloadBlob = async () => { calls += 1; };
  await pdf.downloadAllPdf();
  assert.equal(calls, 0);
  assert.match(pdf.get("status").textContent, /1 页未校准/);
});

test("all export buttons stay locked even if selection changes while exporting", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a")];
  pdf.state.result = pdf.state.batchFiles[0].result;
  pdf.syncBatchSelection();
  let finish;
  let calls = 0;
  pdf.context.downloadBlob = () => {
    calls += 1;
    return new Promise((resolve) => { finish = resolve; });
  };
  const running = pdf.downloadCurrentPdf();
  pdf.syncBatchSelection();
  for (const id of ["pdf-current", "pdf-selected", "pdf-all"]) {
    assert.equal(pdf.get(id).disabled, true, id);
  }
  await pdf.downloadAllPdf();
  assert.equal(calls, 1);
  finish();
  await running;
  for (const id of ["pdf-current", "pdf-selected", "pdf-all"]) {
    assert.equal(pdf.get(id).disabled, false, id);
  }
});

test("single-page export keeps its result, mode, view and filename", async () => {
  const pdf = loadPdf();
  pdf.state.result = { result_id: "current" };
  pdf.state.displayMode = "quad";
  pdf.get("pdf-mode").value = "original";
  let request;
  pdf.context.downloadBlob = async (url, _options, filename) => {
    request = { url, filename };
  };
  await pdf.downloadCurrentPdf();
  assert.deepEqual(request, { url: "/api/pdf/current?mode=original&view=quad", filename: "document.pdf" });
});

test("a failed export shows its error and allows retry", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a")];
  pdf.state.result = pdf.state.batchFiles[0].result;
  pdf.syncBatchSelection();
  pdf.context.downloadBlob = async () => { throw new Error("PDF generation failed"); };
  await pdf.downloadAllPdf();
  assert.equal(pdf.get("status").textContent, "PDF generation failed");
  assert.equal(pdf.get("pdf-all").disabled, false);
  let calls = 0;
  pdf.context.downloadBlob = async () => { calls += 1; };
  await pdf.downloadAllPdf();
  assert.equal(calls, 1);
});

test("finishing a download respects the current empty queue", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a")];
  pdf.state.result = pdf.state.batchFiles[0].result;
  pdf.syncBatchSelection();
  let finish;
  pdf.context.downloadBlob = () => new Promise((resolve) => { finish = resolve; });
  const running = pdf.downloadAllPdf();
  pdf.state.result = null;
  pdf.state.batchFiles = [];
  pdf.syncBatchSelection();
  finish();
  await running;
  for (const id of ["pdf-current", "pdf-selected", "pdf-all"]) {
    assert.equal(pdf.get(id).disabled, true, id);
  }
});

test("no selected pages produces no download", async () => {
  const pdf = loadPdf();
  pdf.state.batchFiles = [item("a", { selected: false })];
  let calls = 0;
  pdf.context.downloadBlob = async () => { calls += 1; };
  await pdf.downloadSelectedPdf();
  assert.equal(calls, 0);
  assert.match(pdf.get("status").textContent, /没有可导出/);
});
