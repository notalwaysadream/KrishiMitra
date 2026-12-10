"""Train RandomForest crop recommendation model and export ONNX + metadata."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, f1_score, top_k_accuracy_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType

from fetch_data import REQUIRED_COLUMNS, fetch_dataset

FEATURE_ORDER = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]

# ICAR Indian Soil Health Card fertility thresholds (kg/ha) mapped piecewise
# to the benchmark dataset's nutrient index range.
SHC_CALIBRATION_ANCHORS = {
    "N": {
        "shcLowMax": 280.0,
        "shcMedMax": 560.0,
        "shcCap": 840.0,
        "modelMin": 12.0,
        "modelLowMax": 45.0,
        "modelMedMax": 95.0,
        "modelMax": 135.0,
    },
    "P": {
        "shcLowMax": 10.0,
        "shcMedMax": 25.0,
        "shcCap": 60.0,
        "modelMin": 12.0,
        "modelLowMax": 35.0,
        "modelMedMax": 62.0,
        "modelMax": 95.0,
    },
    "K": {
        "shcLowMax": 120.0,
        "shcMedMax": 280.0,
        "shcCap": 600.0,
        "modelMin": 12.0,
        "modelLowMax": 25.0,
        "modelMedMax": 52.0,
        "modelMax": 88.0,
    },
}


def train_and_export(csv_path: Path, output_dir: Path, unit_mode: str) -> None:
    if not csv_path.exists():
        fetch_dataset(csv_path)

    df = pd.read_csv(csv_path).dropna(subset=REQUIRED_COLUMNS)
    df["label"] = df["label"].astype(str).str.strip().str.lower()

    X = df[FEATURE_ORDER].to_numpy(dtype=np.float32)
    y = df["label"].to_numpy()

    clf_params = dict(
        n_estimators=80,
        max_depth=11,
        min_samples_leaf=2,
        random_state=42,
        n_jobs=-1,
    )

    # 1. Holdout validation
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, stratify=y, random_state=42
    )
    val_clf = RandomForestClassifier(**clf_params)
    val_clf.fit(X_train, y_train)
    val_preds = val_clf.predict(X_test)
    val_probs = val_clf.predict_proba(X_test)
    holdout_acc = float(accuracy_score(y_test, val_preds))
    holdout_f1 = float(f1_score(y_test, val_preds, average="macro"))
    holdout_top3 = float(
        top_k_accuracy_score(y_test, val_probs, k=3, labels=val_clf.classes_)
    )

    # 2. 5-fold stratified cross-validation
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_clf = RandomForestClassifier(**clf_params)
    cv_probs = cross_val_predict(cv_clf, X, y, cv=cv, method="predict_proba")
    cv_classes = np.sort(np.unique(y))
    cv_preds = cv_classes[np.argmax(cv_probs, axis=1)]
    cv_acc = float(accuracy_score(y, cv_preds))
    cv_top3 = float(top_k_accuracy_score(y, cv_probs, k=3, labels=cv_classes))

    # 3. Final model trained on full dataset for export
    final_clf = RandomForestClassifier(**clf_params)
    final_clf.fit(X, y)

    output_dir.mkdir(parents=True, exist_ok=True)
    onnx_path = output_dir / "crop_model.onnx"
    initial_type = [("float_input", FloatTensorType([None, len(FEATURE_ORDER)]))]
    onnx_model = convert_sklearn(
        final_clf,
        initial_types=initial_type,
        target_opset=15,
        options={id(final_clf): {"zipmap": False}},
    )
    onnx_path.write_bytes(onnx_model.SerializeToString())

    feature_ranges = {
        col: {
            "min": round(float(df[col].min()), 2),
            "max": round(float(df[col].max()), 2),
            "mean": round(float(df[col].mean()), 2),
        }
        for col in FEATURE_ORDER
    }

    metadata = {
        "modelName": "RandomForestClassifier (KrishiMitra Crop Suitability v1)",
        "trainedAt": datetime.now(timezone.utc).isoformat(),
        "datasetSource": "Gladiator07/Harvestify Crop_recommendation.csv (22 crops)",
        "datasetRows": int(len(df)),
        "cropCount": int(final_clf.classes_.size),
        "classes": [str(c) for c in final_clf.classes_],
        "featureOrder": FEATURE_ORDER,
        "unitMode": unit_mode,
        "shcCalibrationAnchors": SHC_CALIBRATION_ANCHORS,
        "featureRanges": feature_ranges,
        "metrics": {
            "cvAccuracy": round(cv_acc, 4),
            "cvTop3Accuracy": round(cv_top3, 4),
            "holdoutAccuracy": round(holdout_acc, 4),
            "holdoutMacroF1": round(holdout_f1, 4),
            "holdoutTop3Accuracy": round(holdout_top3, 4),
        },
        "onnxSizeKb": round(onnx_path.stat().st_size / 1024, 1),
    }

    meta_path = output_dir / "model_metadata.json"
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    # Save small validation fixture for verify_onnx.py
    fixture_path = csv_path.parent / "verify_fixture.npz"
    np.savez(fixture_path, X_sample=X_test[:25], expected_probs=final_clf.predict_proba(X_test[:25]))

    print(f"[train] Exported {onnx_path} ({metadata['onnxSizeKb']} KB)")
    print(f"[train] Exported {meta_path}")
    print(
        f"[train] Metrics -> 5-fold CV Acc: {cv_acc:.4f}, "
        f"CV Top-3: {cv_top3:.4f}, Holdout F1: {holdout_f1:.4f}"
    )


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--csv",
        type=Path,
        default=root / "ml" / "data" / "Crop_recommendation.csv",
        help="Path to training CSV file",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=root / "public" / "models",
        help="Directory for crop_model.onnx and model_metadata.json",
    )
    parser.add_argument(
        "--unit-mode",
        choices=["index", "shc_kg_ha"],
        default="index",
        help="Nutrient scale used in the training CSV",
    )
    args = parser.parse_args()
    train_and_export(args.csv, args.out, args.unit_mode)
