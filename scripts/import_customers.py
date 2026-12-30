import sys

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from backend.app.db import get_engine
from backend.app.models import Customer
from ml.dataset import COLUMNS, DIGEST, read_source


def source_customers(session):
    return session.scalars(select(Customer).where(Customer.source_hash == DIGEST)
                           .order_by(Customer.id)).all()


def import_batch(session, rows):
    existing = {c.source_row for c in source_customers(session)}
    pending = [dict(row, source_hash=DIGEST, source_row=i)
               for i, row in enumerate(rows, 1) if i not in existing]
    added = 0
    if pending:
        stmt = insert(Customer).values(pending).on_conflict_do_nothing(
            constraint='uq_customers_source').returning(Customer.id)
        added = len(session.scalars(stmt).all())
    actual = source_customers(session)
    if len(actual) != len(rows) or any(
        not 1 <= c.source_row <= len(rows) or
        any(getattr(c, key) != rows[c.source_row - 1][key] for key in COLUMNS) for c in actual
    ):
        raise ValueError('Lô trong PostgreSQL khác tệp nguồn, hủy giao dịch.')
    return added


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    rows = read_source()
    duplicates = len(rows) - len({tuple(row.values()) for row in rows})
    with Session(get_engine()) as session, session.begin():
        added = import_batch(session, rows)
    print(f'Thêm {added}, đã có {len(rows)-added}, tổng {len(rows)}. Dòng trùng nội dung: {duplicates}.')
