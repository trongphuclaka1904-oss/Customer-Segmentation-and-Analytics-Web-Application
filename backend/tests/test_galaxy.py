"""Khách tương tự và thử đổi K: đúng như scikit-learn tính, đúng phiên bản và không ghi gì."""

import numpy as np
import pytest
from sklearn.cluster import KMeans
from sklearn.metrics import adjusted_rand_score, silhouette_score
from sklearn.neighbors import NearestNeighbors
from sqlalchemy import event, func, select

from backend.app.models import ApiOperation, Customer, CustomerSegment, ModelVersion
from backend.tests import fake_model
from ml import galaxy
from ml.feature_schema import FEATURES, MAX_SPEND


def random_spends(count: int) -> np.ndarray:
    """Phân bố lệch phải và nhiều số 0, giống dữ liệu thật."""
    rng = np.random.default_rng(7)
    X = rng.lognormal(8, 1.3, (count, 6)).astype("int64")
    X[rng.random(X.shape) < 0.03] = 0
    return X.astype("float64")


@pytest.fixture
def spends() -> np.ndarray:
    return random_spends(60)


@pytest.fixture
def add_customers(factory):
    """Tạo khách theo từng dòng của X, gán hết vào cụm 0 của v1."""

    def add(X: np.ndarray) -> list[int]:
        factory.version(active=True, package={"preprocess": fake_model.make_preprocess(X)})
        customers = [
            factory.customer(**dict(zip(FEATURES, map(int, row), strict=True))) for row in X
        ]
        for customer in customers:
            factory.assign(customer, 0)
        return [customer.id for customer in customers]

    return add


# --- ml/galaxy.py ---


def test_most_similar_matches_scikit_learn():
    X = random_spends(440)
    package = {"preprocess": fake_model.make_preprocess(X)}
    scaled = package["preprocess"].transform(X)
    expected_distances, expected = NearestNeighbors(n_neighbors=6).fit(scaled).kneighbors(scaled)
    for number, x in enumerate(X):
        order, distances = galaxy.most_similar(package, x, X, 6)
        assert order[0] == expected[number][0] == number
        assert order.tolist() == expected[number].tolist()
        np.testing.assert_allclose(distances, expected_distances[number], atol=1e-9)


def test_most_similar_ignores_the_original_scale():
    """Khách nhỏ chi gấp đôi khác nhiều hơn khách lớn chi thêm cùng số tiền."""
    X = np.array([[100_000] * 6, [101_000] * 6, [1_000] * 6, [2_000] * 6], dtype="float64")
    package = {"preprocess": fake_model.make_preprocess(X)}
    _, close = galaxy.most_similar(package, X[0], X[1:2], 1)
    _, far = galaxy.most_similar(package, X[2], X[3:], 1)
    assert far[0] > 50 * close[0]


def test_most_similar_with_ties_and_few_rows():
    X = np.array([[5] * 6, [9] * 6, [5] * 6, [MAX_SPEND] * 6, [0] * 6], dtype="float64")
    package = {"preprocess": fake_model.make_preprocess(X)}
    order, distances = galaxy.most_similar(package, X[0], X, 10)
    assert order.tolist()[:2] == [0, 2]
    assert distances.tolist()[:2] == [0, 0]
    assert sorted(order.tolist()) == [0, 1, 2, 3, 4]
    assert np.isfinite(distances).all()


def test_fit_segments_orders_by_median_total_and_repeats_exactly():
    X = random_spends(300)
    package = {"preprocess": fake_model.make_preprocess(X)}
    model = galaxy.fit_segments(package, X, 4)
    medians = [np.median(X.sum(axis=1)[model.labels_ == number]) for number in range(4)]
    assert medians == sorted(medians, reverse=True)
    # Tâm cụm cũng phải đổi thứ tự theo nhãn, nếu không khách mới sẽ bị gán nhầm cụm.
    scaled = package["preprocess"].transform(X)
    assert model.transform(scaled).argmin(axis=1).tolist() == model.labels_.tolist()
    again = galaxy.fit_segments(package, X, 4)
    assert again.labels_.tolist() == model.labels_.tolist()


# --- GET /customers/{id}/similar ---


def test_similar_customers_match_scikit_learn(client, add_customers, spends):
    ids = add_customers(spends)
    scaled = fake_model.make_preprocess(spends).transform(spends)
    distances, positions = NearestNeighbors(n_neighbors=5).fit(scaled).kneighbors()
    for number in range(0, 60, 7):
        body = client.get(f"/customers/{ids[number]}/similar").json()
        assert (body["customer_id"], body["model_version"]) == (ids[number], "v1")
        assert [item["customer_id"] for item in body["items"]] == [
            ids[position] for position in positions[number]
        ]
        found = [item["distance"] for item in body["items"]]
        assert found == pytest.approx(distances[number].tolist())
        assert body["items"][0]["segment_name"] == "Cụm giả 0"


def test_similar_customers_can_come_from_another_segment(client, factory, add_customers, spends):
    ids = add_customers(spends)
    neighbour = client.get(f"/customers/{ids[0]}/similar").json()["items"][0]
    factory.assign(factory.session.get(Customer, neighbour["customer_id"]), 2, minutes=5)
    moved = client.get(f"/customers/{ids[0]}/similar").json()["items"][0]
    assert moved == neighbour | {"segment_id": 2, "segment_name": "Cụm giả 2"}


def test_only_assigned_customers_are_suggested(client, factory, add_customers, spends):
    ids = add_customers(spends)
    first = dict(zip(FEATURES, map(int, spends[0]), strict=True))
    twin = factory.customer(**first)
    nearest = [item["customer_id"] for item in client.get(f"/customers/{ids[0]}/similar").json()["items"]]
    assert twin.id not in nearest
    # Khách chưa gán vẫn hỏi được, và khách giống hệt có khoảng cách 0.
    body = client.get(f"/customers/{twin.id}/similar").json()
    assert (body["items"][0]["customer_id"], body["items"][0]["distance"]) == (ids[0], 0)


@pytest.mark.parametrize(("count", "expected"), [(1, 0), (2, 1), (4, 3), (8, 5)])
def test_fewer_than_five_neighbours(client, add_customers, spends, count, expected):
    ids = add_customers(spends[:count])
    response = client.get(f"/customers/{ids[0]}/similar")
    assert response.status_code == 200
    found = [item["customer_id"] for item in response.json()["items"]]
    assert len(found) == len(set(found)) == expected
    assert ids[0] not in found


def test_similar_customers_errors(client, factory, add_customers, spends):
    customer = factory.customer()
    response = client.get(f"/customers/{customer.id}/similar")
    assert (response.status_code, response.json()["code"]) == (503, "no_active_model")
    ids = add_customers(spends[:3])
    for path, status, code in (
        ("/customers/999999/similar", 404, "customer_not_found"),
        (f"/customers/{ids[0]}/similar?model_version=missing", 404, "version_not_found"),
        ("/customers/0/similar", 422, "invalid_input"),
        ("/customers/abc/similar", 422, "invalid_input"),
        (f"/customers/{ids[0]}/similar?count=9", 422, "invalid_input"),
    ):
        response = client.get(path)
        assert (response.status_code, response.json()["code"]) == (status, code), path
    (factory.model_dir / "v1" / "model.joblib").unlink()
    response = client.get(f"/customers/{ids[0]}/similar")
    assert (response.status_code, response.json()["code"]) == (503, "model_unavailable")


# --- GET /segments/explore ---


@pytest.mark.parametrize("k", [2, 3, 4, 5])
def test_explore_matches_scikit_learn(client, add_customers, spends, k):
    ids = add_customers(spends)
    body = client.get(f"/segments/explore?k={k}").json()
    assert (body["model_version"], body["k"]) == ("v1", k)
    assert [point["customer_id"] for point in body["points"]] == ids

    labels = np.array([point["segment_id"] for point in body["points"]])
    scaled = fake_model.make_preprocess(spends).transform(spends)
    expected = KMeans(k, n_init=20, random_state=42).fit_predict(scaled)
    assert adjusted_rand_score(expected, labels) == 1
    assert body["silhouette"] == pytest.approx(silhouette_score(scaled, expected))

    totals = spends.sum(axis=1)
    medians = [np.median(totals[labels == number]) for number in range(k)]
    assert medians == sorted(medians, reverse=True)
    for number, segment in enumerate(body["segments"]):
        assert segment["segment_id"] == number
        assert segment["count"] == int((labels == number).sum())
        assert (segment["name"], segment["description"]) == (None, None)
        median = np.median(spends[labels == number], axis=0)
        assert list(segment["median_spend"].values()) == median.tolist()


def test_explore_repeats_exactly_and_writes_nothing(
    client, factory, add_customers, spends, session, engine
):
    add_customers(spends)
    tables = (Customer, CustomerSegment, ApiOperation, ModelVersion)

    def count_rows():
        return [session.scalar(select(func.count()).select_from(table)) for table in tables]

    before = count_rows()
    summary = client.get("/segments/summary").json()
    statements = []

    def record(connection, cursor, statement, *args):
        statements.append(statement.split()[0].upper())

    event.listen(engine, "before_cursor_execute", record)
    try:
        first, second = (client.get("/segments/explore?k=4").json() for _ in range(2))
    finally:
        event.remove(engine, "before_cursor_execute", record)
    assert first == second
    assert set(statements) == {"SELECT"}
    assert count_rows() == before
    assert client.get("/segments/summary").json() == summary


def test_explore_uses_only_customers_assigned_in_that_version(
    client, factory, add_customers, spends
):
    ids = add_customers(spends)
    factory.version("other", package={"preprocess": fake_model.make_preprocess(spends[:10])})
    for customer_id in ids[:10]:
        factory.assign(factory.session.get(Customer, customer_id), 1, "other")
    body = client.get("/segments/explore?k=2&model_version=other").json()
    assert body["model_version"] == "other"
    assert [point["customer_id"] for point in body["points"]] == ids[:10]


@pytest.mark.parametrize("query", ["", "?k=1", "?k=6", "?k=abc", "?k=3.5", "?k=3&seed=1"])
def test_explore_rejects_bad_parameters(client, add_customers, spends, query):
    add_customers(spends[:10])
    response = client.get(f"/segments/explore{query}")
    assert (response.status_code, response.json()["code"]) == (422, "invalid_input")


def test_explore_needs_enough_different_customers(client, add_customers):
    # Bốn khách nhưng chỉ có ba mức chi khác nhau.
    X = np.array([[1] * 6, [50] * 6, [50] * 6, [900] * 6], dtype="float64")
    add_customers(X)
    assert client.get("/segments/explore?k=2").status_code == 200
    response = client.get("/segments/explore?k=3")
    assert (response.status_code, response.json()["code"]) == (409, "not_enough_customers")
    assert "4 khách" in response.json()["message"]


def test_explore_without_a_usable_model(client, factory):
    response = client.get("/segments/explore?k=3")
    assert (response.status_code, response.json()["code"]) == (503, "no_active_model")
    factory.version(active=True)
    (factory.model_dir / "v1" / "model.joblib").unlink()
    response = client.get("/segments/explore?k=3")
    assert (response.status_code, response.json()["code"]) == (503, "model_unavailable")
    factory.version("empty")
    response = client.get("/segments/explore?k=3&model_version=empty")
    assert (response.status_code, response.json()["code"]) == (409, "not_enough_customers")
