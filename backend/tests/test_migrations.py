"""Migration phải khớp với models.py và đảo ngược được."""

from alembic import command
from sqlalchemy import inspect

TABLES = {"customers", "model_versions", "customer_segments", "api_operations"}


def test_upgrade_creates_all_tables(engine):
    assert set(inspect(engine).get_table_names()) == TABLES | {"alembic_version"}


def test_models_match_migrations(engine, alembic_config):
    # Báo lỗi nếu models.py đã đổi mà chưa có migration mới.
    command.check(alembic_config)


def test_downgrade_then_upgrade(engine, alembic_config):
    try:
        command.downgrade(alembic_config, "base")
        assert set(inspect(engine).get_table_names()) == {"alembic_version"}
    finally:
        command.upgrade(alembic_config, "head")
    assert TABLES <= set(inspect(engine).get_table_names())
