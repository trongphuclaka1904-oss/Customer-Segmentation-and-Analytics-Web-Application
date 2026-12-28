"""Engine và session SQLAlchemy."""

from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session

from backend.app.config import get_settings


def build_engine(url: str) -> Engine:
    connect_args = {
        # Ngắn để API báo lỗi sớm thay vì treo khi database không chạy.
        "connect_timeout": 3,
        # Luôn trả thời gian theo UTC, không phụ thuộc múi giờ của máy chủ PostgreSQL.
        "options": "-c timezone=UTC",
    }
    return create_engine(url, pool_pre_ping=True, connect_args=connect_args)


@lru_cache
def get_engine() -> Engine:
    return build_engine(get_settings().database_url)


def get_session() -> Iterator[Session]:
    """Dependency của FastAPI. Session đóng mà chưa commit thì mọi thay đổi bị hủy."""
    with Session(get_engine()) as session:
        yield session
