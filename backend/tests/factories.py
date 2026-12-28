"""Tạo dữ liệu mẫu cho kiểm thử.

Lệnh commit ở đây chỉ kết thúc savepoint; fixture `session` vẫn hoàn tác mọi thứ sau mỗi ca.
"""

import json
from datetime import UTC, datetime, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

from backend.app.models import Customer, CustomerSegment, ModelVersion
from backend.tests import fake_model
from ml.feature_schema import FEATURES

START = datetime(2026, 1, 1, 8, 0, tzinfo=UTC)


class Factory:
    def __init__(self, session: Session, model_dir: Path) -> None:
        self.session = session
        self.model_dir = model_dir

    def customer(self, spend: int = 100, **overrides) -> Customer:
        """Mặc định cả sáu khoản chi bằng nhau, tổng chi là spend x 6."""
        row = Customer(**(dict.fromkeys(FEATURES, spend) | overrides))
        self.session.add(row)
        self.session.commit()
        return row

    def version(self, name: str = "v1", *, active: bool = False, **metadata) -> ModelVersion:
        folder = fake_model.write_package(self.model_dir, name, **metadata)
        content = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
        row = ModelVersion(
            version=name, k=3, artifact_key=name, model_metadata=content, is_active=active
        )
        self.session.add(row)
        self.session.commit()
        return row

    def assign(
        self, customer: Customer, segment_id: int, version: str = "v1", minutes: int = 0
    ) -> CustomerSegment:
        row = CustomerSegment(
            customer_id=customer.id,
            model_version=version,
            segment_id=segment_id,
            assigned_at=START + timedelta(minutes=minutes),
        )
        self.session.add(row)
        self.session.commit()
        return row
