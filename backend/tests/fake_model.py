"""Gói và hàm giả để làm phần ứng dụng khi chưa có mô hình thật.

Quy tắc chia cụm ở đây chỉ dựa trên tổng chi, KHÔNG phải K-Means. Không dùng số liệu này để báo cáo.
"""

import json
from importlib.metadata import version as installed_version
from pathlib import Path

import joblib
import numpy as np
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import FunctionTransformer, StandardScaler

from ml.contract import LIBRARIES, sha256
from ml.feature_schema import FEATURES

CENTERS = np.array([50_000.0, 25_000.0, 10_000.0])


def _distances(X: np.ndarray) -> np.ndarray:
    return np.abs(X.sum(axis=1, keepdims=True) - CENTERS) / 10_000


def assign(package, X):
    distances = _distances(X)
    return distances.argmin(axis=1), distances.min(axis=1)


def project(package, X):
    return np.column_stack([X[:, :3].sum(axis=1), X[:, 3:].sum(axis=1)]) / 10_000


def summarize(X, segment_ids, k):
    rows = []
    for segment_id in range(k):
        part = X[segment_ids == segment_id]
        rows.append(
            {
                "segment_id": segment_id,
                "count": len(part),
                "share": len(part) / len(X),
                "spend_share": float(part.sum() / X.sum()),
                "mean_spend": dict(zip(FEATURES, part.mean(axis=0).tolist())) if len(part) else None,
                "median_spend": (
                    dict(zip(FEATURES, np.median(part, axis=0).tolist())) if len(part) else None
                ),
            }
        )
    return rows


def install(monkeypatch) -> None:
    """Thay ba hàm thật bằng hàm giả trong phạm vi một ca kiểm thử."""
    monkeypatch.setattr("ml.inference.assign", assign)
    monkeypatch.setattr("ml.inference.project", project)
    monkeypatch.setattr("ml.profiling.summarize", summarize)


def make_preprocess(X):
    """Bước chuẩn hóa thật: log1p rồi StandardScaler, đúng định dạng đã thống nhất với gói thật."""
    return make_pipeline(FunctionTransformer(np.log1p), StandardScaler()).fit(X)


def write_package(
    root: Path, version: str = "fake-v1", /, package: dict | None = None, **overrides
) -> Path:
    """Bỏ trống `package` thì ba bước chỉ là chữ, đủ dùng khi các hàm ML cũng là hàm giả."""
    folder = root / version
    folder.mkdir()
    package = package or dict.fromkeys(("preprocess", "kmeans", "pca"), "fake")
    joblib.dump(package, folder / "model.joblib")
    metadata = {
        "version": version,
        "k": 3,
        "seed": 42,
        "n_samples": 440,
        "features": list(FEATURES),
        "source_hash": "fake",
        "artifact_sha256": sha256(folder / "model.joblib"),
        "library_versions": {name: installed_version(name) for name in LIBRARIES},
        "explained_variance_ratio": [0.5, 0.25],
        "distance_threshold": 5.0,
        "segments": [
            {"segment_id": n, "name": f"Cụm giả {n}", "description": "Chỉ dùng để kiểm thử"}
            for n in range(3)
        ],
        "evaluation": [
            {
                "preprocessing": "fake",
                "k": 3,
                "silhouette": 0.5,
                "inertia": 100.0,
                "sizes": [100, 140, 200],
                "stability_ari": 0.5,
            }
        ],
    } | overrides
    text = json.dumps(metadata, ensure_ascii=False)
    (folder / "metadata.json").write_text(text, encoding="utf-8")
    return folder
