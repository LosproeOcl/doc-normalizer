# 推理鲁棒性调优记录

## 范围

本次改动只涉及模型/推理侧，不改动前端交互与样式、不改动训练流程、`split_v5` 冻结划分与任何测试集指标记录。

- 分支：`feat/inference-robustness`（从 `main` 切出，未改动 `main`）
- 提交 1：`ddbf62d feat(classify): add optional CNN inference TTA (default none)`
- 提交 2：`68e94a3 fix(web): guard routing thresholds and expose confidence diagnostics`
- 提交 3：本记录文档

## 改动内容

1. `src/docnorm/classify/cnn.py`：`CnnClassifier.predict_proba(..., tta=)` / `predict(..., tta=)` 新增可选推理期 TTA，策略与 `scripts/eval_cnn.py::variants` 同源（`none` / `scales` / `crops` / `all`），默认 `none` 时逐字保留原前向路径。
2. `web/services.py`：`_cnn_scores` 支持 `DOCNORM_CNN_TTA` 与 `classify.infer_tta`；三个路由阈值统一做环境变量覆盖、非法值回退与越界截断；routing 新增纯观测字段 `confidence_margin`；门控或分类器不可用时标记 `uncertain=True`；`model_status()` 暴露全部推理开关。
3. `configs/default.yaml`、`configs/README.md`、`docs/03-架构设计.md`：新增 `classify.infer_tta` 配置说明与环境变量说明，未改动任何既有数值。
4. 新增 `tests/unit/test_inference_tuning.py`，并在 `tests/unit/test_cnn.py` 增加 TTA 契约测试。

## 回退开关

| 开关 | 默认值 | 作用 |
|---|---|---|
| `DOCNORM_CNN_TTA` / `classify.infer_tta` | `none` | 内容分类 TTA；`0/false/off/no` 亦视为 `none` |
| `DOCNORM_GATE_THRESHOLD` | `0.3` | 载体门控阈值，clamp 至 `[0,1]` |
| `DOCNORM_GATE_TTA` | `true` | 门控 -12/0/12 度旋转 TTA，原有行为 |
| `DOCNORM_GATE_MARGIN` | `0.15` | 门控阈值附近区间，clamp 至 `[0,0.5]` |
| `DOCNORM_BRANCH_LOW_CONFIDENCE` | `0.60` | 分支低置信阈值，clamp 至 `[0,1]` |

所有开关在默认配置下行为与改动前完全一致；环境变量非法时回退默认值，不抛异常。

## 验证记录

本地使用工作区 `.venv`（Python 3.11，CPU 版 PyTorch）执行，未下载数据集与模型权重。

```
$ python -m compileall -q src web scripts tests
compileall exit=0

$ python -m pytest tests/unit/test_cnn.py -q
................                                                         [100%]
16 passed in 53.63s

$ python -m pytest tests/unit/test_inference_tuning.py tests/unit/test_web.py -q -m "not requires_dataset"
...................                                                      [100%]
19 passed, 4 deselected, 1 warning in 21.26s

$ python -m pytest tests/unit -q -m "not requires_dataset"
........................................................................ [ 65%]
......................................                                   [100%]
110 passed, 4 deselected, 5 warnings in 28.14s
```

警告均来自依赖版本（`starlette.testclient` 的 httpx 弃用提示、scikit-learn 1.9 的 `SVC(probability=True)` 弃用提示），与本次改动无关。

## 指标口径声明

- **未重新评估测试集**，因此不声称任何指标提升。
- `split_v5` 冻结为 train 349 / val 51 / test 72，保持不变。
- v5 一次性评估 93.06% / 宏 F1 92.65% 及 Wilson 下界 84.8% 的既有披露保持原样；v4 与 v5 不可直接比较。
- 如需量化 TTA 收益，只能在验证集 51 张上用 `scripts/eval_cnn.py --tta <策略>` 复核；本次因本地无数据集与 `runs/` 权重未执行。
- `confidence_margin` 仅为观测字段，不参与标签决策；`uncertain` 标记只影响前端提示，不自动跨分支切换。

## 与开放 PR 的关系

未改动开放 PR #2（传统基线分组 CV 调参）、#3–#6（前端交互/样式/批量/PDF）涉及的文件范围；`web/services.py` 仅修改路由阈值与分类调用区域，未触碰 PDF、标注与批量校准逻辑。
