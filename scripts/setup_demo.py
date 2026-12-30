"""Tạo database demo với dữ liệu giả: uv run python -m scripts.setup_demo

Dùng cùng máy chủ với DATABASE_URL nhưng là một database riêng, tên có đuôi _demo.
Mỗi lần chạy sẽ xóa và tạo lại dữ liệu demo. Database chính không bị đụng tới.
"""

import shutil
import sys
from datetime import UTC, datetime, timedelta

import numpy as np
import psycopg
from alembic import command
from alembic.config import Config
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score
from sklearn.preprocessing import StandardScaler
from sqlalchemy import URL, make_url, text, update
from sqlalchemy.orm import Session

from backend.app.config import ROOT_DIR, get_settings
from backend.app.db import build_engine
from backend.app.models import Customer, CustomerSegment, ModelVersion
from backend.app.services.activation import activate
from backend.app.services.assignments import assign_customer, spend_matrix
from backend.demo import fake_model  # Nhập backend.demo cũng thay các hàm ML bằng bản demo.
from ml import galaxy, inference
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

DEMO_K = 3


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
        # 0.9 cho độ phân tán và Silhouette gần với dữ liệu UCI, nên các cụm cũng nằm sát nhau.
        [np.array(typical) * rng.lognormal(0, 0.9, (count, 6)) for typical, count in PATTERNS]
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


def train_demo_model(X: np.ndarray) -> dict:
    """Gói cùng định dạng với gói thật, để Galaxy chạy đúng như khi có mô hình thật."""
    package = {"preprocess": fake_model.make_preprocess(X)}
    package["pca"] = PCA(2, random_state=galaxy.SEED).fit(package["preprocess"].transform(X))
    package["kmeans"] = galaxy.fit_segments(package, X, DEMO_K)
    return package


def evaluate_demo(X: np.ndarray) -> list[dict]:
    """Bảng K cho màn hình Mô hình, tính trên khách giả. Riêng độ ổn định là số minh họa."""
    steps = {
        "Chỉ StandardScaler (demo)": StandardScaler().fit(X),
        "log1p + StandardScaler (demo)": fake_model.make_preprocess(X),
    }
    rows = []
    for name, preprocess in steps.items():
        package = {"preprocess": preprocess}
        for k in range(2, 9):
            model = galaxy.fit_segments(package, X, k)
            rows.append(
                {
                    "preprocessing": name,
                    "k": k,
                    "silhouette": float(silhouette_score(preprocess.transform(X), model.labels_)),
                    "inertia": float(model.inertia_),
                    "sizes": np.bincount(model.labels_).tolist(),
                    "stability_ari": round(0.9 - 0.08 * abs(k - DEMO_K), 3),
                }
            )
    return rows


def activate_demo_version(session: Session, version: str, X: np.ndarray, days_ago: int) -> None:
    """Kích hoạt như thật, rồi lùi thời gian để lịch sử có nhiều mốc khác nhau."""
    package = train_demo_model(X)
    folder = fake_model.write_package(
        DEMO_MODEL_DIR,
        version,
        package,
        n_samples=len(X),
        explained_variance_ratio=package["pca"].explained_variance_ratio_.tolist(),
        distance_threshold=float(np.percentile(inference.assign(package, X)[1], 99)),
        evaluation=evaluate_demo(X),
    )
    activate(session, folder)
    moment = datetime.now(UTC).replace(microsecond=0) - timedelta(days=days_ago)
    segments = update(CustomerSegment).where(CustomerSegment.model_version == version)
    session.execute(segments.values(assigned_at=moment))
    versions = update(ModelVersion).where(ModelVersion.version == version)
    session.execute(versions.values(created_at=moment))
    session.commit()


def seed(url: URL) -> int:
    shutil.rmtree(DEMO_MODEL_DIR, ignore_errors=True)
    DEMO_MODEL_DIR.mkdir(parents=True)
    get_settings().model_dir = DEMO_MODEL_DIR
    engine = build_engine(url)
    with Session(engine) as session:
        session.execute(
            text(
                "TRUNCATE customers, model_versions, customer_segments, api_operations"
                " RESTART IDENTITY CASCADE"
            )
        )
        customers = make_customers()
        session.add_all(customers[:-5])
        session.commit()
        X = spend_matrix(customers[:-5])
        activate_demo_version(session, "demo-v1", X, days_ago=30)
        activate_demo_version(session, "demo-v2", X, days_ago=2)
        session.add_all(customers[-5:])  # Thêm sau khi kích hoạt nên các khách này "chưa gán".
        session.commit()
        for number in (1, 2, 3):  # Gán lại để có khách nhiều lượt trong cùng phiên bản.
            assign_customer(session, f"demo-{number}", number)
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
