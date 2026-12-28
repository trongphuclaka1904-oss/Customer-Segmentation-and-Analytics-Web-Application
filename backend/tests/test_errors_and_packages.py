"""Dạng lỗi chung và việc đọc gói mô hình."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from backend.app.db import build_engine, get_session
from backend.app.main import app
from backend.app.services import model_registry


@pytest.mark.parametrize(
    ("query", "field"),
    [
        ("page=0", "page"),
        ("page=99999999999999999999", "page"),
        ("page_size=101", "page_size"),
        ("page=abc", "page"),
        ("page=1.5", "page"),
        ("sort=password", "sort"),
        ("order=up", "order"),
        ("channel=3", "channel"),
        ("region=0", "region"),
        ("segment_id=-1", "segment_id"),
        ("model_version=a%00b", "model_version"),
        ("model_version=../x", "model_version"),
        ("segment=1", "segment"),
    ],
)
def test_bad_query_names_the_field(client, query, field):
    response = client.get(f"/customers?{query}")
    assert response.status_code == 422
    body = response.json()
    assert body["code"] == "invalid_input"
    assert list(body["fields"]) == [field]
    assert body["fields"][field] != "Giá trị không hợp lệ."


@pytest.mark.parametrize("customer_id", ["abc", "0", "-1", str(2**63)])
def test_bad_customer_id(client, customer_id):
    response = client.get(f"/customers/{customer_id}")
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["customer_id"]


def test_unknown_path_uses_common_shape(client):
    response = client.get("/nothing")
    assert response.status_code == 404
    assert set(response.json()) == {"code", "message", "fields"}


def test_database_down_uses_common_shape():
    broken = build_engine("postgresql+psycopg://someone:secret-pw@127.0.0.1:1/nothing")

    def broken_session():
        with Session(broken) as session:
            yield session

    app.dependency_overrides[get_session] = broken_session
    try:
        response = TestClient(app).get("/customers")
    finally:
        app.dependency_overrides.clear()
    assert response.status_code == 503
    assert response.json()["code"] == "database_unavailable"
    assert "secret-pw" not in response.text


def test_unexpected_error_hides_details(client, factory, monkeypatch):
    def crash(*args):
        raise RuntimeError("chi tiết nội bộ")

    factory.version(active=True)
    factory.assign(factory.customer(), 0)
    monkeypatch.setattr("ml.profiling.summarize", crash)
    response = TestClient(app, raise_server_exceptions=False).get("/segments/summary")
    assert response.status_code == 500
    assert response.json()["code"] == "internal_error"
    assert "nội bộ" not in response.text


def test_changed_package_is_never_opened(client, factory, monkeypatch):
    factory.version(active=True)
    path = factory.model_dir / "v1" / "model.joblib"
    path.write_bytes(path.read_bytes() + b"x")
    opened = []
    monkeypatch.setattr(model_registry.joblib, "load", lambda *args: opened.append(args))
    response = client.get("/segments/visualization")
    assert response.status_code == 503
    assert response.json()["code"] == "model_unavailable"
    assert opened == []


def test_other_library_version_is_rejected(client, factory):
    versions = {"scikit-learn": "0.0.1", "numpy": "0.0.1", "joblib": "0.0.1"}
    factory.version(active=True, library_versions=versions)
    assert client.get("/segments/visualization").status_code == 503


def test_package_is_read_once(factory, monkeypatch):
    version = factory.version(active=True)
    calls = []
    load = model_registry.joblib.load
    monkeypatch.setattr(
        model_registry.joblib, "load", lambda file: calls.append(1) or load(file)
    )
    assert model_registry.load_package(version) is model_registry.load_package(version)
    assert len(calls) == 1
