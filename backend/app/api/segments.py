"""Thống kê và biểu đồ cụm."""

from typing import Annotated

import numpy as np
from fastapi import APIRouter, Query

from backend.app.api.common import SessionDep, error_responses
from backend.app.schemas import (
    ExploredSegments,
    ExploreQuery,
    Point,
    SegmentsSummary,
    SegmentSummary,
    VersionQuery,
    Visualization,
)
from backend.app.services import analytics
from backend.app.services.model_registry import require_version, segment_labels

router = APIRouter(prefix="/segments", tags=["segments"], responses=error_responses(404, 422, 503))


@router.get("/summary")
def get_summary(session: SessionDep, query: Annotated[VersionQuery, Query()]) -> SegmentsSummary:
    """Mỗi khách chỉ được tính một lần, theo lượt gán mới nhất trong phiên bản."""
    version = require_version(session, query.model_version)
    assigned = analytics.load_assigned(session, version)
    labels = segment_labels(version)
    segments = []
    for row in analytics.summarize_segments(assigned, version.k):
        label = labels.get(row["segment_id"], {})
        segments.append(
            SegmentSummary(
                **row, name=label.get("name"), description=label.get("description")
            )
        )
    return SegmentsSummary(
        model_version=version.version,
        k=version.k,
        assigned_customer_count=len(assigned),
        overall_mean=analytics.overall(assigned, np.mean),
        overall_median=analytics.overall(assigned, np.median),
        segments=segments,
    )


@router.get("/visualization")
def get_visualization(
    session: SessionDep, query: Annotated[VersionQuery, Query()]
) -> Visualization:
    """Tọa độ PCA chỉ để vẽ. Màu của điểm là nhãn đã lưu, không tính lại từ tọa độ."""
    version = require_version(session, query.model_version)
    assigned = analytics.load_assigned(session, version)
    coordinates = analytics.project_customers(assigned, version).tolist()
    rows = zip(
        assigned.customer_ids,
        assigned.segment_ids.tolist(),
        coordinates,
        analytics.spend_highlights(assigned),
        strict=True,
    )
    return Visualization(
        model_version=version.version,
        explained_variance_ratio=version.model_metadata["explained_variance_ratio"],
        points=[
            Point(
                customer_id=customer_id,
                segment_id=segment_id,
                pc1=point[0],
                pc2=point[1],
                total_spend=total,
                top_feature=top,
            )
            for customer_id, segment_id, point, (total, top) in rows
        ],
    )


@router.get("/explore", responses=error_responses(409))
def get_explore(
    session: SessionDep, query: Annotated[ExploreQuery, Query()]
) -> ExploredSegments:
    """Nếu chia thành k cụm thì khách được xếp thế nào. Không lưu và không thay kết quả chính thức.

    Đây là chỗ duy nhất chạy K-Means trong lúc phục vụ yêu cầu. Cùng k luôn cho cùng kết quả.
    """
    version = require_version(session, query.model_version)
    result = analytics.explore_segments(session, version, query.k)
    return ExploredSegments(model_version=version.version, k=query.k, **result)
