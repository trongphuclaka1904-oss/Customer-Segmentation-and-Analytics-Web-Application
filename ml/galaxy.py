import numpy as np
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score
from threadpoolctl import threadpool_limits

SEED = 42


def most_similar(
    package: dict, x: np.ndarray, X: np.ndarray, count: int
) -> tuple[np.ndarray, np.ndarray]:
    preprocess = package["preprocess"]
    differences = preprocess.transform(X) - preprocess.transform(x.reshape(1, -1))
    distances = np.linalg.norm(differences, axis=1)
    order = np.argsort(distances, kind="stable")[:count]
    return order, distances[order]


def fit_segments(package: dict, X: np.ndarray, k: int) -> KMeans:
    scaled = package["preprocess"].transform(X)
    with threadpool_limits(1):
        model = KMeans(k, n_init=20, random_state=SEED).fit(scaled)
    totals = X.sum(axis=1)
    medians = np.array([np.median(totals[model.labels_ == number]) for number in range(k)])
    order = np.argsort(-medians, kind="stable")
    model.cluster_centers_ = model.cluster_centers_[order]
    model.labels_ = np.argsort(order)[model.labels_]
    return model


def split(package: dict, X: np.ndarray, k: int) -> tuple[np.ndarray, float]:
    labels = fit_segments(package, X, k).labels_
    return labels, float(silhouette_score(package["preprocess"].transform(X), labels))
