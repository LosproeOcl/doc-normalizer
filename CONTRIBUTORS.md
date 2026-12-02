# 贡献者

本文件记录项目组成员、外部贡献者以及已完成实质评审的合并请求作者。贡献按“合并/选择性采纳/评审”三类记录；项目组角色与分工见 [`README.md`](README.md) 第 7 节。

## 课程项目组

| 成员 | GitHub | 主要角色 |
|---|---|---|
| 余青阳 | [@LosproeOcl](https://github.com/LosproeOcl) | 项目负责人、架构与算法主责 |
| 张毅卓 | [@qingwu0731](https://github.com/qingwu0731) | 数据负责人 |
| 任万东 | [@RenWandong](https://github.com/RenWandong) | 矫正与增强 |
| 王康琦 | [@qywkq](https://github.com/qywkq) | 传统机器学习 |
| 蒋翔恒 | [@Jiang-Xiangheng](https://github.com/Jiang-Xiangheng) | 轻量深度学习 |
| 张艺萧 | [@zhangyixiao123](https://github.com/zhangyixiao123) | 评估 |
| 孔泽宇 | [@jsindkdneksn](https://github.com/jsindkdneksn) | 可视化与报告 |
| 李念 | [@hanss0090](https://github.com/hanss0090) | 工程与复现 |

完整分工见 [`README.md`](README.md) 第 7 节与 [`docs/05-项目计划与分工.md`](docs/05-项目计划与分工.md)。

## 数据层校验脚本

`scripts/check_manifest.py` 与 `scripts/check_dataset.py` 的清单校验、磁盘一致性检查思路来自 PR #1：

- 原作者：张毅卓（GitHub [@qingwu0731](https://github.com/qingwu0731)）
- 原 PR：[#1 实现数据层——样本清单校验、分组划分与图像读取](https://github.com/LosproeOcl/doc-normalizer/pull/1)
- 处理方式：PR 基于较早的 `main`，未直接合并；仅选择性重写为当前数据契约下的只读校验脚本，避免回退现有数据层、`split_v3`、网页双分支与实验产物。
- 贡献记录：对应提交使用 `Co-authored-by: 张毅卓 <289866717+qingwu0731@users.noreply.github.com>`。

## 评审贡献（2026-12-01）

以下 PR 经组内评审后未合并主体改动；不影响现有行为的部分已选择性采纳，并按仓库约定记录贡献。

| 贡献者 | 关联 PR | 处理与采纳 |
|---|---|---|
| 蒋翔恒 [@Jiang-Xiangheng](https://github.com/Jiang-Xiangheng) | [#8](https://github.com/LosproeOcl/doc-normalizer/pull/8) 前端样式美化 | 参与视觉与打印可读性评审；本次不合并样式改动 |
| 任万东 [@RenWandong](https://github.com/RenWandong) | [#7](https://github.com/LosproeOcl/doc-normalizer/pull/7) 推理鲁棒性调优 | 提出阈值环境变量边界校验与默认关闭方案；本次不合并模型改动 |
| 孔泽宇 [@jsindkdneksn](https://github.com/jsindkdneksn) | [#5](https://github.com/LosproeOcl/doc-normalizer/pull/5) 批量队列、[#6](https://github.com/LosproeOcl/doc-normalizer/pull/6) PDF 导出 | 提出队列状态机与 PDF 导出完整性门禁的测试思路；本次不合并前端改动 |
| 王康琦 [@qywkq](https://github.com/qywkq) | [#2](https://github.com/LosproeOcl/doc-normalizer/pull/2) 传统基线调参、[#3](https://github.com/LosproeOcl/doc-normalizer/pull/3) 键盘/粘贴/无障碍、[#4](https://github.com/LosproeOcl/doc-normalizer/pull/4) 响应式与焦点 | 采纳状态栏 `aria-live` 与 `prefers-reduced-motion` 规则；其余改动不合并 |

上述提交使用 `Co-authored-by` 记录四位贡献者；主体功能改动未进入 `main`。


## 2026-12-02 评审与还原

| 贡献者 | 关联 PR | 处理与采纳 |
|---|---|---|
| 李念 [@hanss0090](https://github.com/hanss0090) | [#10](https://github.com/LosproeOcl/doc-normalizer/pull/10) 扫描页加宽与对比度 | 主体布局改动已还原；仅保留文字对比度调整（`--text`、`--muted`） |
| 张艺萧 [@zhangyixiao123](https://github.com/zhangyixiao123) | [#9](https://github.com/LosproeOcl/doc-normalizer/pull/9) 前端样式优化 | 主体样式改动不合并；仅保留 `::selection` 选中态配色 |

上述两位作者的关联提交使用 `Co-authored-by` 记录；主体样式改动未进入 `main`。

## 记录方式

1. 合并的 PR 在提交说明中注明 PR 编号；选择性采纳使用 `Co-authored-by` 记录原作者。
2. 未合并但完成实质评审的 PR 记录在“评审贡献”表，不虚构代码采纳。
3. 贡献者名单以本文件为准；GitHub contributors 图可能存在更新延迟。
4. 新增记录须同时给出贡献者主页、PR 编号与处理结论。

## 贡献约定

1. 新增数据校验或实验工具须保持只读，不修改冻结清单、划分与评估产物。
2. 外部贡献如基于旧分支，应先同步最新 `main`，只提交差异，避免大范围回退。
3. 代码、数据与文档贡献均在提交说明或本文件中注明来源。
