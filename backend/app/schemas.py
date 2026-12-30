"""Hợp đồng JSON của API."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from ml.feature_schema import MAX_SPEND


class HealthResponse(BaseModel):
    status: str


class ReadyResponse(BaseModel):
    status: str
    model_version: str


class ErrorResponse(BaseModel):
    """Dạng lỗi chung. `fields` chỉ rõ phần nào sai để giao diện hiển thị đúng chỗ."""

    code: str
    message: str
    fields: dict[str, str] = {}


# --- Tham số truy vấn ---

VersionName = Annotated[str, Field(max_length=100, pattern=r"^[A-Za-z0-9._-]+$")]


class VersionQuery(BaseModel):
    # Gõ sai tên bộ lọc phải báo lỗi, nếu không người dùng sẽ tưởng dữ liệu đã được lọc.
    model_config = ConfigDict(extra="forbid", protected_namespaces=())

    model_version: VersionName | None = Field(None, description="Bỏ trống để dùng bản hoạt động")


class PageQuery(VersionQuery):
    page: int = Field(1, ge=1, le=1_000_000)
    page_size: int = Field(20, ge=1, le=100)


class ExploreQuery(VersionQuery):
    k: int = Field(ge=2, le=5, description="Số cụm muốn thử")


class CustomerFilter(VersionQuery):
    segment_id: int | None = Field(None, ge=0, le=1000)
    channel: int | None = Field(None, ge=1, le=2)
    region: int | None = Field(None, ge=1, le=3)
    sort: Literal[
        "id", "total_spend", "fresh", "milk", "grocery", "frozen", "detergents_paper", "delicassen"
    ] = "id"
    order: Literal["asc", "desc"] = "asc"


class CustomerQuery(CustomerFilter, PageQuery):
    pass


# --- Nội dung yêu cầu ghi ---

# strict: từ chối "100", 100.5 và true thay vì âm thầm đổi thành số nguyên.
SpendInput = Annotated[int, Field(strict=True, ge=0, le=MAX_SPEND)]


class SpendValues(BaseModel):
    """Sáu khoản chi, là toàn bộ những gì mô hình dùng để chia cụm."""

    model_config = ConfigDict(extra="forbid")

    fresh: SpendInput
    milk: SpendInput
    grocery: SpendInput
    frozen: SpendInput
    detergents_paper: SpendInput
    delicassen: SpendInput


class CustomerCreate(SpendValues):
    channel: Annotated[int, Field(strict=True, ge=1, le=2)] | None = None
    region: Annotated[int, Field(strict=True, ge=1, le=3)] | None = None
    assign_segment: bool = Field(False, strict=True, description="Gán cụm ngay khi tạo")


class ClusterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_id: int = Field(strict=True, ge=1, le=2**63 - 1)


# --- Phản hồi ---


class Response(BaseModel):
    model_config = ConfigDict(protected_namespaces=())


class Spend(Response):
    """Sáu khoản chi theo đơn vị tiền tệ của nguồn."""

    fresh: float
    milk: float
    grocery: float
    frozen: float
    detergents_paper: float
    delicassen: float


class Assignment(Response):
    segment_id: int
    segment_name: str | None
    model_version: str
    assigned_at: datetime


class NewAssignment(Assignment):
    distance_to_center: float
    is_unusual: bool


class CustomerCreated(Response):
    customer_id: int
    assignment: NewAssignment | None


class ClusterResult(NewAssignment):
    customer_id: int


class ClusterPreview(Response):
    segment_id: int
    segment_name: str | None
    model_version: str
    distance_to_center: float
    is_unusual: bool
    pc1: float
    pc2: float


class Customer(Response):
    id: int
    fresh: int
    milk: int
    grocery: int
    frozen: int
    detergents_paper: int
    delicassen: int
    total_spend: int
    channel: int | None
    region: int | None
    created_at: datetime
    assignment: Assignment | None


class CustomerPage(Response):
    items: list[Customer]
    total: int
    page: int
    page_size: int
    model_version: str | None


class SegmentComparison(Response):
    segment_median: Spend
    overall_median: Spend


class CustomerDetail(Customer):
    comparison: SegmentComparison | None = Field(description="null khi khách chưa được gán")
    distance_to_center: float | None = Field(description="null khi chưa gán hoặc thiếu gói mô hình")
    is_unusual: bool | None = Field(description="Khoảng cách vượt ngưỡng của mô hình")
    history: list[Assignment] = Field(description="Tối đa 20 lượt gần nhất, mọi phiên bản")
    history_total: int


class SimilarCustomer(Response):
    customer_id: int
    segment_id: int
    segment_name: str | None
    distance: float = Field(description="Khoảng cách trên sáu khoản chi đã chuẩn hóa")


class SimilarCustomers(Response):
    customer_id: int
    model_version: str
    items: list[SimilarCustomer] = Field(description="Tối đa năm khách, giống nhất đứng trước")


class SegmentSummary(Response):
    segment_id: int
    name: str | None = None
    description: str | None = None
    count: int
    share: float | None
    spend_share: float | None
    mean_spend: Spend | None
    median_spend: Spend | None


class SegmentsSummary(Response):
    model_version: str
    k: int
    assigned_customer_count: int
    overall_mean: Spend | None
    overall_median: Spend | None
    segments: list[SegmentSummary]


class Point(Response):
    customer_id: int
    segment_id: int
    pc1: float
    pc2: float
    total_spend: int
    top_feature: str | None = Field(description="Nhóm hàng chi nhiều nhất, null khi chi toàn 0")


class Visualization(Response):
    model_version: str
    explained_variance_ratio: list[float]
    points: list[Point]


class ExploredPoint(Response):
    customer_id: int
    segment_id: int


class ExploredSegments(Response):
    """Kết quả thử, không phải của mô hình. Mã cụm ở đây không liên quan tới cụm chính thức."""

    model_version: str = Field(description="Phiên bản cho biết cách chuẩn hóa và những khách nào")
    k: int
    silhouette: float
    segments: list[SegmentSummary]
    points: list[ExploredPoint]


class HistoryItem(Assignment):
    id: int
    customer_id: int


class HistoryPage(Response):
    items: list[HistoryItem]
    total: int
    page: int
    page_size: int


class SegmentLabel(Response):
    segment_id: int
    name: str
    description: str


class EvaluationRow(Response):
    preprocessing: str
    k: int
    silhouette: float
    inertia: float
    sizes: list[int]
    stability_ari: float


class ModelVersionInfo(Response):
    version: str
    k: int
    is_active: bool
    created_at: datetime
    seed: int
    n_samples: int
    explained_variance_ratio: list[float]
    segments: list[SegmentLabel]
    evaluation: list[EvaluationRow]


class ModelVersionList(Response):
    items: list[ModelVersionInfo]
