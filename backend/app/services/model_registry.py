"""Chọn phiên bản mô hình và đọc gói tương ứng."""

import hashlib
import io
import logging
from functools import lru_cache
from importlib.metadata import version as installed_version
from pathlib import Path

import joblib
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.errors import ApiError
from backend.app.models import ModelVersion
from ml.contract import LIBRARIES

logger = logging.getLogger(__name__)


def find_version(session: Session, name: str | None) -> ModelVersion | None:
    """Phiên bản được yêu cầu, hoặc bản hoạt động nếu bỏ trống. None khi chưa có bản hoạt động."""
    if name is None:
        return session.scalar(select(ModelVersion).where(ModelVersion.is_active))
    version = session.get(ModelVersion, name)
    if version is None:
        message = f"Không có phiên bản mô hình {name}."
        raise ApiError(404, "version_not_found", message, model_version="Không tồn tại.")
    return version


def require_version(session: Session, name: str | None) -> ModelVersion:
    version = find_version(session, name)
    if version is None:
        raise ApiError(503, "no_active_model", "Chưa có phiên bản mô hình hoạt động.")
    return version


def list_versions(session: Session) -> list[ModelVersion]:
    order = (ModelVersion.created_at.desc(), ModelVersion.version.desc())
    return list(session.scalars(select(ModelVersion).order_by(*order)))


def segment_labels(version: ModelVersion) -> dict[int, dict]:
    """Tên và mô tả cụm theo mã. Mã cụm chỉ có nghĩa trong phiên bản này."""
    return {label["segment_id"]: label for label in version.model_metadata.get("segments", [])}


def segment_name(version: ModelVersion, segment_id: int) -> str | None:
    return segment_labels(version).get(segment_id, {}).get("name")


def load_package(version: ModelVersion) -> dict:
    """Đọc gói mô hình. Mã băm được đối chiếu với giá trị đã lưu trong database lúc đăng ký."""
    path = get_settings().model_path / version.artifact_key / "model.joblib"
    try:
        for name in LIBRARIES:
            if version.model_metadata["library_versions"][name] != installed_version(name):
                raise ValueError(f"phiên bản {name} khác lúc huấn luyện")
        return _read_package(path, version.model_metadata["artifact_sha256"])
    except Exception as error:
        logger.exception("Không đọc được gói mô hình %s", version.version)
        message = f"Không đọc được gói của phiên bản {version.version}."
        raise ApiError(503, "model_unavailable", message) from error


@lru_cache(maxsize=4)
def _read_package(path: Path, expected_sha256: str) -> dict:
    content = path.read_bytes()
    # joblib có thể chạy mã tùy ý khi mở tệp, nên phải kiểm tra mã băm trước. Mở đúng phần
    # byte vừa kiểm tra để tệp không thể bị thay giữa hai lần đọc.
    if hashlib.sha256(content).hexdigest() != expected_sha256:
        raise ValueError("mã băm của model.joblib không khớp")
    return joblib.load(io.BytesIO(content))
