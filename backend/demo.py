import numpy as np

from backend.app.main import app
from backend.tests import fake_model
from ml import inference, profiling


def assign(package: dict, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    distances = package["kmeans"].transform(package["preprocess"].transform(X))
    return distances.argmin(axis=1), distances.min(axis=1)


def project(package: dict, X: np.ndarray) -> np.ndarray:
    return package["pca"].transform(package["preprocess"].transform(X))


inference.assign = assign
inference.project = project
profiling.summarize = fake_model.summarize

app.title += " (DEMO, dữ liệu giả)"
