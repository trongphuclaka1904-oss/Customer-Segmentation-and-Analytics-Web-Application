"""Database phải tự từ chối dữ liệu sai, kể cả khi dữ liệu không đi qua API."""

from datetime import UTC, datetime
from uuid import uuid4

import pytest
from sqlalchemy.exc import DataError, IntegrityError

from backend.app.models import ApiOperation, Customer, CustomerSegment, ModelVersion
from ml.feature_schema import FEATURES, MAX_SPEND


def make_customer(**overrides) -> Customer:
    return Customer(**(dict.fromkeys(FEATURES, 100) | overrides))


def make_version(version="v1", **overrides) -> ModelVersion:
    values = {"k": 3, "artifact_key": f"{version}.joblib", "model_metadata": {}} | overrides
    return ModelVersion(version=version, **values)


def make_operation(**overrides) -> ApiOperation:
    values = {
        "endpoint": "POST /cluster",
        "request_key": "key-1",
        "request_hash": "hash",
        "response_json": {},
        "response_status": 201,
    } | overrides
    return ApiOperation(**values)


def assert_rejected(session, *rows, constraint, error=IntegrityError):
    session.add_all(rows)
    with pytest.raises(error) as caught:
        session.flush()
    assert constraint in str(caught.value.orig)


def test_customer_columns_follow_feature_schema():
    columns = [column.name for column in Customer.__table__.columns]
    assert tuple(columns[1:7]) == FEATURES


def test_valid_customers_are_saved(session):
    lowest = make_customer(**dict.fromkeys(FEATURES, 0))
    highest = make_customer(**dict.fromkeys(FEATURES, MAX_SPEND), channel=2, region=3)
    session.add_all([lowest, highest])
    session.flush()
    session.refresh(lowest)
    assert lowest.id != highest.id
    assert lowest.channel is None
    assert lowest.created_at.tzinfo is not None


@pytest.mark.parametrize("feature", FEATURES)
def test_negative_spend_is_rejected(session, feature):
    assert_rejected(session, make_customer(**{feature: -1}), constraint=f"ck_customers_{feature}")


@pytest.mark.parametrize("feature", FEATURES)
def test_missing_spend_is_rejected(session, feature):
    assert_rejected(session, make_customer(**{feature: None}), constraint=feature)


def test_spend_over_limit_is_rejected(session):
    row = make_customer(fresh=MAX_SPEND + 1)
    assert_rejected(session, row, constraint="integer", error=DataError)


@pytest.mark.parametrize(("column", "value"), [("channel", 3), ("channel", 0), ("region", 4)])
def test_unknown_category_is_rejected(session, column, value):
    assert_rejected(session, make_customer(**{column: value}), constraint=f"ck_customers_{column}")


def test_same_source_row_is_rejected(session):
    rows = [make_customer(source_hash="abc", source_row=1) for _ in range(2)]
    assert_rejected(session, *rows, constraint="uq_customers_source")


def test_identical_customers_from_different_rows_are_kept(session):
    session.add_all([make_customer(source_hash="abc", source_row=n) for n in (1, 2)])
    session.add_all([make_customer(), make_customer()])
    session.flush()


@pytest.mark.parametrize("source", [{"source_hash": "abc"}, {"source_row": 1}])
def test_incomplete_source_is_rejected(session, source):
    assert_rejected(session, make_customer(**source), constraint="ck_customers_source_pair")


def test_only_one_active_version(session):
    session.add_all([make_version("v1"), make_version("v2"), make_version("v3", is_active=True)])
    session.flush()
    second_active = make_version("v4", is_active=True)
    assert_rejected(session, second_active, constraint="uq_model_versions_active")


def test_version_needs_at_least_two_segments(session):
    assert_rejected(session, make_version(k=1), constraint="ck_model_versions_k")


def test_metadata_keeps_vietnamese_text(session):
    names = {"segment_names": ["Chi lớn, đa ngành hàng", "Tạp hóa, sữa, tẩy rửa"]}
    version = make_version(model_metadata=names)
    session.add(version)
    session.flush()
    session.refresh(version)
    assert version.model_metadata == names


def test_reassigning_keeps_every_history_row(session):
    customer, version = make_customer(), make_version()
    session.add_all([customer, version])
    session.flush()
    session.add_all(
        CustomerSegment(customer_id=customer.id, model_version="v1", segment_id=1)
        for _ in range(2)
    )
    session.flush()


def test_assignment_needs_existing_customer(session):
    session.add(make_version())
    session.flush()
    row = CustomerSegment(customer_id=999_999, model_version="v1", segment_id=0)
    assert_rejected(session, row, constraint="customer_segments_customer_id_fkey")


def test_assignment_needs_existing_version(session):
    customer = make_customer()
    session.add(customer)
    session.flush()
    row = CustomerSegment(customer_id=customer.id, model_version="none", segment_id=0)
    assert_rejected(session, row, constraint="customer_segments_model_version_fkey")


def test_negative_segment_is_rejected(session):
    customer = make_customer()
    session.add_all([customer, make_version()])
    session.flush()
    row = CustomerSegment(customer_id=customer.id, model_version="v1", segment_id=-1)
    assert_rejected(session, row, constraint="ck_customer_segments_segment_id")


def test_one_operation_creates_at_most_one_assignment(session):
    customer, operation = make_customer(), make_operation(operation_id=uuid4())
    session.add_all([customer, make_version(), operation])
    session.flush()
    rows = [
        CustomerSegment(
            customer_id=customer.id,
            model_version="v1",
            segment_id=0,
            assigned_at=datetime.now(UTC),
            operation_id=operation.operation_id,
        )
        for _ in range(2)
    ]
    assert_rejected(session, *rows, constraint="uq_customer_segments_operation_id")


def test_request_key_is_unique_per_endpoint(session):
    session.add_all([make_operation(), make_operation(endpoint="POST /customers")])
    session.flush()
    assert_rejected(session, make_operation(), constraint="uq_api_operations_request")
