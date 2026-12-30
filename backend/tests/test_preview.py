"""Thử gán sáu khoản chi giả định: phải giống gán thật và không ghi gì."""

import pytest
from sqlalchemy import event, func, select

from backend.app.models import ApiOperation, Customer, CustomerSegment, ModelVersion
from ml.feature_schema import FEATURES, MAX_SPEND

SPEND = dict.fromkeys(FEATURES, 4000)
MIXED = dict(zip(FEATURES, (12000, 5796, 7951, 3072, 2881, 1525), strict=True))


def count_rows(session):
    tables = (Customer, CustomerSegment, ApiOperation, ModelVersion)
    return [session.scalar(select(func.count()).select_from(table)) for table in tables]


@pytest.mark.parametrize(
    "spend",
    [SPEND, MIXED, dict.fromkeys(FEATURES, 0), dict.fromkeys(FEATURES, MAX_SPEND)],
    ids=["đều nhau", "trung bình UCI", "toàn 0", "tối đa"],
)
def test_preview_matches_the_real_assignment(client, factory, spend):
    factory.version(active=True)
    preview = client.post("/cluster/preview", json=spend)
    assert preview.status_code == 200
    body = preview.json()
    created = client.post(
        "/customers", json=spend | {"assign_segment": True}, headers={"Idempotency-Key": "k"}
    ).json()
    point = client.get("/segments/visualization").json()["points"][0]
    assert point["customer_id"] == created["customer_id"]
    assignment = created["assignment"]
    del assignment["assigned_at"]
    assert body == assignment | {"pc1": point["pc1"], "pc2": point["pc2"]}


def test_preview_writes_nothing(client, factory, session, engine):
    factory.version(active=True)
    factory.assign(factory.customer(), 0)
    before = count_rows(session)
    statements = []

    def record(connection, cursor, statement, *args):
        statements.append(statement.split()[0].upper())

    event.listen(engine, "before_cursor_execute", record)
    try:
        for _ in range(3):
            assert client.post("/cluster/preview", json=SPEND).status_code == 200
    finally:
        event.remove(engine, "before_cursor_execute", record)
    assert set(statements) == {"SELECT"}
    assert count_rows(session) == before


def test_preview_uses_the_requested_version(client, factory):
    factory.version("strict", distance_threshold=0.01)
    factory.version("v1", active=True)
    active = client.post("/cluster/preview", json=SPEND).json()
    assert (active["model_version"], active["is_unusual"]) == ("v1", False)
    other = client.post("/cluster/preview?model_version=strict", json=SPEND).json()
    assert (other["model_version"], other["is_unusual"]) == ("strict", True)
    missing = client.post("/cluster/preview?model_version=missing", json=SPEND)
    assert (missing.status_code, missing.json()["code"]) == (404, "version_not_found")


def test_preview_needs_a_usable_model(client, factory):
    response = client.post("/cluster/preview", json=SPEND)
    assert (response.status_code, response.json()["code"]) == (503, "no_active_model")
    factory.version(active=True)
    (factory.model_dir / "v1" / "model.joblib").unlink()
    response = client.post("/cluster/preview", json=SPEND)
    assert (response.status_code, response.json()["code"]) == (503, "model_unavailable")


@pytest.mark.parametrize("value", [-1, MAX_SPEND + 1, 1.5, "5", True, None])
def test_preview_rejects_bad_spend(client, factory, value):
    factory.version(active=True)
    response = client.post("/cluster/preview", json=SPEND | {"frozen": value})
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["frozen"]


def test_preview_lists_missing_and_unknown_fields(client, factory):
    factory.version(active=True)
    assert set(client.post("/cluster/preview", json={}).json()["fields"]) == set(FEATURES)
    # Kênh và vùng không tham gia chia cụm, nhận vào sẽ khiến người gọi tưởng là có ảnh hưởng.
    response = client.post("/cluster/preview", json=SPEND | {"channel": 1})
    assert list(response.json()["fields"]) == ["channel"]
