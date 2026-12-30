import argparse
import json
import re
import sys
from importlib.metadata import version
from pathlib import Path
from tempfile import TemporaryDirectory

import joblib
import numpy as np
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.db import get_engine
from ml.contract import LIBRARIES, check_package, sha256
from ml.dataset import DIGEST
from ml.feature_schema import FEATURES
from ml.inference import assign
from ml.profiling import summarize
from ml.train import CHOSEN, REPEATS, SEED, train
from scripts.import_customers import source_customers

SEGMENTS = [
    ('Chi lớn, đa ngành hàng', 'Tổng chi trung vị cao nhất, nổi bật ở đồ tươi và thực phẩm chế biến.'),
    ('Tạp hóa, sữa và tẩy rửa', 'Chi nhiều cho hàng tạp hóa, sữa và chất tẩy rửa, ít cho đồ đông lạnh.'),
    ('Đồ tươi và đông lạnh', 'Đồ tươi chiếm phần lớn, mức chi cho tẩy rửa và giấy thấp.'),
]


def export(folder, X, package, evaluation):
    folder.mkdir()
    path = folder / 'model.joblib'
    joblib.dump(package, path)
    ids, distances = assign(joblib.load(path), X)
    np.testing.assert_array_equal(ids, package['kmeans'].labels_)
    metadata = dict(version=folder.name, k=3, seed=SEED, n_samples=len(X), features=list(FEATURES),
                    preprocessing=CHOSEN, n_init=20, bootstrap_repeats=REPEATS, bootstrap_n_init=10,
                    source_hash=DIGEST, artifact_sha256=sha256(path),
                    library_versions={lib: version(lib) for lib in LIBRARIES},
                    explained_variance_ratio=package['pca'].explained_variance_ratio_.tolist(),
                    distance_threshold=float(np.quantile(distances, .99)), evaluation=evaluation,
                    segments=[dict(segment_id=i, name=n, description=d) for i, (n, d) in enumerate(SEGMENTS)])
    (folder / 'metadata.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding='utf-8')
    problems = check_package(folder)
    if problems:
        raise ValueError(problems)
    return summarize(X, ids, 3)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('version', nargs='?', default='wholesale-v1')
    name = parser.parse_args().version
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]{0,99}', name):
        parser.error('Tên phiên bản không hợp lệ.')
    root = get_settings().model_path
    root.mkdir(parents=True, exist_ok=True)
    if (root / name).exists():
        parser.error('Gói đã tồn tại. Dùng tên mới hoặc kích hoạt lại gói đã có.')
    with Session(get_engine()) as session:
        customers = source_customers(session)
        if {c.source_row for c in customers} != set(range(1, 441)):
            sys.exit('Thiếu lô 440 khách UCI. Chạy uv run python -m scripts.import_customers')
        X = np.array([[getattr(c, f) for f in FEATURES] for c in customers], dtype=np.float64)
    package, evaluation = train(X)
    with TemporaryDirectory(dir=root) as temp:
        folder = Path(temp) / name
        summary = export(folder, X, package, evaluation)
        folder.rename(root / name)
    for row in evaluation:
        print(row)
    for row in summary:
        print(row)
    print(f'{name}: {len(X)} nhãn khớp sau khi tải lại.')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    main()
