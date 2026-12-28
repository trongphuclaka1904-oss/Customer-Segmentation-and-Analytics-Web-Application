"""Truy vấn khách hàng kèm lượt gán mới nhất."""

from collections.abc import Sequence

from sqlalchemy import BigInteger, Row, Select, cast, func, select
from sqlalchemy.orm import Session

from backend.app.models import Customer
from backend.app.schemas import CustomerFilter, CustomerQuery
from backend.app.services.assignments import latest_assignments
from ml.feature_schema import FEATURES

# Ép sang BIGINT vì tổng sáu khoản chi có thể vượt giới hạn INTEGER.
_BIG_SPEND = [cast(getattr(Customer, name), BigInteger) for name in FEATURES]
TOTAL_SPEND = sum(_BIG_SPEND[1:], start=_BIG_SPEND[0])


def _select_customers(version: str | None) -> Select:
    latest = latest_assignments(version)
    return select(
        Customer,
        TOTAL_SPEND.label("total_spend"),
        latest.c.segment_id,
        latest.c.assigned_at,
    ).outerjoin(latest, latest.c.customer_id == Customer.id)


def _filtered(version: str | None, filters: CustomerFilter) -> Select:
    statement = _select_customers(version)
    latest_segment = statement.selected_columns.segment_id
    if filters.segment_id is not None:
        statement = statement.where(latest_segment == filters.segment_id)
    if filters.channel is not None:
        statement = statement.where(Customer.channel == filters.channel)
    if filters.region is not None:
        statement = statement.where(Customer.region == filters.region)
    return statement


def _ordered(statement: Select, filters: CustomerFilter) -> Select:
    column = TOTAL_SPEND if filters.sort == "total_spend" else getattr(Customer, filters.sort)
    direction = column.desc() if filters.order == "desc" else column.asc()
    # Thêm ID để hai khách bằng nhau luôn có thứ tự cố định, tránh lặp hoặc sót khi sang trang.
    return statement.order_by(direction, Customer.id)


def list_customers(
    session: Session, version: str | None, query: CustomerQuery
) -> tuple[Sequence[Row], int]:
    statement = _filtered(version, query)
    total = session.scalar(select(func.count()).select_from(statement.subquery()))
    page = _ordered(statement, query).limit(query.page_size)
    return session.execute(page.offset((query.page - 1) * query.page_size)).all(), total


def list_all_customers(
    session: Session, version: str | None, filters: CustomerFilter
) -> Sequence[Row]:
    return session.execute(_ordered(_filtered(version, filters), filters)).all()


def get_customer(session: Session, version: str | None, customer_id: int) -> Row | None:
    return session.execute(_select_customers(version).where(Customer.id == customer_id)).first()
