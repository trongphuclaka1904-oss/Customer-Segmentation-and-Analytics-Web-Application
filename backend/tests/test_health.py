"""/health chỉ báo API còn sống, /ready báo đã gán cụm được chưa."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from backend.app.db import build_engine, get_session
from backend.app.main import app
from backend.app.models import ModelVersion


def test_health_does_not_need_database():
    response = TestClient(app).get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_ready_without_active_model(client, session):
    session.add(ModelVersion(version="v1", k=3, artifact_key="v1", model_metadata={}))
    session.flush()
    response = client.get("/ready")
    assert response.status_code == 503
    assert response.json()["code"] == "not_ready"
    assert response.json()["fields"] == {"database": "ok", "model": "missing"}


def test_ready_with_active_model(client, factory):
    factory.version("v1", active=True)
    response = client.get("/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ready", "model_version": "v1"}


def test_ready_when_package_is_missing(client, factory):
    factory.version("v1", active=True)
    (factory.model_dir / "v1" / "model.joblib").unlink()
    response = client.get("/ready")
    assert response.status_code == 503
    assert response.json()["fields"] == {"database": "ok", "model": "unavailable"}


def test_ready_before_migration(client, session):
    # Giao dịch của fixture sẽ hoàn tác lệnh này.
    session.execute(text("DROP TABLE customer_segments, model_versions"))
    response = client.get("/ready")
    assert response.status_code == 503
    assert response.json()["fields"] == {"database": "not_migrated"}


def test_ready_when_database_is_down():
    # Cổng 1 không có PostgreSQL. Phản hồi không được lộ địa chỉ hay mật khẩu.
    broken = build_engine("postgresql+psycopg://someone:secret-pw@127.0.0.1:1/nothing")

    def broken_session():
        with Session(broken) as session:
            yield session

    app.dependency_overrides[get_session] = broken_session
    try:
        response = TestClient(app).get("/ready")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert response.json()["fields"] == {"database": "unavailable"}
    assert "secret-pw" not in response.text and "127.0.0.1" not in response.text


@pytest.mark.parametrize(
    ("origin", "allowed"),
    [("http://127.0.0.1:5173", True), ("http://example.com", False)],
)
def test_cors_only_allows_frontend(origin, allowed):
    response = TestClient(app).get("/health", headers={"Origin": origin})
    assert ("access-control-allow-origin" in response.headers) is allowed
