from dataclasses import dataclass

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.errors import ApiError
from backend.app.models import Customer, ModelVersion
from backend.app.schemas import SpendValues
from backend.app.services.assignments import (
    latest_assignments,
    predict,
    predict_one,
    spend_matrix,
)
from backend.app.services.model_registry import load_package, segment_name
from ml import galaxy, inference, profiling
from ml.feature_schema import FEATURES

SIMILAR_COUNT = 5


@dataclass
class AssignedCustomers:
    customer_ids: list[int]
    segment_ids: np.ndarray
    X: np.ndarray

    def __len__(self) -> int:
        return len(self.customer_ids)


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
        X=np.array([row[2:] for row in rows], dtype="float64").reshape(-1, len(FEATURES)),
    )


def summarize_segments(assigned: AssignedCustomers, k: int) -> list[dict]:
    if len(assigned) == 0:
        empty = dict.fromkeys(("share", "spend_share", "mean_spend", "median_spend"))
        return [{"segment_id": number, "count": 0, **empty} for number in range(k)]
    return profiling.summarize(assigned.X, assigned.segment_ids, k)


def overall(assigned: AssignedCustomers, statistic) -> dict[str, float] | None:
    if len(assigned) == 0:
        return None
    return dict(zip(FEATURES, statistic(assigned.X, axis=0).tolist(), strict=True))


def project_customers(assigned: AssignedCustomers, version: ModelVersion) -> np.ndarray:
    package = load_package(version)
    if len(assigned) == 0:
        return np.empty((0, 2))
    return inference.project(package, assigned.X)


def preview_customer(version: ModelVersion, spend: SpendValues) -> dict:
    """Thử sáu khoản chi giả định. Hàm không nhận session nên không thể ghi vào database."""
    pc1, pc2 = inference.project(load_package(version), spend_matrix([spend]))[0].tolist()
    return predict_one(version, spend) | {"pc1": pc1, "pc2": pc2}


def similar_customers(session: Session, version: ModelVersion, customer: Customer) -> list[dict]:
    """Các khách chi giống nhất, chỉ tìm trong khách đã gán vì đó là những ngôi sao có trên bản đồ."""
    package = load_package(version)
    assigned = load_assigned(session, version)
    others = np.flatnonzero(np.array(assigned.customer_ids) != customer.id)
    if len(others) == 0:
        return []
    nearest, distances = galaxy.most_similar(
        package, spend_matrix([customer])[0], assigned.X[others], SIMILAR_COUNT
    )
    return [
        {
            "customer_id": assigned.customer_ids[position],
            "segment_id": int(assigned.segment_ids[position]),
            "distance": distance,
        }
        for position, distance in zip(others[nearest], distances.tolist(), strict=True)
    ]


def explore_segments(session: Session, version: ModelVersion, k: int) -> dict:
    """Thử chia lại các khách đã gán thành k cụm. Kết quả chỉ để xem, không lưu ở đâu cả."""
    package = load_package(version)
    assigned = load_assigned(session, version)
    if len(np.unique(assigned.X, axis=0)) <= k:
        message = f"Cần ít nhất {k + 1} khách có mức chi khác nhau để thử chia thành {k} nhóm."
        raise ApiError(409, "not_enough_customers", message)
    segment_ids, silhouette = galaxy.split(package, assigned.X, k)
    return {
        "silhouette": silhouette,
        "segments": profiling.summarize(assigned.X, segment_ids, k),
        "points": [
            {"customer_id": customer_id, "segment_id": segment_id}
            for customer_id, segment_id in zip(
                assigned.customer_ids, segment_ids.tolist(), strict=True
            )
        ],
    }


def spend_highlights(assigned: AssignedCustomers) -> list[tuple[int, str | None]]:
    """Tổng chi và nhóm hàng chi nhiều nhất của từng khách. Bằng nhau thì lấy nhóm đứng trước."""
    totals = assigned.X.sum(axis=1).tolist()
    tops = assigned.X.argmax(axis=1).tolist()
    return [
        (int(total), FEATURES[top] if total > 0 else None)
        for total, top in zip(totals, tops, strict=True)
    ]


def distance_to_center(version: ModelVersion, spend: list[int]) -> float:
    _, distances = predict(version, np.array([spend], dtype="float64"))
    return float(distances[0])


def explain_customer(version: ModelVersion, spend: list[int]) -> dict | None:
    try:
        detail = inference.explain(load_package(version), np.asarray(spend, dtype=float))
    except NotImplementedError:
        return None
    return dict(detail, second_segment_name=segment_name(version, detail["second_segment_id"]))
