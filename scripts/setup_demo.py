"""Tạo database demo với dữ liệu giả: uv run python -m scripts.setup_demo

Dùng cùng máy chủ với DATABASE_URL nhưng là một database riêng, tên có đuôi _demo.
Mỗi lần chạy sẽ xóa và tạo lại dữ liệu demo. Database chính không bị đụng tới.
"""

import json
import shutil
import sys
from datetime import UTC, datetime, timedelta
from pathlib import Path

import numpy as np
import psycopg
from alembic import command
from alembic.config import Config
from sqlalchemy import URL, delete, make_url
from sqlalchemy.orm import Session

from backend.app.config import ROOT_DIR, get_settings
from backend.app.db import build_engine
from backend.app.models import ApiOperation, Customer, CustomerSegment, ModelVersion
from backend.tests import fake_model
from ml.feature_schema import FEATURES
from scripts.setup_db import create_database

# Nằm trong ml/artifacts/ nên đã được .gitignore bỏ qua.
DEMO_MODEL_DIR = ROOT_DIR / "ml" / "artifacts" / "_demo"

# Mức chi điển hình của ba kiểu khách giả, theo thứ tự FEATURES.
PATTERNS = [
    ([12000, 9000, 14000, 2500, 6000, 2000], 45),
    ([2000, 6000, 10000, 700, 4500, 600], 35),
    ([9000, 1600, 2100, 2200, 300, 700], 70),
]


def demo_url() -> URL:
    url = make_url(get_settings().database_url)
    return url.set(database=f"{url.database}_demo")


def demo_environment() -> dict[str, str]:
    """Biến môi trường để API trỏ sang dữ liệu demo."""
    return {
        "DATABASE_URL": demo_url().render_as_string(hide_password=False),
        "MODEL_DIR": str(DEMO_MODEL_DIR),
    }


def make_customers() -> list[Customer]:
    rng = np.random.default_rng(42)
    spends = np.vstack(
        [np.array(typical) * rng.lognormal(0, 0.6, (count, 6)) for typical, count in PATTERNS]
    )
    rng.shuffle(spends)
    return [
        Customer(
            **dict(zip(FEATURES, spend.astype(int).tolist(), strict=True)),
            # Khoảng 10% khách thiếu kênh và vùng, giống khách nhập từ form.
            channel=None if rng.random() < 0.1 else int(rng.integers(1, 3)),
            region=None if rng.random() < 0.1 else int(rng.integers(1, 4)),
        )
        for spend in spends
    ]


def register(session: Session, folder: Path, created_at: datetime, is_active: bool) -> None:
    metadata = json.loads((folder / "metadata.json").read_text(encoding="utf-8"))
    session.add(
        ModelVersion(
            version=metadata["version"],
            k=metadata["k"],
            artifact_key=folder.name,
            model_metadata=metadata,
            created_at=created_at,
            is_active=is_active,
        )
    )
    session.flush()


def assign_all(session: Session, customers: list[Customer], version: str, at: datetime) -> None:
    X = np.array([[getattr(row, name) for name in FEATURES] for row in customers], dtype="float64")
    segment_ids, _ = fake_model.assign(None, X)
    session.add_all(
        CustomerSegment(customer_id=row.id, model_version=version, segment_id=label, assigned_at=at)
        for row, label in zip(customers, segment_ids.tolist(), strict=True)
    )


def seed(url: URL) -> int:
    shutil.rmtree(DEMO_MODEL_DIR, ignore_errors=True)
    DEMO_MODEL_DIR.mkdir(parents=True)
    now = datetime.now(UTC).replace(microsecond=0)
    engine = build_engine(url)
    with Session(engine) as session, session.begin():
        for table in (CustomerSegment, ApiOperation, ModelVersion, Customer):
            session.execute(delete(table))
        customers = make_customers()
        session.add_all(customers)
        session.flush()
        assigned = customers[:-5]  # Chừa vài khách "chưa gán".
        for version, days, is_active in (("demo-v1", 30, False), ("demo-v2", 2, True)):
            at = now - timedelta(days=days)
            folder = fake_model.write_package(DEMO_MODEL_DIR, version)
            register(session, folder, at, is_active)
            assign_all(session, assigned, version, at)
        # Vài khách được gán lại để lịch sử có nhiều lượt cho cùng một khách.
        assign_all(session, customers[:3], "demo-v2", now - timedelta(hours=1))
    engine.dispose()
    return len(customers)


def main() -> None:
    url = demo_url()
    try:
        create_database(url)
    except psycopg.OperationalError:
        sys.exit("Không kết nối được PostgreSQL. Hãy chạy scripts.setup_db trước.")
    config = Config(ROOT_DIR / "alembic.ini")
    config.attributes["database_url"] = url
    command.upgrade(config, "head")
    print(f"Đã tạo {seed(url)} khách giả. Xem thử bằng: uv run python main.py --demo")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    main()
