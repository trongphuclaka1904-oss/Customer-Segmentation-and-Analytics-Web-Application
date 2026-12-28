"""Bốn bảng của ứng dụng. Mọi thay đổi ở đây phải đi kèm một migration mới."""

from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Identity,
    Index,
    Integer,
    SmallInteger,
    Text,
    UniqueConstraint,
    false,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

from ml.feature_schema import FEATURES


class Base(DeclarativeBase):
    pass


class Customer(Base):
    """Một khách hàng bán sỉ. Khoản chi không được sửa sau khi lưu."""

    __tablename__ = "customers"
    __table_args__ = (
        *(CheckConstraint(f"{name} >= 0", name=f"ck_customers_{name}") for name in FEATURES),
        CheckConstraint("channel IN (1, 2)", name="ck_customers_channel"),
        CheckConstraint("region IN (1, 2, 3)", name="ck_customers_region"),
        CheckConstraint(
            "(source_hash IS NULL) = (source_row IS NULL)", name="ck_customers_source_pair"
        ),
        # Nhập lại cùng tệp không tạo khách trùng. Khách nhập từ form có cặp này là NULL.
        UniqueConstraint("source_hash", "source_row", name="uq_customers_source"),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    fresh: Mapped[int] = mapped_column(Integer)
    milk: Mapped[int] = mapped_column(Integer)
    grocery: Mapped[int] = mapped_column(Integer)
    frozen: Mapped[int] = mapped_column(Integer)
    detergents_paper: Mapped[int] = mapped_column(Integer)
    delicassen: Mapped[int] = mapped_column(Integer)
    channel: Mapped[int | None] = mapped_column(SmallInteger)
    region: Mapped[int | None] = mapped_column(SmallInteger)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    source_hash: Mapped[str | None] = mapped_column(Text)
    source_row: Mapped[int | None] = mapped_column(Integer)


class ModelVersion(Base):
    """Một gói mô hình đã đăng ký. Tối đa một phiên bản hoạt động."""

    __tablename__ = "model_versions"
    __table_args__ = (
        CheckConstraint("k >= 2", name="ck_model_versions_k"),
        UniqueConstraint("artifact_key", name="uq_model_versions_artifact_key"),
        Index(
            "uq_model_versions_active",
            "is_active",
            unique=True,
            postgresql_where=text("is_active"),
        ),
    )

    version: Mapped[str] = mapped_column(Text, primary_key=True)
    k: Mapped[int] = mapped_column(Integer)
    artifact_key: Mapped[str] = mapped_column(Text)
    # "metadata" là tên dành riêng của SQLAlchemy nên thuộc tính Python phải đặt tên khác.
    model_metadata: Mapped[dict[str, Any]] = mapped_column("metadata", JSONB)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    is_active: Mapped[bool] = mapped_column(server_default=false())


class ApiOperation(Base):
    """Kết quả của một thao tác ghi, dùng để trả lại khi client gửi trùng Idempotency-Key."""

    __tablename__ = "api_operations"
    __table_args__ = (
        UniqueConstraint("endpoint", "request_key", name="uq_api_operations_request"),
    )

    operation_id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    endpoint: Mapped[str] = mapped_column(Text)
    request_key: Mapped[str] = mapped_column(Text)
    request_hash: Mapped[str] = mapped_column(Text)
    response_json: Mapped[dict[str, Any]] = mapped_column(JSONB)
    response_status: Mapped[int] = mapped_column(SmallInteger)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class CustomerSegment(Base):
    """Một lượt gán cụm. Gán lại sẽ thêm dòng mới, không sửa dòng cũ."""

    __tablename__ = "customer_segments"
    __table_args__ = (
        CheckConstraint("segment_id >= 0", name="ck_customer_segments_segment_id"),
        UniqueConstraint("operation_id", name="uq_customer_segments_operation_id"),
        # Tìm lượt gán mới nhất của mỗi khách trong một phiên bản.
        Index(
            "ix_customer_segments_latest",
            "model_version",
            "customer_id",
            text("assigned_at DESC"),
            text("id DESC"),
        ),
        # Trang lịch sử, lọc theo phiên bản.
        Index(
            "ix_customer_segments_history",
            "model_version",
            text("assigned_at DESC"),
            text("id DESC"),
        ),
    )

    id: Mapped[int] = mapped_column(BigInteger, Identity(), primary_key=True)
    customer_id: Mapped[int] = mapped_column(ForeignKey("customers.id"))
    model_version: Mapped[str] = mapped_column(ForeignKey("model_versions.version"))
    segment_id: Mapped[int] = mapped_column(Integer)
    assigned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    # NULL khi lượt gán đến từ việc kích hoạt phiên bản, không phải từ API.
    operation_id: Mapped[UUID | None] = mapped_column(ForeignKey("api_operations.operation_id"))
