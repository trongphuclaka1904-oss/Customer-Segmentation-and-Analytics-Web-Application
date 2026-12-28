"""Kiểm tra dịch vụ."""

import logging
from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlalchemy.orm import Session

from backend.app.db import get_session
from backend.app.models import ModelVersion
from backend.app.schemas import ErrorResponse, HealthResponse, ReadyResponse

logger = logging.getLogger(__name__)
router = APIRouter(tags=["health"])


@router.get("/health")
def health() -> HealthResponse:
    """Chỉ cho biết API có trả lời, không kiểm tra database hay mô hình."""
    return HealthResponse(status="ok")


def _not_ready(message: str, **fields: str) -> JSONResponse:
    body = ErrorResponse(code="not_ready", message=message, fields=fields)
    return JSONResponse(status_code=503, content=body.model_dump())


@router.get("/ready", response_model=ReadyResponse, responses={503: {"model": ErrorResponse}})
def ready(session: Annotated[Session, Depends(get_session)]):
    """Cho biết đã đủ điều kiện gán cụm chưa."""
    try:
        version = session.scalar(select(ModelVersion.version).where(ModelVersion.is_active))
    except OperationalError:
        # Chi tiết chỉ ghi ở máy chủ, không gửi địa chỉ database ra ngoài.
        logger.exception("Không kết nối được database")
        return _not_ready("Không kết nối được database.", database="unavailable")
    except ProgrammingError:
        logger.exception("Database chưa có bảng")
        return _not_ready("Database chưa có bảng, hãy chạy migration.", database="not_migrated")
    if version is None:
        return _not_ready("Chưa có phiên bản mô hình hoạt động.", database="ok", model="missing")
    return ReadyResponse(status="ready", model_version=version)
