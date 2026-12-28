"""Thống kê cụm và tọa độ biểu đồ. Phép tính nằm trong ml/, ở đây chỉ lấy dữ liệu và ghép."""

from dataclasses import dataclass

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.models import Customer, ModelVersion
from backend.app.services.assignments import latest_assignments
from backend.app.services.model_registry import load_package
from ml import inference, profiling
from ml.feature_schema import FEATURES


@dataclass
class AssignedCustomers:
    """Các khách đã gán trong một phiên bản. Ba mảng cùng thứ tự."""

    customer_ids: list[int]
    segment_ids: np.ndarray
    X: np.ndarray

    def __len__(self) -> int:
        return len(self.customer_ids)


def to_matrix(rows: list) -> np.ndarray:
    return np.array(rows, dtype="float64").reshape(-1, len(FEATURES))


def load_assigned(session: Session, version: ModelVersion) -> AssignedCustomers:
    latest = latest_assignments(version.version)
    rows = session.execute(
        select(Customer.id, latest.c.segment_id, *(getattr(Customer, name) for name in FEATURES))
        .join(latest, latest.c.customer_id == Customer.id)
        .order_by(Customer.id)
    ).all()
    return AssignedCustomers(
        customer_ids=[row[0] for row in rows],
        segment_ids=np.array([row[1] for row in rows], dtype="int64"),
        X=to_matrix([row[2:] for row in rows]),
    )


def summarize_segments(assigned: AssignedCustomers, k: int) -> list[dict]:
    if len(assigned) == 0:
        empty = dict.fromkeys(("share", "spend_share", "mean_spend", "median_spend"))
        return [{"segment_id": number, "count": 0, **empty} for number in range(k)]
    return profiling.summarize(assigned.X, assigned.segment_ids, k)


def overall(assigned: AssignedCustomers, statistic) -> dict[str, float] | None:
    """Mặt bằng chung của mọi khách đã gán, `statistic` là np.mean hoặc np.median."""
    if len(assigned) == 0:
        return None
    return dict(zip(FEATURES, statistic(assigned.X, axis=0).tolist(), strict=True))


def project_customers(assigned: AssignedCustomers, version: ModelVersion) -> np.ndarray:
    package = load_package(version)
    if len(assigned) == 0:
        return np.empty((0, 2))
    return inference.project(package, assigned.X)


def distance_to_center(version: ModelVersion, spend: list[int]) -> float:
    _, distances = inference.assign(load_package(version), to_matrix([spend]))
    return float(distances[0])
