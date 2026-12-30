import csv
import hashlib
import io
from pathlib import Path

from ml.feature_schema import FEATURES, MAX_SPEND

SOURCE = Path(__file__).resolve().parents[1] / 'data' / 'wholesale.csv'
DIGEST = 'c3d018c643565b85cee733c4a2ac76dd76e080e857cb23f0ccfcc2e15a6c17ef'
COLUMNS = ('channel', 'region', *FEATURES)


def parse(content: bytes) -> list[dict]:
    reader = csv.reader(io.StringIO(content.decode('utf-8-sig')), strict=True)
    header = tuple(name.lower() for name in next(reader, []))
    if header != COLUMNS:
        raise ValueError(f'Sai tiêu đề hoặc thứ tự cột: {header}')
    rows = []
    for line, values in enumerate(reader, 2):
        if len(values) != len(COLUMNS):
            raise ValueError(f'Dòng {line} cần đủ 8 cột')
        row = {}
        for name, raw in zip(COLUMNS, values, strict=True):
            lo, hi = {'channel': (1, 2), 'region': (1, 3)}.get(name, (0, MAX_SPEND))
            if not raw.isascii() or not raw.isdecimal() or not lo <= int(raw) <= hi:
                raise ValueError(f'Dòng {line}, {name}={raw!r}, cần số nguyên từ {lo} đến {hi}')
            row[name] = int(raw)
        rows.append(row)
    return rows


def read_source(path=SOURCE):
    content = path.read_bytes()
    rows = parse(content)
    if len(rows) != 440 or hashlib.sha256(content).hexdigest() != DIGEST:
        raise ValueError('Cần CSV gốc UCI 292, đủ 440 dòng và đúng SHA-256.')
    return rows
