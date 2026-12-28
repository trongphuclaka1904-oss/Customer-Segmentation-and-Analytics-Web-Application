"""Cấu hình Alembic. Chạy từ dòng lệnh thì dùng DATABASE_URL, kiểm thử truyền địa chỉ riêng."""

from logging.config import fileConfig

from alembic import context

from backend.app.config import get_settings
from backend.app.db import build_engine
from backend.app.models import Base

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name, disable_existing_loggers=False)


def run_migrations() -> None:
    url = config.attributes.get("database_url") or get_settings().database_url
    engine = build_engine(url)
    try:
        with engine.connect() as connection:
            context.configure(connection=connection, target_metadata=Base.metadata)
            with context.begin_transaction():
                context.run_migrations()
    finally:
        engine.dispose()


if context.is_offline_mode():
    raise SystemExit("Dự án chỉ hỗ trợ migration trực tiếp trên database.")
run_migrations()
