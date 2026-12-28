"""Các yêu cầu chạy cùng lúc trên nhiều kết nối PostgreSQL thật."""

import threading
from concurrent.futures import ThreadPoolExecutor

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.main import app
from backend.app.models import ApiOperation, Customer, CustomerSegment
from backend.app.services.activation import activate
from backend.tests import fake_model
from ml.feature_schema import FEATURES

BODY = dict.fromkeys(FEATURES, 4000) | {"assign_segment": True}
WORKERS = 5


def send_together(requests):
    """Gửi mọi yêu cầu cùng một thời điểm, mỗi yêu cầu một luồng."""
    barrier = threading.Barrier(len(requests))

    def send(request):
        body, key = request
        barrier.wait()
        return TestClient(app).post("/customers", json=body, headers={"Idempotency-Key": key})

    with ThreadPoolExecutor(len(requests)) as pool:
        return list(pool.map(send, requests))


def count(session, table):
    return session.scalar(select(func.count()).select_from(table))


def test_same_key_together_creates_one_customer(live):
    live.version(active=True)
    responses = send_together([(BODY, "same")] * WORKERS)
    assert [response.status_code for response in responses] == [201] * WORKERS
    assert len({response.text for response in responses}) == 1
    for table in (Customer, CustomerSegment, ApiOperation):
        assert count(live.session, table) == 1


def test_same_key_with_different_bodies_together(live):
    live.version(active=True)
    responses = send_together([(BODY | {"milk": n}, "same") for n in range(WORKERS)])
    assert sorted(r.status_code for r in responses) == [201] + [409] * (WORKERS - 1)
    assert count(live.session, Customer) == 1


def test_different_keys_together(live):
    live.version(active=True)
    responses = send_together([(BODY, f"key-{n}") for n in range(WORKERS)])
    assert len({response.json()["customer_id"] for response in responses}) == WORKERS


def test_customer_created_during_activation_gets_new_label(live, engine, monkeypatch):
    """Yêu cầu đang gán bằng v1 khi v2 được kích hoạt: khách đó vẫn phải có nhãn v2."""
    live.version("v1", active=True)
    folder = fake_model.write_package(live.model_dir, "v2")
    inside, release = threading.Event(), threading.Event()

    def slow_assign(package, X):
        if threading.current_thread().name.startswith("slow"):
            inside.set()
            assert release.wait(10)
        return fake_model.assign(package, X)

    monkeypatch.setattr("ml.inference.assign", slow_assign)

    def create():
        # TestClient chạy endpoint ở luồng khác, nên gọi thẳng service để kiểm soát thứ tự.
        from backend.app.schemas import CustomerCreate
        from backend.app.services.assignments import create_customer

        with Session(engine) as session:
            return create_customer(session, "slow-key", CustomerCreate(**BODY))

    def switch():
        with Session(engine) as session:
            return activate(session, folder)

    with ThreadPoolExecutor(1, "slow") as slow, ThreadPoolExecutor(1, "switch") as other:
        created = slow.submit(create)
        assert inside.wait(10)
        activated = other.submit(switch)
        # Việc kích hoạt phải chờ yêu cầu đang dở.
        threading.Event().wait(0.5)
        assert not activated.done()
        release.set()
        assert created.result(10)["assignment"]["model_version"] == "v1"
        assert activated.result(10).new_assignments == 1
    item = TestClient(app).get("/customers").json()["items"][0]
    assert item["assignment"]["model_version"] == "v2"
