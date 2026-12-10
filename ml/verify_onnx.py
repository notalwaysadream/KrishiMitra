"""Verify ONNX Runtime inference parity against scikit-learn and Indian sample vectors."""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
import onnxruntime as ort


def calibrate_shc_npk(val: float, anchors: dict) -> float:
    val = max(0.0, float(val))
    if val <= anchors["shcLowMax"]:
        t = val / anchors["shcLowMax"]
        return anchors["modelMin"] + t * (anchors["modelLowMax"] - anchors["modelMin"])
    if val <= anchors["shcMedMax"]:
        t = (val - anchors["shcLowMax"]) / (anchors["shcMedMax"] - anchors["shcLowMax"])
        return anchors["modelLowMax"] + t * (anchors["modelMedMax"] - anchors["modelLowMax"])
    t = min(1.0, (val - anchors["shcMedMax"]) / (anchors["shcCap"] - anchors["shcMedMax"]))
    return anchors["modelMedMax"] + t * (anchors["modelMax"] - anchors["modelMedMax"])


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    onnx_path = root / "public" / "models" / "crop_model.onnx"
    meta_path = root / "public" / "models" / "model_metadata.json"
    fixture_path = root / "ml" / "data" / "verify_fixture.npz"

    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    input_name = sess.get_inputs()[0].name

    fixture = np.load(fixture_path)
    X_sample = fixture["X_sample"].astype(np.float32)
    expected = fixture["expected_probs"]

    outputs = sess.run(None, {input_name: X_sample})
    onnx_probs = outputs[1]
    max_diff = float(np.max(np.abs(onnx_probs - expected)))
    assert max_diff < 1e-5, f"ONNX parity check failed: max_diff={max_diff}"
    print(f"[verify_onnx] Parity check PASSED (max prob diff = {max_diff:.2e})")

    anchors = meta["shcCalibrationAnchors"]
    classes = meta["classes"]

    # Sample 1: Punjab Kharif Alluvial (Medium-High N, Humid monsoon, pH 7.4)
    punjab_vec = np.array(
        [[
            calibrate_shc_npk(340, anchors["N"]),
            calibrate_shc_npk(18, anchors["P"]),
            calibrate_shc_npk(210, anchors["K"]),
            29.0,
            78.0,
            7.4,
            210.0,
        ]],
        dtype=np.float32,
    )
    probs = sess.run(None, {input_name: punjab_vec})[1][0]
    top3 = sorted(zip(classes, probs), key=lambda x: x[1], reverse=True)[:3]
    print("[verify_onnx] Sample Punjab Alluvial Top-3:", [(c, round(float(p), 3)) for c, p in top3])


if __name__ == "__main__":
    main()
