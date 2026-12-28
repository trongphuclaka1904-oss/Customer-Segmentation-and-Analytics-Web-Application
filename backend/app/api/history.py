"""Lịch sử gán cụm."""

from typing import Annotated

from fastapi import APIRouter, Query

from backend.app.api.common import SessionDep, assignment_fields, error_responses
from backend.app.schemas import HistoryItem, HistoryPage, PageQuery
from backend.app.services.assignments import list_history
from backend.app.services.model_registry import find_version

router = APIRouter(tags=["history"])


@router.get("/cluster-history", responses=error_responses(404, 422, 503))
def get_history(session: SessionDep, query: Annotated[PageQuery, Query()]) -> HistoryPage:
    """Bỏ trống `model_version` để xem mọi phiên bản, không chỉ bản hoạt động."""
    if query.model_version is not None:
        find_version(session, query.model_version)
    rows, total = list_history(
        session,
        limit=query.page_size,
        offset=(query.page - 1) * query.page_size,
        version=query.model_version,
    )
    items = [
        HistoryItem(id=row.id, customer_id=row.customer_id, **assignment_fields(row, version))
        for row, version in rows
    ]
    return HistoryPage(items=items, total=total, page=query.page, page_size=query.page_size)
