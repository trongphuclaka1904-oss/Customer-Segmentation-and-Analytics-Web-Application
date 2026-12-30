"""Tính toán riêng của màn hình Galaxy. Từ gói mô hình chỉ dùng "preprocess".

`X` là ma trận float64 kích thước n x 6, cột theo đúng thứ tự FEATURES, đơn vị gốc.
"""

import numpy as np
from sklearn.cluster import KMeans

SEED = 42


def most_similar(
    package: dict, x: np.ndarray, X: np.ndarray, count: int
) -> tuple[np.ndarray, np.ndarray]:
    """Vị trí trong X của `count` khách giống `x` (vector dài 6) nhất và khoảng cách, gần nhất trước.

    So trên sáu khoản chi đã chuẩn hóa như lúc chia cụm, không theo khoảng cách trên bản đồ, vì
    bản đồ hai chiều đã mất một phần khác biệt. Hai khách cách đều nhau thì giữ thứ tự trong X.
    """
    preprocess = package["preprocess"]
    differences = preprocess.transform(X) - preprocess.transform(x.reshape(1, -1))
    distances = np.linalg.norm(differences, axis=1)
    order = np.argsort(distances, kind="stable")[:count]
    return order, distances[order]


def fit_segments(package: dict, X: np.ndarray, k: int) -> KMeans:
    """K-Means với seed cố định. Mã cụm xếp theo tổng chi trung vị giảm dần."""
    model = KMeans(k, n_init=20, random_state=SEED).fit(package["preprocess"].transform(X))
    totals = X.sum(axis=1)
    medians = np.array([np.median(totals[model.labels_ == number]) for number in range(k)])
    order = np.argsort(-medians, kind="stable")
    model.cluster_centers_ = model.cluster_centers_[order]
    model.labels_ = np.argsort(order)[model.labels_]
    return model
