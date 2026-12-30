"""Danh sách, xuất CSV và chi tiết khách hàng."""

import csv
import io
from typing import Annotated

import numpy as np
from fastapi import APIRouter, Path, Query, Response
from sqlalchemy import Row

from backend.app.api.common import (
    IdempotencyKey,
    SessionDep,
    assignment_fields,
    error_responses,
)
from backend.app.errors import ApiError, customer_not_found
from backend.app.models import Customer as CustomerRow
from backend.app.models import ModelVersion
from backend.app.schemas import (
    Assignment,
    Customer,
    CustomerCreate,
    CustomerCreated,
    CustomerDetail,
    CustomerFilter,
    CustomerPage,
    CustomerQuery,
    SegmentComparison,
    SimilarCustomer,
    SimilarCustomers,
    VersionQuery,
)
from backend.app.services import analytics
from backend.app.services import customers as customer_service
from backend.app.services.assignments import create_customer, list_history
from backend.app.services.model_registry import (
    find_version,
    require_version,
    segment_name,
)
from ml.feature_schema import FEATURES

router = APIRouter(prefix="/customers", tags=["customers"])

CustomerId = Annotated[int, Path(ge=1, le=2**63 - 1)]
HISTORY_LIMIT = 20
CSV_COLUMNS = {
    "id": "Mã khách",
    "fresh": "Đồ tươi",
    "milk": "Sữa",
    "grocery": "Tạp hóa",
    "frozen": "Đông lạnh",
    "detergents_paper": "Tẩy rửa và giấy",
    "delicassen": "Thực phẩm chế biến",
    "total_spend": "Tổng chi",
    "channel": "Kênh",
    "region": "Vùng",
}
CSV_ASSIGNMENT_COLUMNS = {
    "segment_id": "Mã cụm",
    "segment_name": "Tên cụm",
    "model_version": "Phiên bản mô hình",
    "assigned_at": "Thời điểm gán",
}


def _to_customer(row: Row, version: ModelVersion | None) -> Customer:
    customer, total_spend, segment_id, assigned_at = row
    assignment = None
    if segment_id is not None:
        assignment = Assignment(
            segment_id=segment_id,
            segment_name=segment_name(version, segment_id),
            model_version=version.version,
            assigned_at=assigned_at,
        )
    return Customer(
        id=customer.id,
        **{name: getattr(customer, name) for name in FEATURES},
        total_spend=total_spend,
        channel=customer.channel,
        region=customer.region,
        created_at=customer.created_at,
        assignment=assignment,
    )


@router.get("", responses=error_responses(404, 422, 503))
def list_customers(session: SessionDep, query: Annotated[CustomerQuery, Query()]) -> CustomerPage:
    """Vẫn xem được khi chưa có mô hình, lúc đó `assignment` là null."""
    version = find_version(session, query.model_version)
    name = version.version if version else None
    rows, total = customer_service.list_customers(session, name, query)
    return CustomerPage(
        items=[_to_customer(row, version) for row in rows],
        total=total,
        page=query.page,
        page_size=query.page_size,
        model_version=name,
    )


@router.post("", status_code=201, responses=error_responses(409, 422, 503))
def post_customer(
    session: SessionDep, key: IdempotencyKey, data: CustomerCreate
) -> CustomerCreated:
    """Tạo hồ sơ. Với `assign_segment=true`, hồ sơ và lượt gán cùng được lưu hoặc cùng bị hủy."""
    return CustomerCreated.model_validate(create_customer(session, key, data))


# Phải khai báo trước /{customer_id}, nếu không "export" bị hiểu là mã khách.
@router.get("/export", response_class=Response, responses=error_responses(404, 422, 503))
def export_customers(session: SessionDep, query: Annotated[CustomerFilter, Query()]) -> Response:
    """Tệp CSV gồm mọi khách khớp bộ lọc, không phân trang."""
    version = find_version(session, query.model_version)
    rows = customer_service.list_all_customers(session, version.version if version else None, query)
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([*CSV_COLUMNS.values(), *CSV_ASSIGNMENT_COLUMNS.values()])
    for row in rows:
        customer = _to_customer(row, version).model_dump(mode="json")
        assignment = customer["assignment"] or {}
        writer.writerow(
            [customer[key] for key in CSV_COLUMNS]
            + [assignment.get(key) for key in CSV_ASSIGNMENT_COLUMNS]
        )
    return Response(
        # utf-8-sig thêm dấu hiệu để Excel nhận ra tiếng Việt.
        content=output.getvalue().encode("utf-8-sig"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="customers.csv"'},
    )


@router.get("/{customer_id}", responses=error_responses(404, 422, 503))
def get_customer(
    session: SessionDep,
    customer_id: CustomerId,
    query: Annotated[VersionQuery, Query()],
) -> CustomerDetail:
    """Hồ sơ, so sánh với cụm và lịch sử gán của một khách."""
    version = find_version(session, query.model_version)
    row = customer_service.get_customer(session, version.version if version else None, customer_id)
    if row is None:
        raise customer_not_found(customer_id)
    customer = _to_customer(row, version)

    comparison = distance = is_unusual = None
    if customer.assignment is not None:
        assigned = analytics.load_assigned(session, version)
        summary = analytics.summarize_segments(assigned, version.k)
        comparison = SegmentComparison(
            segment_median=summary[customer.assignment.segment_id]["median_spend"],
            overall_median=analytics.overall(assigned, np.median),
        )
        try:
            distance = analytics.distance_to_center(
                version, [getattr(customer, name) for name in FEATURES]
            )
            is_unusual = distance > version.model_metadata["distance_threshold"]
        except ApiError:
            # Thiếu gói mô hình thì vẫn xem được hồ sơ, chỉ không có khoảng cách.
            pass

    history, history_total = list_history(session, limit=HISTORY_LIMIT, customer_id=customer_id)
    return CustomerDetail(
        **customer.model_dump(),
        comparison=comparison,
        distance_to_center=distance,
        is_unusual=is_unusual,
        history=[assignment_fields(*item) for item in history],
        history_total=history_total,
    )


@router.get("/{customer_id}/similar", responses=error_responses(404, 422, 503))
def get_similar_customers(
    session: SessionDep, customer_id: CustomerId, query: Annotated[VersionQuery, Query()]
) -> SimilarCustomers:
    """Những khách có sáu khoản chi giống khách này nhất, có thể thuộc cụm khác."""
    version = require_version(session, query.model_version)
    customer = session.get(CustomerRow, customer_id)
    if customer is None:
        raise customer_not_found(customer_id)
    return SimilarCustomers(
        customer_id=customer_id,
        model_version=version.version,
        items=[
            SimilarCustomer(**item, segment_name=segment_name(version, item["segment_id"]))
            for item in analytics.similar_customers(session, version, customer)
        ],
    )
