"""推理阈值与 TTA 开关的契约测试。不依赖权重与数据集。"""
from __future__ import annotations

import numpy as np

from web import services


def test_gate_margin_env_override_and_clamp(monkeypatch):
    # 破坏方式：非法或越界的环境变量会让 /api/analyze 抛 500
    monkeypatch.setenv(services.GATE_MARGIN_ENV, "0.42")
    assert services._gate_margin() == 0.42
    monkeypatch.setenv(services.GATE_MARGIN_ENV, "9")
    assert services._gate_margin() == 0.5
    monkeypatch.setenv(services.GATE_MARGIN_ENV, "bad")
    assert services._gate_margin() == 0.15


def test_branch_low_confidence_env_override_and_clamp(monkeypatch):
    # 破坏方式：低置信阈值越界会让所有结果都被误标为不确定
    monkeypatch.setenv(services.BRANCH_LOW_CONF_ENV, "0.75")
    assert services._branch_low_confidence() == 0.75
    monkeypatch.setenv(services.BRANCH_LOW_CONF_ENV, "-1")
    assert services._branch_low_confidence() == 0.0
    monkeypatch.setenv(services.BRANCH_LOW_CONF_ENV, "bad")
    assert services._branch_low_confidence() == 0.60


def test_gate_threshold_env_override_and_clamp(monkeypatch):
    # 破坏方式：非法门控阈值会让载体选择失败
    monkeypatch.setenv(services.GATE_THRESHOLD_ENV, "0.4")
    assert services._gate_threshold() == 0.4
    monkeypatch.setenv(services.GATE_THRESHOLD_ENV, "2")
    assert services._gate_threshold() == 1.0
    monkeypatch.setenv(services.GATE_THRESHOLD_ENV, "bad")
    assert services._gate_threshold() == 0.3


def test_cnn_tta_env_and_config_fallback(monkeypatch):
    # 破坏方式：非法 TTA 配置被静默当成有效策略会导致推理异常
    monkeypatch.setenv(services.CNN_TTA_ENV, "scales")
    assert services._cnn_tta() == "scales"
    monkeypatch.setenv(services.CNN_TTA_ENV, "0")
    assert services._cnn_tta() == "none"
    monkeypatch.setenv(services.CNN_TTA_ENV, "wrong")
    assert services._cnn_tta() == "none"
    monkeypatch.delenv(services.CNN_TTA_ENV)
    assert services._cnn_tta() == "none"


def test_model_status_exposes_routing_diagnostics():
    # 破坏方式：健康接口缺少路由字段，前端无法展示当前推理开关
    status = services.model_status()
    for key in (
        "gate_threshold",
        "gate_tta",
        "gate_margin",
        "branch_low_confidence",
        "cnn_tta",
    ):
        assert key in status


def test_pipeline_marks_uncertain_when_gate_probabilities_missing(monkeypatch):
    # 破坏方式：模型全缺失时不标记不确定，用户误以为结果可靠
    image = np.zeros((100, 100, 3), dtype=np.uint8)
    monkeypatch.setattr(services, "_carrier_info", lambda original: (None, None))
    monkeypatch.setattr(
        services, "_apply_rectify", lambda array, carrier=None: (array, None, "ok")
    )
    monkeypatch.setattr(services, "_apply_scan", lambda array: array)
    monkeypatch.setattr(
        services, "_classify", lambda original, array, info=None: (None, None, {})
    )
    result = services.analyze_pipeline(image, rectify=True, enhance=False)
    assert result["routing"]["uncertain"] is True
    assert result["routing"]["confidence_margin"] == 0.0
