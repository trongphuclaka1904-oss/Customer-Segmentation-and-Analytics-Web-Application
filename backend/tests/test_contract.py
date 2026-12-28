"""Gói giả phải đạt cùng bộ kiểm tra với gói thật, và bộ kiểm tra phải bắt được lỗi."""

import numpy as np
import pytest

from backend.tests import fake_model
from ml.contract import check_package
from ml.feature_schema import FEATURES


def test_fake_package_meets_contract(tmp_path, monkeypatch):
    fake_model.install(monkeypatch)
    assert check_package(fake_model.write_package(tmp_path)) == []


def test_missing_files_are_reported(tmp_path):
    assert check_package(tmp_path) == ["thiếu tệp model.joblib"]


@pytest.mark.parametrize(
    ("overrides", "expected"),
    [
        ({"features": list(reversed(FEATURES))}, "features"),
        ({"artifact_sha256": "0" * 64}, "artifact_sha256"),
        ({"library_versions": {}}, "scikit-learn"),
        ({"segments": [{"segment_id": 0, "name": "A", "description": "B"}]}, "segments"),
        ({"evaluation": [{"k": 3}]}, "evaluation"),
        ({"distance_threshold": 0}, "distance_threshold"),
        ({"version": "other"}, "version"),
    ],
)
def test_bad_metadata_is_reported(tmp_path, monkeypatch, overrides, expected):
    fake_model.install(monkeypatch)
    folder = fake_model.write_package(tmp_path, "fake-v1", **overrides)
    assert expected in " ".join(check_package(folder))


@pytest.mark.parametrize(
    ("target", "result", "expected"),
    [
        ("ml.inference.assign", (np.array([0, 1, 3]), np.ones(3)), "assign"),
        ("ml.inference.assign", (np.array([0, 1, 2]), np.array([1, np.inf, 1])), "assign"),
        ("ml.inference.project", np.ones((3, 3)), "project"),
        ("ml.profiling.summarize", [], "summarize"),
    ],
)
def test_wrong_results_are_reported(tmp_path, monkeypatch, target, result, expected):
    fake_model.install(monkeypatch)
    monkeypatch.setattr(target, lambda *args: result)
    assert expected in " ".join(check_package(fake_model.write_package(tmp_path)))


def test_unfinished_functions_are_reported(tmp_path, monkeypatch):
    def unfinished(*args):
        raise NotImplementedError

    fake_model.install(monkeypatch)
    monkeypatch.setattr("ml.inference.project", unfinished)
    assert "chưa triển khai" in " ".join(check_package(fake_model.write_package(tmp_path)))


def test_wrong_explanation_is_reported(tmp_path, monkeypatch):
    fake_model.install(monkeypatch)
    wrong = {"second_segment_id": 1, "second_distance": 1.0, "contributions": dict.fromkeys(FEATURES, 9.0)}
    monkeypatch.setattr("ml.inference.explain", lambda *args: wrong)
    assert check_package(fake_model.write_package(tmp_path)) != []
