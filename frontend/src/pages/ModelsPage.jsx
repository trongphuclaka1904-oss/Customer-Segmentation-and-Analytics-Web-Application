import { useMemo } from "react";

import { axis, ChartCanvas } from "../components/ChartCanvas.jsx";
import { PageHeader, VersionSelect } from "../components/common.jsx";
import { Empty } from "../components/status.jsx";
import { formatDecimal, formatNumber, formatPercent, formatTime } from "../lib/format.js";
import { useVersions } from "../lib/versions.jsx";

const INK = "#3d4752";

const METRICS = [
  { key: "silhouette", label: "Silhouette", hint: "Các cụm tách nhau rõ tới đâu. Cao hơn là tốt hơn." },
  { key: "stability_ari", label: "Độ ổn định (ARI)", hint: "Lấy mẫu lại có ra cụm giống cũ không. 1 là giống hoàn toàn." },
  { key: "inertia", label: "Inertia", hint: "Luôn giảm khi K tăng, nên tìm chỗ đường bắt đầu thoải." },
];

function MetricChart({ metric, rows, chosenK }) {
  const data = useMemo(
    () => ({
      datasets: [
        {
          data: rows.map((row) => ({ x: row.k, y: row[metric.key] })),
          borderColor: INK,
          borderWidth: 2,
          pointBackgroundColor: rows.map((row) => (row.k === chosenK ? INK : "#ffffff")),
          pointBorderColor: INK,
          pointBorderWidth: 2,
          pointRadius: rows.map((row) => (row.k === chosenK ? 7 : 4)),
          pointHoverRadius: 8,
        },
      ],
    }),
    [metric, rows, chosenK],
  );
  const options = useMemo(
    () => ({
      interaction: { mode: "nearest", axis: "x", intersect: false },
      scales: {
        x: axis("K", { ticks: { stepSize: 1, precision: 0 }, grid: { display: false }, offset: true }),
        y: axis(metric.label, { title: { display: false }, beginAtZero: true, ticks: { maxTicksLimit: 5 } }),
      },
      plugins: {
        tooltip: {
          displayColors: false,
          callbacks: {
            title: ([item]) => `K = ${item.raw.x}`,
            label: ({ raw }) => `${metric.label}: ${formatDecimal(raw.y)}`,
          },
        },
      },
    }),
    [metric],
  );
  return (
    <figure>
      <figcaption>
        <strong>{metric.label}</strong>
        <span className="hint">{metric.hint}</span>
      </figcaption>
      <ChartCanvas
        type="line"
        data={data}
        options={options}
        label={`${metric.label} theo số cụm K, số liệu nằm ở bảng bên dưới`}
        height={200}
      />
    </figure>
  );
}

function Evaluation({ preprocessing, rows, chosenK }) {
  return (
    <section className="panel">
      <h3>Tiền xử lý: {preprocessing}</h3>
      {rows.length > 1 && (
        <div className="metric-charts">
          {METRICS.map((metric) => (
            <MetricChart key={metric.key} metric={metric} rows={rows} chosenK={chosenK} />
          ))}
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">K</th>
              {METRICS.map(({ key, label }) => (
                <th key={key} scope="col" className="number">
                  {label}
                </th>
              ))}
              <th scope="col">Số khách từng cụm</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.k} className={row.k === chosenK ? "chosen" : undefined}>
                <th scope="row">
                  {row.k}
                  {row.k === chosenK && " (K của phiên bản)"}
                </th>
                {METRICS.map(({ key }) => (
                  <td key={key} className="number">
                    {formatDecimal(row[key])}
                  </td>
                ))}
                <td>{row.sizes.map(formatNumber).join(" / ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function groupEvaluation(rows) {
  const groups = new Map();
  for (const row of [...rows].sort((a, b) => a.k - b.k)) {
    groups.set(row.preprocessing, [...(groups.get(row.preprocessing) ?? []), row]);
  }
  return [...groups];
}

export default function ModelsPage() {
  const { versions, current } = useVersions();
  const groups = useMemo(() => groupEvaluation(current?.evaluation ?? []), [current]);
  return (
    <>
      <PageHeader title="Mô hình">
        <VersionSelect />
      </PageHeader>
      {versions.length === 0 ? (
        <Empty>
          Chưa có phiên bản mô hình nào. Cần huấn luyện và kích hoạt một phiên bản trước.
        </Empty>
      ) : (
        <>
          {current && (
            <>
              <h2>Vì sao chọn K = {current.k}</h2>
              <p>
                Không chỉ số nào tự quyết định được K. Cần xem cùng lúc: cụm tách rõ, kết quả ổn định
                khi lấy mẫu lại, không có cụm quá nhỏ, và từng cụm giải thích được.
              </p>
              {groups.map(([preprocessing, rows]) => (
                <Evaluation
                  key={preprocessing}
                  preprocessing={preprocessing}
                  rows={rows}
                  chosenK={current.k}
                />
              ))}
              {groups.length > 1 && (
                <p className="hint">
                  Không so Silhouette và Inertia giữa hai cách tiền xử lý, vì khoảng cách được đo
                  trên hai thang khác nhau.
                </p>
              )}
            </>
          )}
          <section className="panel">
            <h2>Các phiên bản</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th scope="col">Phiên bản</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col" className="number">
                      K
                    </th>
                    <th scope="col" className="number">
                      Khách huấn luyện
                    </th>
                    <th scope="col" className="number">
                      Seed
                    </th>
                    <th scope="col" className="number">
                      Phương sai PCA
                    </th>
                    <th scope="col">Ngày tạo</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((item) => (
                    <tr key={item.version}>
                      <th scope="row">{item.version}</th>
                      <td>{item.is_active ? "✓ Đang dùng" : "Bản cũ"}</td>
                      <td className="number">{item.k}</td>
                      <td className="number">{formatNumber(item.n_samples)}</td>
                      <td className="number">{item.seed}</td>
                      <td className="number">
                        {formatPercent(item.explained_variance_ratio.reduce((a, b) => a + b, 0))}
                      </td>
                      <td>{formatTime(item.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
