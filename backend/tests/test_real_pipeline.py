import numpy as np

from backend.app.config import get_settings
from backend.app.services.activation import activate
from backend.app.services.assignments import spend_matrix
from ml.dataset import read_source
from ml.train import train
from scripts.import_customers import import_batch, source_customers
from scripts.train_model import export


def test_full_batch(session, client, tmp_path, monkeypatch):
    monkeypatch.setattr(get_settings(), 'model_dir', tmp_path)
    rows = read_source()
    assert import_batch(session, rows) == 440
    assert import_batch(session, rows) == 0
    customers = source_customers(session)
    X = spend_matrix(customers)
    package, evaluation = train(X)
    assert len(evaluation) == 14
    labels = package['kmeans'].labels_
    expected = {c.id: int(i) for c, i in zip(customers, labels, strict=True)}
    folder = tmp_path / 'test-real'
    export(folder, X, package, evaluation)
    assert activate(session, folder).new_assignments == 440
    assert activate(session, folder).new_assignments == 0
    assert client.get('/ready').status_code == 200
    detail = client.get(f'/customers/{customers[0].id}').json()
    explanation = detail['explanation']
    assert explanation['second_segment_id'] != int(labels[0])
    assert np.isclose(sum(explanation['contributions'].values()),
                      explanation['second_distance']**2 - detail['distance_to_center']**2)
    points = client.get('/segments/visualization').json()['points']
    assert len(points) == 440
    assert {p['customer_id']: p['segment_id'] for p in points} == expected
    summary = client.get('/segments/summary').json()
    assert [s['count'] for s in summary['segments']] == np.bincount(labels).tolist()
    assert len(client.get('/customers/export').content.splitlines()) == 441
    payload = dict(rows[0], assign_segment=True)
    result = client.post('/customers', json=payload, headers={'Idempotency-Key': 'real-customer-1'})
    assert result.status_code == 201
    assert result.json()['assignment']['segment_id'] == int(labels[0])
    assert client.get('/cluster-history').json()['total'] == 441
