import numpy as np

from ml.feature_schema import FEATURES
from ml.inference import matrix


def summarize(X: np.ndarray, segment_ids: np.ndarray, k: int) -> list[dict]:
    X = matrix(X)
    ids = np.asarray(segment_ids)
    if ids.shape != (len(X),) or not np.isin(ids, np.arange(k)).all():
        raise ValueError('Mỗi khách cần một mã cụm hợp lệ.')
    total = float(X.sum())
    rows = []
    for i in range(k):
        group = X[ids == i]
        row = dict(segment_id=i, count=len(group), share=len(group) / len(X) if len(X) else 0.,
                   spend_share=float(group.sum()) / total if total else 0.)
        for name, stat in [('mean_spend', np.mean), ('median_spend', np.median)]:
            row[name] = dict(zip(FEATURES, stat(group, axis=0).tolist(), strict=True)) if len(group) else None
        rows.append(row)
    return rows
