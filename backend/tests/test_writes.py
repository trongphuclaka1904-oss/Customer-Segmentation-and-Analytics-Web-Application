"""Tạo khách, gán cụm, chống gửi trùng và hoàn tác khi lỗi."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from backend.app.main import app
from backend.app.models import ApiOperation, Customer, CustomerSegment
from ml.feature_schema import FEATURES, MAX_SPEND

SPEND = dict.fromkeys(FEATURES, 4000)  # Tổng chi 24.000, cụm giả 1


def post(client, path, body, key="key-1"):
    return client.post(path, json=body, headers={"Idempotency-Key": key})


def counts(session):
    """(số khách, số lượt gán, số thao tác đã lưu)."""
    return tuple(
        session.scalar(select(func.count()).select_from(table))
        for table in (Customer, CustomerSegment, ApiOperation)
    )


def test_create_without_assignment(client, factory, session):
    # Chưa có mô hình nào mà vẫn lưu được hồ sơ.
    response = post(client, "/customers", SPEND | {"channel": 1})
    assert response.status_code == 201
    body = response.json()
    assert body["assignment"] is None
    assert counts(session) == (1, 0, 1)
    saved = client.get(f"/customers/{body['customer_id']}").json()
    assert (saved["milk"], saved["channel"], saved["region"]) == (4000, 1, None)


def test_create_with_assignment(client, factory, session):
    factory.version(active=True)
    response = post(client, "/customers", SPEND | {"assign_segment": True})
    assert response.status_code == 201
    body = response.json()
    assignment = body["assignment"]
    assert assignment["segment_id"] == 1
    assert assignment["segment_name"] == "Cụm giả 1"
    assert assignment["model_version"] == "v1"
    assert assignment["distance_to_center"] == pytest.approx(0.1)
    assert assignment["is_unusual"] is False
    assert counts(session) == (1, 1, 1)
    # Kết quả trên form khớp với lịch sử và danh sách.
    item = client.get("/cluster-history").json()["items"][0]
    assert item["customer_id"] == body["customer_id"]
    assert item["assigned_at"] == assignment["assigned_at"]
    listed = client.get("/customers").json()["items"][0]["assignment"]
    assert listed["assigned_at"] == assignment["assigned_at"]


def test_unusual_customer_is_flagged(client, factory):
    factory.version(active=True)
    body = dict.fromkeys(FEATURES, MAX_SPEND) | {"assign_segment": True}
    assert post(client, "/customers", body).json()["assignment"]["is_unusual"] is True


def test_reassigning_adds_history_but_counts_once(client, factory, session):
    factory.version(active=True)
    customer = factory.customer(spend=4000)
    for number in (1, 2):
        response = post(client, "/cluster", {"customer_id": customer.id}, key=f"key-{number}")
        assert response.status_code == 201
        assert response.json()["segment_id"] == 1
    assert client.get("/cluster-history").json()["total"] == 2
    assert client.get("/segments/summary").json()["assigned_customer_count"] == 1


@pytest.mark.parametrize("path", ["/customers", "/cluster"])
def test_same_request_twice_has_one_effect(client, factory, session, path):
    factory.version(active=True)
    customer = factory.customer()
    bodies = {"/customers": SPEND | {"assign_segment": True}, "/cluster": {"customer_id": customer.id}}
    first = post(client, path, bodies[path])
    before = counts(session)
    second = post(client, path, bodies[path])
    assert (second.status_code, second.json()) == (201, first.json())
    assert counts(session) == before


def test_defaults_do_not_change_the_request(client, factory):
    first = post(client, "/customers", SPEND)
    explicit = SPEND | {"assign_segment": False, "channel": None, "region": None}
    assert post(client, "/customers", explicit).json() == first.json()


def test_replay_works_after_model_is_gone(client, factory, session):
    version = factory.version(active=True)
    first = post(client, "/customers", SPEND | {"assign_segment": True})
    version.is_active = False
    session.commit()
    assert post(client, "/customers", SPEND | {"assign_segment": True}).json() == first.json()


def test_same_key_with_other_content_is_rejected(client, factory, session):
    post(client, "/customers", SPEND)
    before = counts(session)
    response = post(client, "/customers", SPEND | {"milk": 1})
    assert response.status_code == 409
    assert response.json()["code"] == "idempotency_conflict"
    assert counts(session) == before


def test_same_key_on_another_endpoint_is_independent(client, factory):
    factory.version(active=True)
    created = post(client, "/customers", SPEND).json()
    response = post(client, "/cluster", {"customer_id": created["customer_id"]})
    assert response.status_code == 201


def test_unknown_customer(client, factory, session):
    factory.version(active=True)
    response = post(client, "/cluster", {"customer_id": 999_999})
    assert response.status_code == 404
    assert counts(session) == (0, 0, 0)


def test_no_active_model_leaves_nothing_behind(client, factory, session):
    body = SPEND | {"assign_segment": True}
    response = post(client, "/customers", body)
    assert response.status_code == 503
    assert response.json()["code"] == "no_active_model"
    assert counts(session) == (0, 0, 0)
    # Có mô hình rồi thì gửi lại đúng khóa cũ phải thành công.
    factory.version(active=True)
    assert post(client, "/customers", body).status_code == 201
    assert counts(session) == (1, 1, 1)


def test_missing_package_leaves_nothing_behind(client, factory, session):
    factory.version(active=True)
    (factory.model_dir / "v1" / "model.joblib").unlink()
    response = post(client, "/customers", SPEND | {"assign_segment": True})
    assert response.status_code == 503
    assert response.json()["code"] == "model_unavailable"
    assert counts(session) == (0, 0, 0)


def test_crash_during_inference_leaves_nothing_behind(client, factory, session, monkeypatch):
    def crash(*args):
        raise RuntimeError("hỏng giữa chừng")

    factory.version(active=True)
    monkeypatch.setattr("ml.inference.assign", crash)
    safe_client = TestClient(app, raise_server_exceptions=False)
    assert post(safe_client, "/customers", SPEND | {"assign_segment": True}).status_code == 500
    assert counts(session) == (0, 0, 0)


def test_label_outside_range_is_rejected(client, factory, session, monkeypatch):
    import numpy as np

    factory.version(active=True)
    monkeypatch.setattr("ml.inference.assign", lambda package, X: (np.array([3]), np.array([1.0])))
    assert post(client, "/customers", SPEND | {"assign_segment": True}).status_code == 503
    assert counts(session) == (0, 0, 0)


@pytest.mark.parametrize("value", [-1, MAX_SPEND + 1, 1.5, 5.0, "5", True, None])
def test_bad_spend_names_the_field(client, factory, session, value):
    response = post(client, "/customers", SPEND | {"frozen": value})
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["frozen"]
    assert response.json()["fields"]["frozen"] != "Giá trị không hợp lệ."
    assert counts(session) == (0, 0, 0)


@pytest.mark.parametrize(
    ("change", "field"),
    [({"channel": 3}, "channel"), ({"region": 0}, "region"), ({"assign_segment": "yes"}, "assign_segment"),
     ({"total": 5}, "total")],
)  # fmt: skip
def test_bad_optional_fields(client, factory, change, field):
    response = post(client, "/customers", SPEND | change)
    assert response.status_code == 422
    assert list(response.json()["fields"]) == [field]


def test_every_missing_field_is_listed(client, factory):
    response = post(client, "/customers", {})
    assert set(response.json()["fields"]) == set(FEATURES)


def test_broken_json(client):
    headers = {"Idempotency-Key": "k", "Content-Type": "application/json"}
    response = client.post("/customers", content=b"{oops", headers=headers)
    assert response.status_code == 422
    assert response.json()["fields"] == {"body": "Nội dung không phải JSON hợp lệ."}


@pytest.mark.parametrize("headers", [{}, {"Idempotency-Key": ""}, {"Idempotency-Key": "k" * 201}])
def test_key_is_required(client, factory, session, headers):
    response = client.post("/customers", json=SPEND, headers=headers)
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["Idempotency-Key"]
    assert counts(session) == (0, 0, 0)
