"""Kiểm tra một gói mô hình có đúng khớp nối giữa phần ML và phần ứng dụng hay không.

Vỹ chạy trên gói thật:  uv run python -m ml.contract ml/artifacts/wholesale-v1
Phúc chạy trên gói giả trong backend/tests/. Hai bên cùng đạt thì ghép lại sẽ khớp.
"""

import hashlib
import json
import sys
from importlib.metadata import version as installed_version
from pathlib import Path

import joblib
import numpy as np

from ml import inference, profiling
from ml.feature_schema import FEATURES, MAX_SPEND

METADATA_KEYS = {
    "version", "k", "seed", "n_samples", "features", "source_hash", "artifact_sha256",
    "library_versions", "explained_variance_ratio", "distance_threshold", "segments", "evaluation",
}  # fmt: skip
EVALUATION_KEYS = {"preprocessing", "k", "silhouette", "inertia", "sizes", "stability_ari"}
PACKAGE_KEYS = {"preprocess", "kmeans", "pca"}
SUMMARY_KEYS = {"segment_id", "count", "share", "spend_share", "mean_spend", "median_spend"}
LIBRARIES = ("scikit-learn", "numpy", "joblib")

# Khách chi toàn 0, khách ở mức trung bình của dữ liệu UCI, và khách chi tối đa.
SAMPLE = np.array(
    [[0] * 6, [12000, 5796, 7951, 3072, 2881, 1525], [MAX_SPEND] * 6], dtype="float64"
)


def check_metadata(folder: Path, metadata: dict) -> list[str]:
    missing = METADATA_KEYS - metadata.keys()
    if missing:
        return [f"metadata.json thiếu khóa: {', '.join(sorted(missing))}"]
    problems = []
    k = metadata["k"]
    if metadata["version"] != folder.name:
        problems.append("version phải trùng tên thư mục của gói")
    if metadata["features"] != list(FEATURES):
        problems.append("features sai tên hoặc sai thứ tự so với FEATURES")
    if metadata["artifact_sha256"] != sha256(folder / "model.joblib"):
        problems.append("artifact_sha256 không khớp model.joblib")
    for name in LIBRARIES:
        if metadata["library_versions"].get(name) != installed_version(name):
            problems.append(f"phiên bản {name} khác với môi trường đang chạy")
    if len(metadata["explained_variance_ratio"]) != 2:
        problems.append("explained_variance_ratio phải có hai số")
    if not metadata["distance_threshold"] > 0:
        problems.append("distance_threshold phải lớn hơn 0")
    if [segment.get("segment_id") for segment in metadata["segments"]] != list(range(k)):
        problems.append("segments phải có đủ mã cụm từ 0 đến k-1, theo thứ tự")
    if not all(segment.get("name") and segment.get("description") for segment in metadata["segments"]):
        problems.append("mỗi cụm trong segments phải có name và description")
    if not metadata["evaluation"] or any(EVALUATION_KEYS - row.keys() for row in metadata["evaluation"]):
        problems.append(f"mỗi dòng evaluation phải có: {', '.join(sorted(EVALUATION_KEYS))}")
    return problems


def check_functions(package: dict, k: int) -> list[str]:
    """Gọi thử các hàm khớp nối với ba khách mẫu, gồm cả giá trị ở hai đầu miền cho phép."""
    n = len(SAMPLE)
    problems = []
    ids, distances = inference.assign(package, SAMPLE)
    if ids.shape != (n,) or ids.dtype.kind != "i" or ids.min() < 0 or ids.max() >= k:
        return ["assign phải trả mã cụm nguyên từ 0 đến k-1, mỗi khách một mã"]
    if distances.shape != (n,) or not np.isfinite(distances).all() or distances.min() < 0:
        problems.append("assign phải trả khoảng cách hữu hạn, không âm, mỗi khách một số")

    points = inference.project(package, SAMPLE)
    if points.shape != (n, 2) or not np.isfinite(points).all():
        problems.append("project phải trả ma trận n x 2 gồm số hữu hạn")

    summary = profiling.summarize(SAMPLE, ids, k)
    if [row.get("segment_id") for row in summary] != list(range(k)):
        return [*problems, "summarize phải trả đủ k cụm theo thứ tự mã"]
    if any(SUMMARY_KEYS - row.keys() for row in summary):
        return [*problems, f"mỗi cụm của summarize phải có: {', '.join(sorted(SUMMARY_KEYS))}"]
    if [row["count"] for row in summary] != np.bincount(ids, minlength=k).tolist():
        problems.append("count của summarize không khớp số khách trong từng cụm")
    for key in ("share", "spend_share"):
        if not np.isclose(sum(row[key] for row in summary), 1):
            problems.append(f"tổng {key} của các cụm phải bằng 1")
    for row in summary:
        for key in ("mean_spend", "median_spend"):
            expected = tuple(FEATURES) if row["count"] else None
            actual = None if row[key] is None else tuple(row[key])
            if actual != expected:
                problems.append(f"{key} của cụm {row['segment_id']} sai khóa, cụm trống phải là None")
    return problems + check_explain(package, k, ids, distances)


def check_explain(package: dict, k: int, ids: np.ndarray, distances: np.ndarray) -> list[str]:
    """explain là phần mở rộng, chưa làm thì bỏ qua."""
    for x, segment_id, distance in zip(SAMPLE, ids, distances, strict=True):
        try:
            result = inference.explain(package, x)
        except NotImplementedError:
            return []
        if result["second_segment_id"] == segment_id or not 0 <= result["second_segment_id"] < k:
            return ["second_segment_id của explain phải là một cụm khác"]
        if tuple(result["contributions"]) != FEATURES:
            return ["contributions của explain phải có đủ sáu khóa theo FEATURES"]
        gap = result["second_distance"] ** 2 - distance**2
        if not np.isclose(sum(result["contributions"].values()), gap):
            return ["tổng contributions phải bằng hiệu bình phương hai khoảng cách"]
    return []


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_package(folder: Path) -> list[str]:
    """Trả về danh sách lỗi, rỗng nghĩa là gói đạt."""
    for name in ("model.joblib", "metadata.json"):
        if not (folder / name).is_file():
            return [f"thiếu tệp {name}"]
    metadata = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
    problems = check_metadata(folder, metadata)
    if problems:
        # Không mở model.joblib khi chưa chắc đây là đúng tệp nhóm tạo ra.
        return problems
    package = joblib.load(folder / "model.joblib")
    if PACKAGE_KEYS - package.keys():
        return [f"model.joblib phải có: {', '.join(sorted(PACKAGE_KEYS))}"]
    try:
        return check_functions(package, metadata["k"])
    except NotImplementedError:
        return ["còn hàm bắt buộc chưa triển khai trong ml/inference.py hoặc ml/profiling.py"]


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if len(sys.argv) != 2:
        sys.exit("Cách dùng: uv run python -m ml.contract ml/artifacts/<version>")
    found = check_package(Path(sys.argv[1]).resolve())
    print("\n".join(f"- {problem}" for problem in found) or "Gói đạt, sẵn sàng để ghép.")
    sys.exit(1 if found else 0)
