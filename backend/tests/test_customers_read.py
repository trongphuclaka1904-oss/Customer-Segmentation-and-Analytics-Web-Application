"""Danh sách, bộ lọc, xuất CSV và chi tiết khách."""

import csv
import io

import pytest

from ml.feature_schema import FEATURES, MAX_SPEND


def ids(response):
    assert response.status_code == 200, response.text
    return [item["id"] for item in response.json()["items"]]


def test_list_works_without_model(client, factory):
    customer = factory.customer()
    body = client.get("/customers").json()
    assert body["total"] == 1
    assert body["model_version"] is None
    assert body["items"][0]["id"] == customer.id
    assert body["items"][0]["assignment"] is None


def test_empty_list(client, factory):
    body = client.get("/customers").json()
    assert (body["items"], body["total"], body["page"], body["page_size"]) == ([], 0, 1, 20)


def test_list_shows_latest_assignment(client, factory):
    factory.version(active=True)
    customer = factory.customer()
    factory.assign(customer, 1, minutes=5)
    factory.assign(customer, 0, minutes=0)
    items = client.get("/customers").json()["items"]
    assert len(items) == 1
    assert items[0]["assignment"] == {
        "segment_id": 1,
        "segment_name": "Cụm giả 1",
        "model_version": "v1",
        "assigned_at": "2026-01-01T08:05:00Z",
    }


def test_same_time_uses_highest_id(client, factory):
    factory.version(active=True)
    customer = factory.customer()
    factory.assign(customer, 0)
    factory.assign(customer, 2)
    assert client.get("/customers").json()["items"][0]["assignment"]["segment_id"] == 2


def test_version_changes_labels(client, factory):
    factory.version("v1")
    factory.version("v2", active=True)
    customer = factory.customer()
    factory.assign(customer, 0, "v1", minutes=9)
    factory.assign(customer, 2, "v2")
    label = lambda query: client.get(f"/customers{query}").json()["items"][0]["assignment"]
    assert label("")["segment_id"] == 2
    assert label("?model_version=v1")["segment_id"] == 0


def test_filters_combine(client, factory):
    factory.version(active=True)
    match = factory.customer(channel=1, region=2)
    others = [factory.customer(channel=2, region=2), factory.customer(channel=1, region=3)]
    wrong_segment = factory.customer(channel=1, region=2)
    unassigned = factory.customer(channel=1, region=2)
    for customer in (match, *others):
        factory.assign(customer, 1)
    factory.assign(wrong_segment, 0)
    response = client.get("/customers?segment_id=1&channel=1&region=2")
    assert ids(response) == [match.id]
    assert response.json()["total"] == 1
    assert unassigned.id in ids(client.get("/customers?channel=1&region=2"))


def test_filter_uses_latest_label_only(client, factory):
    factory.version(active=True)
    customer = factory.customer()
    factory.assign(customer, 0, minutes=0)
    factory.assign(customer, 1, minutes=1)
    assert ids(client.get("/customers?segment_id=0")) == []
    assert ids(client.get("/customers?segment_id=1")) == [customer.id]


@pytest.mark.parametrize("order", ["asc", "desc"])
def test_pages_cover_every_customer_once(client, factory, order):
    # Nhiều khách bằng nhau để bắt lỗi thứ tự không ổn định giữa các trang.
    created = [factory.customer(spend=spend).id for spend in (5, 1, 5, 5, 1, 9, 5)]
    seen = []
    for page in (1, 2, 3, 4):
        response = client.get(f"/customers?sort=fresh&order={order}&page={page}&page_size=2")
        assert response.json()["total"] == len(created)
        seen += ids(response)
    assert sorted(seen) == sorted(created)
    assert ids(client.get("/customers?page=5&page_size=2")) == []


@pytest.mark.parametrize("sort", ["total_spend", *FEATURES])
def test_sorting(client, factory, sort):
    low, high = factory.customer(spend=1), factory.customer(spend=2)
    assert ids(client.get(f"/customers?sort={sort}&order=desc")) == [high.id, low.id]


def test_total_spend_can_exceed_integer_limit(client, factory):
    factory.customer(spend=MAX_SPEND)
    item = client.get("/customers?sort=total_spend").json()["items"][0]
    assert item["total_spend"] == MAX_SPEND * 6


def test_export_contains_all_filtered_customers(client, factory):
    factory.version(active=True)
    customers = [factory.customer(spend=n, channel=1) for n in range(1, 26)]
    factory.customer(channel=2)
    factory.assign(customers[0], 0)
    response = client.get("/customers/export?channel=1")
    assert response.headers["content-type"].startswith("text/csv")
    assert response.content.startswith(b"\xef\xbb\xbf")  # Excel cần dấu này để đọc tiếng Việt
    rows = list(csv.DictReader(io.StringIO(response.content.decode("utf-8-sig"))))
    assert [int(row["Mã khách"]) for row in rows] == [customer.id for customer in customers]
    assert rows[0]["Tên cụm"] == "Cụm giả 0"
    assert rows[0]["Tổng chi"] == "6"
    assert rows[1]["Tên cụm"] == ""


def test_detail(client, factory):
    factory.version("v1")
    factory.version("v2", active=True)
    customer, other = factory.customer(spend=2000), factory.customer(spend=4000)
    far = factory.customer(spend=9000)
    factory.assign(customer, 2, "v1")
    factory.assign(customer, 2, "v2", minutes=1)
    factory.assign(other, 2, "v2")
    factory.assign(far, 0, "v2")
    body = client.get(f"/customers/{customer.id}").json()
    assert body["assignment"]["model_version"] == "v2"
    assert body["comparison"]["segment_median"]["fresh"] == 3000
    assert body["comparison"]["overall_median"]["fresh"] == 4000
    # Tổng chi 12.000 cách tâm giả 10.000 là 0,2 đơn vị.
    assert body["distance_to_center"] == pytest.approx(0.2)
    assert body["is_unusual"] is False
    assert [item["model_version"] for item in body["history"]] == ["v2", "v1"]
    assert body["history_total"] == 2


def test_detail_marks_unusual_customer(client, factory):
    factory.version(active=True)
    customer = factory.customer(spend=100_000)
    factory.assign(customer, 0)
    assert client.get(f"/customers/{customer.id}").json()["is_unusual"] is True


def test_detail_of_unassigned_customer(client, factory):
    factory.version(active=True)
    body = client.get(f"/customers/{factory.customer().id}").json()
    for key in ("assignment", "comparison", "distance_to_center", "is_unusual"):
        assert body[key] is None
    assert body["history"] == []


def test_detail_without_package_keeps_profile(client, factory):
    factory.version(active=True)
    customer = factory.customer()
    factory.assign(customer, 1)
    (factory.model_dir / "v1" / "model.joblib").unlink()
    body = client.get(f"/customers/{customer.id}").json()
    assert body["assignment"]["segment_id"] == 1
    assert body["comparison"] is not None
    assert body["distance_to_center"] is None


def test_unknown_customer(client, factory):
    response = client.get("/customers/999999")
    assert response.status_code == 404
    assert response.json()["code"] == "customer_not_found"
