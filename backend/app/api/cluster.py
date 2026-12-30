"""Gán cụm cho khách đã có và thử gán cho khách giả định."""

from typing import Annotated

from fastapi import APIRouter, Query

from backend.app.api.common import IdempotencyKey, SessionDep, error_responses
from backend.app.schemas import (
    ClusterPreview,
    ClusterRequest,
    ClusterResult,
    SpendValues,
    VersionQuery,
)
from backend.app.services.analytics import preview_customer
from backend.app.services.assignments import assign_customer
from backend.app.services.model_registry import require_version

router = APIRouter(tags=["customers"])


@router.post("/cluster", status_code=201, responses=error_responses(404, 409, 422, 503))
def post_cluster(session: SessionDep, key: IdempotencyKey, data: ClusterRequest) -> ClusterResult:
    """Gán bằng phiên bản đang hoạt động và thêm một dòng lịch sử."""
    return ClusterResult.model_validate(assign_customer(session, key, data.customer_id))


@router.post("/cluster/preview", responses=error_responses(404, 422, 503))
def post_preview(
    session: SessionDep, data: SpendValues, query: Annotated[VersionQuery, Query()]
) -> ClusterPreview:
    """Cho biết sáu khoản chi này sẽ thuộc cụm nào. Không lưu gì, nên không cần Idempotency-Key."""
    version = require_version(session, query.model_version)
    return ClusterPreview.model_validate(preview_customer(version, data))
