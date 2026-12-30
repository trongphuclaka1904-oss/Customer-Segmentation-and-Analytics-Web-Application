"""Tính toán riêng của màn hình Galaxy. Từ gói mô hình chỉ dùng "preprocess".

`X` là ma trận float64 kích thước n x 6, cột theo đúng thứ tự FEATURES, đơn vị gốc.
"""

import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from threadpoolctl import threadpool_limits  # Đi kèm scikit-learn.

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
    scaled = package["preprocess"].transform(X)
    # Với vài trăm khách, một luồng còn nhanh hơn nhiều luồng và không giành CPU của yêu cầu khác.
    with threadpool_limits(1):
        model = KMeans(k, n_init=20, random_state=SEED).fit(scaled)
    totals = X.sum(axis=1)
    medians = np.array([np.median(totals[model.labels_ == number]) for number in range(k)])
    order = np.argsort(-medians, kind="stable")
    model.cluster_centers_ = model.cluster_centers_[order]
    model.labels_ = np.argsort(order)[model.labels_]
    return model


def split(package: dict, X: np.ndarray, k: int) -> tuple[np.ndarray, float]:
    """Thử chia lại mọi khách thành k cụm: (mã cụm, Silhouette). Không đụng tới "kmeans" của gói.

    X phải có nhiều hơn k khách khác nhau, nếu không sẽ có cụm trống hoặc không tính được Silhouette.
    """
    labels = fit_segments(package, X, k).labels_
    return labels, float(silhouette_score(package["preprocess"].transform(X), labels))
