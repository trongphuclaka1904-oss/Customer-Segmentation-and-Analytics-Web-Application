"""Phần dùng chung của các router."""

from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy.orm import Session

from backend.app.db import get_session
from backend.app.models import CustomerSegment, ModelVersion
from backend.app.schemas import Assignment, ErrorResponse
from backend.app.services.model_registry import segment_name

SessionDep = Annotated[Session, Depends(get_session)]


IdempotencyKey = Annotated[
    str,
    Header(
        alias="Idempotency-Key",
        max_length=200,
        pattern=r"^[A-Za-z0-9._-]+$",
        description="Tạo mới cho mỗi thao tác, giữ nguyên khi gửi lại sau lỗi mạng",
    ),
]


def error_responses(*statuses: int) -> dict:
    """Khai báo dạng lỗi để trang /docs hiển thị đúng."""
    return {status: {"model": ErrorResponse} for status in statuses}


def assignment_fields(row: CustomerSegment, version: ModelVersion) -> dict:
    return Assignment(
        segment_id=row.segment_id,
        segment_name=segment_name(version, row.segment_id),
        model_version=version.version,
        assigned_at=row.assigned_at,
    ).model_dump()
