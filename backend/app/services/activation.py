"""Đăng ký một gói mô hình và đưa vào sử dụng."""

import json
import re
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from backend.app.models import Customer, CustomerSegment, ModelVersion
from backend.app.services.assignments import (
    ACTIVATION_LOCK,
    database_time,
    latest_assignments,
    predict,
    spend_matrix,
)
from ml.contract import check_package


class ActivationError(Exception):
    """Gói không dùng được. `problems` liệt kê từng lý do."""

    def __init__(self, *problems: str) -> None:
        super().__init__("; ".join(problems))
        self.problems = problems


@dataclass
class ActivationResult:
    version: str
    customer_count: int
    new_assignments: int
    segment_counts: list[int]


def activate(session: Session, folder: Path) -> ActivationResult:
    """Đăng ký gói, gán mọi khách rồi đổi phiên bản hoạt động, tất cả trong một giao dịch.

    Lỗi ở bất kỳ bước nào thì phiên bản cũ vẫn hoạt động như trước. Kích hoạt lại một phiên bản
    đã có chỉ gán thêm những khách chưa có nhãn của phiên bản đó.
    """
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,100}", folder.name):
        raise ActivationError("Tên phiên bản chỉ gồm chữ không dấu, số, dấu chấm, gạch ngang.")
    problems = check_package(folder)
    if problems:
        raise ActivationError(*problems)
    metadata = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
    try:
        session.execute(select(func.pg_advisory_xact_lock(ACTIVATION_LOCK)))
        version = _register(session, folder.name, metadata)
        result = _assign_all(session, version)
        # Tắt bản cũ trước, vì database không cho phép hai bản cùng hoạt động dù chỉ trong chốc lát.
        session.execute(
            update(ModelVersion)
            .where(ModelVersion.is_active, ModelVersion.version != version.version)
            .values(is_active=False)
        )
        version.is_active = True
        session.commit()
        return result
    except BaseException:
        session.rollback()
        raise


def _register(session: Session, name: str, metadata: dict) -> ModelVersion:
    version = session.get(ModelVersion, name)
    if version is None:
        version = ModelVersion(
            version=name, k=metadata["k"], artifact_key=name, model_metadata=metadata
        )
        session.add(version)
    elif version.model_metadata["artifact_sha256"] != metadata["artifact_sha256"]:
        # Lịch sử đang trỏ tới mô hình cũ, thay nội dung sẽ làm sai ý nghĩa các nhãn đã lưu.
        raise ActivationError(f"{name} đã đăng ký với một mô hình khác. Hãy dùng tên phiên bản mới.")
    else:
        version.model_metadata = metadata  # Cho phép sửa tên và mô tả cụm.
    session.flush()
    return version


def _assign_all(session: Session, version: ModelVersion) -> ActivationResult:
    customers = list(session.scalars(select(Customer).order_by(Customer.id)))
    if not customers:
        return ActivationResult(version.version, 0, 0, [0] * version.k)
    latest = latest_assignments(version.version)
    current = {
        row.customer_id: row.segment_id
        for row in session.execute(select(latest.c.customer_id, latest.c.segment_id))
    }
    segment_ids, _ = predict(version, spend_matrix(customers))
    now = database_time(session)
    rows = [
        CustomerSegment(
            customer_id=customer.id,
            model_version=version.version,
            segment_id=segment_id,
            assigned_at=now,
        )
        for customer, segment_id in zip(customers, segment_ids.tolist(), strict=True)
        if current.get(customer.id) != segment_id
    ]
    session.add_all(rows)
    session.flush()
    counts = np.bincount(segment_ids, minlength=version.k).tolist()
    return ActivationResult(version.version, len(customers), len(rows), counts)
