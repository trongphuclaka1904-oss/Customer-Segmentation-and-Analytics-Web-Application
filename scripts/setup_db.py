"""Thiết lập database lần đầu: uv run python -m scripts.setup_db

Tạo .env nếu chưa có, hỏi mật khẩu PostgreSQL, tạo hai database và chạy migration.
Chạy lại nhiều lần vẫn an toàn: database đã có thì giữ nguyên dữ liệu.
"""

import sys
from getpass import getpass
from io import StringIO
from urllib.parse import quote

import psycopg
from alembic import command
from alembic.config import Config
from dotenv import dotenv_values
from psycopg import sql
from sqlalchemy import URL, make_url

from backend.app.config import ROOT_DIR

ENV_FILE = ROOT_DIR / ".env"
PLACEHOLDER = ":YOUR_PASSWORD@"


def read_env_text() -> str:
    source = ENV_FILE if ENV_FILE.exists() else ROOT_DIR / ".env.example"
    text = source.read_text(encoding="utf-8")
    if PLACEHOLDER in text:
        password = getpass("Mật khẩu PostgreSQL (không hiện khi gõ): ")
        # Mã hóa kiểu URL để mật khẩu có ký tự như @ hoặc # vẫn dùng được.
        text = text.replace(PLACEHOLDER, f":{quote(password, safe='')}@")
    return text


def create_database(url: URL) -> None:
    with psycopg.connect(
        host=url.host,
        port=url.port,
        user=url.username,
        password=url.password,
        dbname="postgres",
        connect_timeout=5,
        autocommit=True,
    ) as connection:
        query = "SELECT pg_encoding_to_char(encoding) FROM pg_database WHERE datname = %s"
        row = connection.execute(query, [url.database]).fetchone()
        if row is None:
            statement = sql.SQL("CREATE DATABASE {} ENCODING 'UTF8' TEMPLATE template0")
            connection.execute(statement.format(sql.Identifier(url.database)))
            print(f"Đã tạo database {url.database}")
        elif row[0] != "UTF8":
            sys.exit(f"Database {url.database} dùng mã {row[0]}, cần UTF8 để lưu tiếng Việt.")
        else:
            print(f"Database {url.database} đã có, giữ nguyên")


def main() -> None:
    text = read_env_text()
    values = dotenv_values(stream=StringIO(text))
    urls = [make_url(values[name]) for name in ("DATABASE_URL", "TEST_DATABASE_URL")]
    try:
        for url in urls:
            create_database(url)
    except psycopg.OperationalError:
        sys.exit(
            f"Không kết nối được PostgreSQL tại {urls[0].host}:{urls[0].port} "
            f"với tài khoản {urls[0].username}. Kiểm tra mật khẩu và dịch vụ PostgreSQL."
        )
    # Chỉ lưu sau khi mật khẩu đã dùng được.
    ENV_FILE.write_text(text, encoding="utf-8")

    config = Config(ROOT_DIR / "alembic.ini")
    config.attributes["database_url"] = urls[0]
    command.upgrade(config, "head")
    print("Xong. Chạy ứng dụng bằng: uv run python main.py")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    main()
