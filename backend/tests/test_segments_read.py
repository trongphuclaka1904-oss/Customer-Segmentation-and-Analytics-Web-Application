"""Thống kê, biểu đồ, lịch sử và phiên bản."""

import pytest


def test_reassigned_customer_counts_once(client, factory):
    """Hai lượt trong lịch sử, một khách trong thống kê, một điểm trên biểu đồ."""
    factory.version(active=True)
    customer = factory.customer()
    factory.assign(customer, 1, minutes=0)
    factory.assign(customer, 1, minutes=5)
    history = client.get("/cluster-history").json()
    summary = client.get("/segments/summary").json()
    chart = client.get("/segments/visualization").json()
    assert history["total"] == len(history["items"]) == 2
    assert history["items"][0]["assigned_at"] == "2026-01-01T08:05:00Z"
    assert summary["assigned_customer_count"] == 1
    assert [point["customer_id"] for point in chart["points"]] == [customer.id]


def test_totals_match_across_endpoints(client, factory):
    factory.version("old")
    factory.version("v1", active=True)
    for number in range(9):
        customer = factory.customer(spend=100 * (number + 1))
        factory.assign(customer, number % 2, "old")
        if number < 7:
            factory.assign(customer, number % 3, "v1")
    summary = client.get("/segments/summary").json()
    chart = client.get("/segments/visualization").json()
    assert summary["model_version"] == chart["model_version"] == "v1"
    assert summary["assigned_customer_count"] == len(chart["points"]) == 7
    assert sum(segment["count"] for segment in summary["segments"]) == 7
    assert sum(segment["share"] for segment in summary["segments"]) == pytest.approx(1)
    for segment in summary["segments"]:
        number = segment["segment_id"]
        listed = client.get(f"/customers?segment_id={number}").json()["total"]
        plotted = sum(point["segment_id"] == number for point in chart["points"])
        assert segment["count"] == listed == plotted
    old = client.get("/segments/summary?model_version=old").json()
    assert old["assigned_customer_count"] == 9


def test_summary_values(client, factory):
    factory.version(active=True)
    for spend, segment in ((10, 0), (20, 0), (90, 0), (40, 1)):
        factory.assign(factory.customer(spend=spend), segment)
    body = client.get("/segments/summary").json()
    first, second, empty = body["segments"]
    assert (first["mean_spend"]["milk"], first["median_spend"]["milk"]) == (40, 20)
    assert (first["share"], first["spend_share"]) == (0.75, 0.75)
    assert first["name"] == "Cụm giả 0"
    assert second["count"] == 1
    assert (empty["count"], empty["mean_spend"], empty["median_spend"]) == (0, None, None)
    assert body["overall_mean"]["milk"] == 40
    assert body["overall_median"]["milk"] == 30


def test_version_without_assignments(client, factory):
    factory.version(active=True)
    summary = client.get("/segments/summary").json()
    assert summary["assigned_customer_count"] == 0
    assert [segment["share"] for segment in summary["segments"]] == [None] * 3
    assert client.get("/segments/visualization").json()["points"] == []


@pytest.mark.parametrize("path", ["/segments/summary", "/segments/visualization"])
def test_analysis_needs_active_model(client, factory, path):
    factory.version("v1")
    response = client.get(path)
    assert response.status_code == 503
    assert response.json()["code"] == "no_active_model"


@pytest.mark.parametrize(
    "path", ["/customers", "/customers/export", "/segments/summary", "/segments/visualization",
             "/cluster-history", "/customers/1"],
)  # fmt: skip
def test_unknown_version(client, factory, path):
    response = client.get(f"{path}?model_version=missing")
    assert response.status_code == 404
    assert response.json()["code"] == "version_not_found"


def test_chart_uses_saved_label(client, factory):
    factory.version(active=True)
    # Theo quy tắc giả, khách này thuộc cụm 2, nhưng nhãn đã lưu là 0.
    factory.assign(factory.customer(spend=1), 0)
    assert client.get("/segments/visualization").json()["points"][0]["segment_id"] == 0


def test_chart_spend_highlights(client, factory):
    factory.version(active=True)
    factory.assign(factory.customer(spend=10, frozen=500), 0)
    factory.assign(factory.customer(spend=0), 0)
    factory.assign(factory.customer(spend=7), 0)
    points = client.get("/segments/visualization").json()["points"]
    assert [(point["total_spend"], point["top_feature"]) for point in points] == [
        (550, "frozen"),
        (0, None),
        (42, "fresh"),
    ]
    for point in points:
        customer = client.get(f"/customers/{point['customer_id']}").json()
        assert customer["total_spend"] == point["total_spend"]


def test_history_filter_and_pages(client, factory):
    factory.version("v1")
    factory.version("v2", active=True)
    customer = factory.customer()
    rows = [factory.assign(customer, 0, "v1", minutes=n) for n in range(3)]
    newest = factory.assign(customer, 1, "v2", minutes=9)
    everything = client.get("/cluster-history").json()
    assert [item["id"] for item in everything["items"]] == [
        newest.id, *(row.id for row in reversed(rows))
    ]  # fmt: skip
    page = client.get("/cluster-history?model_version=v1&page=2&page_size=2").json()
    assert page["total"] == 3
    assert [item["id"] for item in page["items"]] == [rows[0].id]


def test_model_versions(client, factory):
    assert client.get("/model-versions").json() == {"items": []}
    factory.version("v1")
    factory.version("v2", active=True)
    items = client.get("/model-versions").json()["items"]
    assert {item["version"]: item["is_active"] for item in items} == {"v1": False, "v2": True}
    assert items[0]["evaluation"][0]["k"] == 3
    assert items[0]["segments"][1]["name"] == "Cụm giả 1"
