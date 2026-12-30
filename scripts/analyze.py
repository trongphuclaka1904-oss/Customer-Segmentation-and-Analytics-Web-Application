import argparse
import sys

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from backend.app.config import ROOT_DIR
from backend.app.db import get_engine
from backend.app.services.assignments import spend_matrix
from backend.app.services.model_registry import load_package, require_version
from ml.dataset import DIGEST
from ml.feature_schema import FEATURES
from ml.inference import assign
from ml.profiling import summarize
from scripts.import_customers import source_customers


def report(name):
    with Session(get_engine()) as session:
        version = require_version(session, name)
        meta = version.model_metadata
        customers = source_customers(session)
        X = spend_matrix(customers)
        if meta['source_hash'] != DIGEST or len(X) != 440:
            raise ValueError('Cần phiên bản và lô UCI gốc.')
        package = load_package(version)
        ids, dist = assign(package, X)
        np.testing.assert_array_equal(ids, package['kmeans'].labels_)
    df = pd.DataFrame(X, columns=FEATURES)
    out = ROOT_DIR / 'docs' / 'analysis' / name
    out.mkdir(parents=True, exist_ok=True)
    lines = [f'# Phân tích lô UCI · {name}', '',
             f'{len(df)} khách, {df.isna().sum().sum()} ô chi tiêu trống, '
             f'{df.duplicated().sum()} dòng trùng cả sáu khoản chi. Giữ các giá trị lớn hợp lệ.',
             '', '## Phân bố chi tiêu theo đơn vị tiền tệ của nguồn', '',
             '| Nhóm hàng | Min | Q1 | Trung vị | Q3 | Max | Ngoài 1,5 IQR |',
             '|---|---:|---:|---:|---:|---:|---:|']
    for key in FEATURES:
        col = df[key]
        a, b = col.quantile([.25, .75])
        margin = 1.5 * (b - a)
        count = (~col.between(a - margin, b + margin)).sum()
        lines.append(f'| {key} | {col.min():g} | {a:g} | {col.median():g} | {b:g} | {col.max():g} | {count} |')
    corr = df.corr()
    corr.to_csv(out / 'pearson.csv', float_format='%.5f')
    fig, ax = plt.subplots(figsize=(10, 5), layout='constrained')
    ax.boxplot(X, tick_labels=FEATURES, orientation='horizontal', flierprops=dict(markersize=3))
    ax.set_xlabel('Chi tiêu năm theo đơn vị tiền tệ của nguồn')
    ax.set_title(f'Khoảng chi tiêu của 440 khách · {name}', loc='left')
    fig.savefig(out / 'boxplot.png', dpi=140)
    plt.close(fig)
    lines += ['', '![Phân bố gốc](boxplot.png)', '',
              f'Tương quan Pearson giữa grocery và detergents_paper là {corr.loc["grocery", "detergents_paper"]:.3f}. '
              'Hai khoản này thường tăng cùng nhau trong mẫu. [Ma trận tương quan](pearson.csv).',
              '', '## So sánh K', '',
              'Seed 42, k-means++, 20 lần khởi tạo. Mỗi phương án lấy mẫu có hoàn lại 100 lần, '
              'mỗi lần 440 dòng và 10 lần khởi tạo, seed từ 43 đến 142. Fit lại tiền xử lý trên từng mẫu. '
              'ARI so sánh nhãn dự đoán trên 440 dòng với nhãn gốc của phương án đó. P10 là phân vị 10% của ARI.',
              '', '| Tiền xử lý | K | Silhouette | Inertia | ARI | P10 | Số khách theo mã cụm |',
              '|---|---:|---:|---:|---:|---:|---|']
    for r in meta['evaluation']:
        lines.append('| {preprocessing} | {k} | {silhouette:.3f} | {inertia:.1f} | {stability_ari:.3f} | '
                     '{ari_p10:.3f} | {sizes} |'.format(**r))
    lines += ['', 'Khi chỉ chuẩn hóa, K = 3 tạo một cụm hai khách. Sau log1p, K = 2 ổn định hơn, '
              'nhưng K = 3 phân biệt được nhóm chi lớn trên nhiều mặt hàng với nhóm thiên về tạp hóa. '
              'K = 4 giảm cả Silhouette và ARI so với K = 3. Chỉ đối chiếu khoảng cách trong cùng cách biến đổi.',
              '', '## Hồ sơ trên thang gốc', '',
              '| Cụm | Số khách | Tỷ trọng chi | Trung vị tổng chi | ' + ' | '.join(FEATURES) + ' |',
              '|---|' + '---:|' * 9]
    for r, segment in zip(summarize(X, ids, meta['k']), meta['segments'], strict=True):
        i = r['segment_id']
        median = np.median(X[ids == i].sum(axis=1))
        values = ' | '.join(f'{v:g}' for v in r['median_spend'].values())
        lines.append(f'| {i} · {segment["name"]} | {r["count"]} | {r["spend_share"]:.1%} | {median:g} | {values} |')
    threshold = meta['distance_threshold']
    lines += ['', f'{int((dist > threshold).sum())} khách vượt ngưỡng khoảng cách P99 ({threshold:.4f}). '
              'Đây là tín hiệu rà soát hồ sơ, không phải bằng chứng khách nhập sai.',
              '', 'Đánh giá nội bộ trên một nguồn dữ liệu. Không có nhãn đúng để tính Accuracy hay dữ liệu theo thời gian để suy ra xu hướng.', '']
    (out / 'README.md').write_text(chr(10).join(lines), encoding='utf8')
    print(out)


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    parser = argparse.ArgumentParser()
    parser.add_argument('version', nargs='?', default='wholesale-v1')
    report(parser.parse_args().version)
