"""Fixture dùng chung. Kiểm thử chạy trên PostgreSQL thật, không dùng SQLite."""

from collections.abc import Iterator

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import Engine, make_url, text
from sqlalchemy.orm import Session

from backend.app.config import ROOT_DIR, get_settings
from backend.app.db import build_engine, get_session
from backend.app.main import app
from backend.tests import fake_model
from backend.tests.factories import Factory


@pytest.fixture(scope="session")
def test_database_url() -> str:
    url = get_settings().test_database_url
    if not url:
        pytest.fail("Chưa đặt TEST_DATABASE_URL trong .env")
    # Kiểm thử xóa toàn bộ bảng, nên chặn trường hợp trỏ nhầm sang database chính.
    if not (make_url(url).database or "").endswith("_test"):
        pytest.fail("Tên database trong TEST_DATABASE_URL phải kết thúc bằng _test")
    return url


@pytest.fixture(scope="session")
def alembic_config(test_database_url: str) -> Config:
    config = Config(ROOT_DIR / "alembic.ini")
    config.attributes["database_url"] = test_database_url
    return config


@pytest.fixture(scope="session")
def engine(test_database_url: str, alembic_config: Config) -> Iterator[Engine]:
    command.downgrade(alembic_config, "base")
    command.upgrade(alembic_config, "head")
    engine = build_engine(test_database_url)
    yield engine
    engine.dispose()


@pytest.fixture
def session(engine: Engine) -> Iterator[Session]:
    """Mỗi ca chạy trong một giao dịch và luôn được hoàn tác."""
    with engine.connect() as connection:
        transaction = connection.begin()
        with Session(connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()


@pytest.fixture
def client(session: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_session] = lambda: session
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def factory(session: Session, tmp_path, monkeypatch) -> Factory:
    """Tạo dữ liệu mẫu, dùng gói và hàm ML giả trong thư mục tạm."""
    monkeypatch.setattr(get_settings(), "model_dir", tmp_path)
    fake_model.install(monkeypatch)
    return Factory(session, tmp_path)


@pytest.fixture
def live(engine: Engine, tmp_path, monkeypatch) -> Iterator[Factory]:
    """Mỗi yêu cầu dùng một kết nối riêng và commit thật, để kiểm tra yêu cầu đồng thời."""

    def new_session():
        with Session(engine) as session:
            yield session

    monkeypatch.setattr(get_settings(), "model_dir", tmp_path)
    fake_model.install(monkeypatch)
    app.dependency_overrides[get_session] = new_session
    with Session(engine) as session:
        yield Factory(session, tmp_path)
    app.dependency_overrides.clear()
    with engine.begin() as connection:
        connection.execute(
            text("TRUNCATE customers, model_versions, customer_segments, api_operations CASCADE")
        )
