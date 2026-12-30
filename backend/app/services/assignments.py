from datetime import datetime
from uuid import UUID

import numpy as np
from sqlalchemy import Subquery, func, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from backend.app.errors import ApiError
from backend.app.models import Customer, CustomerSegment, ModelVersion
from backend.app.schemas import CustomerCreate
from backend.app.services.model_registry import load_package, require_version, segment_name
from backend.app.services.operations import run_once
from ml import inference
from ml.feature_schema import FEATURES

ACTIVATION_LOCK = 7_292_001


def spend_matrix(customers: list[Customer]) -> np.ndarray:
    rows = [[getattr(row, name) for name in FEATURES] for row in customers]
    return np.array(rows, dtype="float64").reshape(-1, len(FEATURES))


def predict(version: ModelVersion, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    segment_ids, distances = inference.assign(load_package(version), X)
    if segment_ids.min() < 0 or segment_ids.max() >= version.k or not np.isfinite(distances).all():
        message = f"Mô hình {version.version} trả kết quả không hợp lệ."
        raise ApiError(503, "model_unavailable", message)
    return segment_ids, distances


def database_time(session: Session) -> datetime:
    return session.scalar(select(func.clock_timestamp()))


def _assign(session: Session, customer: Customer, operation_id: UUID) -> tuple[dict, CustomerSegment]:
    version = require_version(session, None)
    segment_ids, distances = predict(version, spend_matrix([customer]))
    assignment = CustomerSegment(
        customer_id=customer.id,
        model_version=version.version,
        segment_id=int(segment_ids[0]),
        assigned_at=database_time(session),
        operation_id=operation_id,
    )
    result = {
        "segment_id": assignment.segment_id,
        "segment_name": segment_name(version, assignment.segment_id),
        "model_version": version.version,
        "assigned_at": assignment.assigned_at.isoformat(),
        "distance_to_center": float(distances[0]),
        "is_unusual": bool(distances[0] > version.model_metadata["distance_threshold"]),
    }
    return result, assignment


def _wait_for_activation(session: Session) -> None:
    session.execute(select(func.pg_advisory_xact_lock_shared(ACTIVATION_LOCK)))


def create_customer(session: Session, key: str, data: CustomerCreate) -> dict:
    def action(operation_id: UUID) -> tuple[dict, CustomerSegment | None]:
        _wait_for_activation(session)
        customer = Customer(**data.model_dump(exclude={"assign_segment"}))
        session.add(customer)
        session.flush()
        result = assignment = None
        if data.assign_segment:
            result, assignment = _assign(session, customer, operation_id)
        return {"customer_id": customer.id, "assignment": result}, assignment

    return run_once(
        session,
        endpoint="POST /customers",
        key=key,
        payload=data.model_dump(),
        action=action,
    )


def assign_customer(session: Session, key: str, customer_id: int) -> dict:
    def action(operation_id: UUID) -> tuple[dict, CustomerSegment]:
        _wait_for_activation(session)
        customer = session.get(Customer, customer_id)
        if customer is None:
            message = f"Không có khách hàng mã {customer_id}."
            raise ApiError(404, "customer_not_found", message, customer_id="Không tồn tại.")
        result, assignment = _assign(session, customer, operation_id)
        return {"customer_id": customer_id, **result}, assignment

    return run_once(
        session,
        endpoint="POST /cluster",
        key=key,
        payload={"customer_id": customer_id},
        action=action,
    )


def latest_assignments(version: str | None) -> Subquery:
    return (
        select(CustomerSegment.customer_id, CustomerSegment.segment_id, CustomerSegment.assigned_at)
        .ext(distinct_on(CustomerSegment.customer_id))
        .where(CustomerSegment.model_version == version)
        .order_by(
            CustomerSegment.customer_id,
            CustomerSegment.assigned_at.desc(),
            CustomerSegment.id.desc(),
        )
        .subquery("latest")
    )


def list_history(
    session: Session,
    *,
    limit: int,
    offset: int = 0,
    version: str | None = None,
    customer_id: int | None = None,
) -> tuple[list[tuple[CustomerSegment, ModelVersion]], int]:
    conditions = []
    if version is not None:
        conditions.append(CustomerSegment.model_version == version)
    if customer_id is not None:
        conditions.append(CustomerSegment.customer_id == customer_id)
    total = session.scalar(select(func.count()).select_from(CustomerSegment).where(*conditions))
    rows = session.execute(
        select(CustomerSegment, ModelVersion)
        .join(ModelVersion, ModelVersion.version == CustomerSegment.model_version)
        .where(*conditions)
        .order_by(CustomerSegment.assigned_at.desc(), CustomerSegment.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return [(row[0], row[1]) for row in rows], total
