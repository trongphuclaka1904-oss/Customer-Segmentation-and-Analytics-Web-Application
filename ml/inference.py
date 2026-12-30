import numpy as np

from ml.feature_schema import FEATURES, MAX_SPEND


def matrix(X):
    X = np.asarray(X, dtype=np.float64)
    if X.ndim != 2 or X.shape[1] != len(FEATURES) or not np.all((X >= 0) & (X <= MAX_SPEND)):
        raise ValueError('Cần ma trận n × 6 gồm các khoản chi hợp lệ.')
    return X


def assign(package: dict, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    Z = package['preprocess'].transform(matrix(X))
    distances = package['kmeans'].transform(Z)
    return distances.argmin(axis=1), distances.min(axis=1)


def project(package: dict, X: np.ndarray) -> np.ndarray:
    return package['pca'].transform(package['preprocess'].transform(matrix(X)))


def explain(package: dict, x: np.ndarray) -> dict:
    if not hasattr(package['kmeans'], 'cluster_centers_'):
        raise NotImplementedError('No centers available')
    z = package['preprocess'].transform(matrix([x]))[0]
    terms = (package['kmeans'].cluster_centers_ - z) ** 2
    squared = terms.sum(axis=1)
    first, second = squared.argsort(kind='stable')[:2]
    gap = terms[second] - terms[first]
    return dict(second_segment_id=int(second), second_distance=float(np.sqrt(squared[second])),
                contributions=dict(zip(FEATURES, gap.tolist(), strict=True)))
