"""Truy vấn lượt gán cụm."""

from sqlalchemy import Subquery, func, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from backend.app.models import CustomerSegment, ModelVersion


def latest_assignments(version: str | None) -> Subquery:
    """Lượt gán mới nhất của mỗi khách trong một phiên bản.

    Danh sách, thống kê và biểu đồ đều dùng truy vấn này nên số liệu luôn khớp nhau.
    version = None cho kết quả rỗng, dùng khi chưa có mô hình hoạt động.
    """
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
    """Mọi lượt gán, mới nhất trước, kèm tổng số. Bỏ trống bộ lọc để lấy tất cả."""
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
