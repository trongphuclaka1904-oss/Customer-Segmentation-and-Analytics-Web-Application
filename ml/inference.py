"""Khớp nối giữa phần ML và backend. Backend chỉ gọi các hàm có chữ ký dưới đây.

`package` là dict đọc từ model.joblib, gồm "preprocess", "kmeans" và "pca".
`X` là ma trận float64 kích thước n x 6, cột theo đúng thứ tự FEATURES, đơn vị gốc.
"""

import numpy as np


def assign(package: dict, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Trả về (mã cụm, khoảng cách tới tâm gần nhất), mỗi mảng dài n."""
    raise NotImplementedError("Vỹ triển khai")


def project(package: dict, X: np.ndarray) -> np.ndarray:
    """Trả về tọa độ PC1, PC2 để vẽ, kích thước n x 2."""
    raise NotImplementedError("Vỹ triển khai")
