"""Đưa một gói mô hình vào sử dụng: uv run python -m scripts.activate_model wholesale-v1

Gói phải nằm trong MODEL_DIR. Mọi khách được gán lại bằng phiên bản mới. Muốn quay về phiên bản
cũ thì chạy lại lệnh với tên phiên bản đó.
"""

import sys

from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from backend.app.config import get_settings
from backend.app.db import get_engine
from backend.app.services.activation import ActivationError, activate
from backend.app.services.model_registry import find_version, segment_name


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Cách dùng: uv run python -m scripts.activate_model <phiên bản>")
    try:
        with Session(get_engine()) as session:
            result = activate(session, get_settings().model_path / sys.argv[1])
            print(f"Đã kích hoạt {result.version}.")
            print(f"{result.customer_count} khách, thêm {result.new_assignments} lượt gán.")
            version = find_version(session, result.version)
            for number, count in enumerate(result.segment_counts):
                print(f"  Cụm {number} ({segment_name(version, number)}): {count} khách")
    except ActivationError as error:
        sys.exit("Không kích hoạt được, phiên bản cũ giữ nguyên:\n- " + "\n- ".join(error.problems))
    except OperationalError:
        sys.exit("Không kết nối được database. Hãy chạy scripts.setup_db trước.")
    if result.customer_count == 0:
        print("Database chưa có khách. Sau khi nhập dữ liệu, hãy chạy lại lệnh này.")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    main()
