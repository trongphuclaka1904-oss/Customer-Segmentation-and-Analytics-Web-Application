"""Gán cụm cho khách đã có."""

from fastapi import APIRouter

from backend.app.api.common import IdempotencyKey, SessionDep, error_responses
from backend.app.schemas import ClusterRequest, ClusterResult
from backend.app.services.assignments import assign_customer

router = APIRouter(tags=["customers"])


@router.post("/cluster", status_code=201, responses=error_responses(404, 409, 422, 503))
def post_cluster(session: SessionDep, key: IdempotencyKey, data: ClusterRequest) -> ClusterResult:
    """Gán bằng phiên bản đang hoạt động và thêm một dòng lịch sử."""
    return ClusterResult.model_validate(assign_customer(session, key, data.customer_id))
