"""Chạy backend và frontend ở máy cá nhân: uv run python main.py

Không tự chạy migration, nhập dữ liệu hay huấn luyện. Xem README.md.
"""

import shutil
import subprocess
import sys
import time

from pydantic import ValidationError

from backend.app.config import ROOT_DIR, get_settings

FRONTEND_DIR = ROOT_DIR / "frontend"
VITE = FRONTEND_DIR / "node_modules" / "vite" / "bin" / "vite.js"


def build_commands() -> list[tuple[str, list[str], str]]:
    try:
        settings = get_settings()
    except ValidationError as error:
        names = ", ".join(str(item["loc"][0]).upper() for item in error.errors())
        sys.exit(f"Cấu hình thiếu hoặc sai: {names}. Hãy sao chép .env.example thành .env rồi điền.")
    node = shutil.which("node")
    if node is None:
        sys.exit("Chưa cài Node.js.")
    if not VITE.exists():
        sys.exit("Chưa cài thư viện giao diện. Hãy chạy: npm install --prefix frontend")

    backend = [sys.executable, "-m", "uvicorn", "backend.app.main:app"]
    backend += ["--host", settings.api_host, "--port", str(settings.api_port)]
    # Gọi thẳng node thay vì npm để khi dừng không còn tiến trình con bị bỏ lại trên Windows.
    return [
        ("backend", backend, str(ROOT_DIR)),
        ("frontend", [node, str(VITE)], str(FRONTEND_DIR)),
    ]


def main() -> int:
    processes: list[tuple[str, subprocess.Popen]] = []
    try:
        for name, command, folder in build_commands():
            processes.append((name, subprocess.Popen(command, cwd=folder)))
        while True:
            for name, process in processes:
                if process.poll() is not None:
                    print(f"{name} đã dừng (mã {process.returncode}), đang tắt phần còn lại.")
                    return process.returncode or 1
            time.sleep(0.5)
    except KeyboardInterrupt:
        return 0
    finally:
        for _, process in processes:
            if process.poll() is None:
                process.terminate()
        for _, process in processes:
            process.wait()


if __name__ == "__main__":
    # Terminal Windows có thể không dùng UTF-8, tránh lỗi khi in tiếng Việt.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    sys.exit(main())
