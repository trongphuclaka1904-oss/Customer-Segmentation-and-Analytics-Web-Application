import numpy as np
import pytest

from ml.dataset import SOURCE, parse, read_source
from ml.inference import matrix
from ml.profiling import summarize


@pytest.mark.parametrize('index,value', [(0, '0'), (1, '4'), (2, ''), (4, '-1'), (7, '1.2'),
                                        (6, '2147483648')])
def test_reject_invalid(index, value):
    header, line = SOURCE.read_text().splitlines()[:2]
    fields = line.split(',')
    fields[index] = value
    with pytest.raises(ValueError, match='2,'):
        parse((header + '\n' + ','.join(fields)).encode())


def test_source_and_order():
    assert len(read_source()) == 440
    with pytest.raises(ValueError):
        parse(SOURCE.read_bytes().replace(b'Fresh,Milk', b'Milk,Fresh'))


def test_zero_and_empty():
    rows = summarize(np.zeros((2, 6)), [1, 1], 2)
    assert rows[0]['median_spend'] is None
    assert rows[1]['spend_share'] == 0
    assert rows[1]['share'] == 1
    with pytest.raises(ValueError):
        matrix([[np.nan] * 6])
