"""Kích hoạt phiên bản: gán lại mọi khách, hoặc không thay đổi gì."""

import json

import pytest
from sqlalchemy import func, select

from backend.app.models import CustomerSegment, ModelVersion
from backend.app.services import activation
from backend.app.services.activation import ActivationError, activate
from backend.tests import fake_model


def active_versions(session):
    return list(session.scalars(select(ModelVersion.version).where(ModelVersion.is_active)))


def history_count(session):
    return session.scalar(select(func.count()).select_from(CustomerSegment))


def test_every_customer_gets_a_label(client, factory, session):
    factory.version("v1", active=True)
    imported = factory.customer(spend=100, source_hash="abc", source_row=1)
    from_form = factory.customer(spend=9000)
    factory.assign(imported, 0, "v1")
    result = activate(session, fake_model.write_package(factory.model_dir, "v2"))
    assert (result.customer_count, result.new_assignments) == (2, 2)
    assert result.segment_counts == [1, 0, 1]
    assert active_versions(session) == ["v2"]
    items = client.get("/customers").json()["items"]
    labels = {item["id"]: item["assignment"]["segment_id"] for item in items}
    assert labels == {imported.id: 2, from_form.id: 0}
    # Lịch sử của phiên bản cũ còn nguyên.
    assert client.get("/cluster-history?model_version=v1").json()["total"] == 1


def test_activating_again_adds_nothing(factory, session):
    folder = fake_model.write_package(factory.model_dir, "v1")
    factory.customer()
    activate(session, folder)
    late = factory.customer()
    assert activate(session, folder).new_assignments == 1
    assert activate(session, folder).new_assignments == 0
    assert history_count(session) == 2
    assert late.id


def test_switching_back_to_an_old_version(factory, session):
    factory.customer()
    first = fake_model.write_package(factory.model_dir, "v1")
    activate(session, first)
    activate(session, fake_model.write_package(factory.model_dir, "v2"))
    activate(session, first)
    assert active_versions(session) == ["v1"]
    assert history_count(session) == 2


def test_failure_keeps_old_version(factory, session, monkeypatch):
    factory.customer()
    activate(session, fake_model.write_package(factory.model_dir, "v1"))

    def crash(*args):
        raise RuntimeError("hỏng giữa chừng")

    # Lỗi sau khi đã đăng ký phiên bản và gán xong mọi khách.
    monkeypatch.setattr(activation, "update", crash)
    with pytest.raises(RuntimeError):
        activate(session, fake_model.write_package(factory.model_dir, "v2"))
    assert active_versions(session) == ["v1"]
    assert session.get(ModelVersion, "v2") is None
    assert history_count(session) == 1


def test_bad_package_is_refused(factory, session):
    folder = fake_model.write_package(factory.model_dir, "v1", features=["milk"])
    with pytest.raises(ActivationError, match="features"):
        activate(session, folder)
    with pytest.raises(ActivationError, match="thiếu tệp"):
        activate(session, factory.model_dir / "missing")
    with pytest.raises(ActivationError, match="Tên phiên bản"):
        activate(session, factory.model_dir / "tên lạ")
    assert active_versions(session) == []


def test_same_name_with_other_model_is_refused(factory, session):
    folder = fake_model.write_package(factory.model_dir, "v1")
    activate(session, folder)
    import joblib

    from ml.contract import sha256

    joblib.dump({"preprocess": 1, "kmeans": 2, "pca": 3}, folder / "model.joblib")
    metadata = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
    metadata["artifact_sha256"] = sha256(folder / "model.joblib")
    (folder / "metadata.json").write_text(json.dumps(metadata), encoding="utf-8")
    with pytest.raises(ActivationError, match="tên phiên bản mới"):
        activate(session, folder)


def test_segment_names_can_be_edited(factory, session):
    folder = fake_model.write_package(factory.model_dir, "v1")
    activate(session, folder)
    path = folder / "metadata.json"
    path.write_text(path.read_text(encoding="utf-8").replace("Cụm giả 0", "Chi lớn"), "utf-8")
    activate(session, folder)
    version = session.get(ModelVersion, "v1")
    session.refresh(version)
    assert version.model_metadata["segments"][0]["name"] == "Chi lớn"


def test_activation_without_customers(factory, session):
    result = activate(session, fake_model.write_package(factory.model_dir, "v1"))
    assert result.segment_counts == [0, 0, 0]
    assert active_versions(session) == ["v1"]
