import { useMemo } from "react";

import { axis, ChartCanvas } from "../components/ChartCanvas.jsx";
import { PageHeader, VersionSelect } from "../components/common.jsx";
import { Empty } from "../components/status.jsx";
import { formatDecimal, formatNumber, formatPercent, formatTime } from "../lib/format.js";
import { useVersions } from "../lib/versions.jsx";

const INK = "#0b5cad";

const CRITERIA = [
  "Các cụm tách nhau rõ",
  "Làm lại vẫn ra kết quả giống",
  "Không có cụm quá nhỏ",
  "Từng cụm giải thích được bằng lời",
];

const METRICS = [
  { key: "silhouette", label: "Silhouette", hint: "Các cụm tách nhau rõ không? Càng cao càng tốt." },
  { key: "stability_ari", label: "Độ ổn định (ARI)", hint: "Làm lại có ra cụm cũ không? 1 là giống hệt." },
  { key: "inertia", label: "Inertia", hint: "Khách ở gần tâm cụm không? Tìm chỗ đường bắt đầu thoải." },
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
        height={220}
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
      <details open={rows.length === 1}>
        <summary>Xem bảng số liệu</summary>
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
      </details>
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

function ModelChoice({ current }) {
  const { preprocessing, evaluation, k, version } = current;
  if (!preprocessing) return <p>K là số cụm mà mô hình dùng để phân nhóm khách hàng.</p>;
  const rows = evaluation.filter((row) => row.preprocessing === preprocessing);
  const ari = (size) => rows.find((row) => row.k === size)?.stability_ari;
  const explainWholesale = version === "wholesale-v1" && k === 3 && ari(2) > ari(3) && ari(3) > ari(4);
  return (
    <>
      <p>
        Phiên bản này dùng <strong>{preprocessing}</strong> và chia khách thành {k} cụm.
        Chấm đậm trên biểu đồ đánh dấu phương án đã chọn.
      </p>
      {explainWholesale && (
        <p>
          Chia thành ba cụm giúp nhìn rõ nhóm chi lớn trên nhiều ngành hàng và nhóm tập trung vào
          tạp hóa, sữa và tẩy rửa. Khi lấy mẫu lại, hai cụm ổn định hơn (ARI {formatDecimal(ari(2))})
          nhưng cho ít chi tiết hơn. Độ ổn định giảm từ {formatDecimal(ari(3))} ở ba cụm
          xuống {formatDecimal(ari(4))} ở bốn cụm.
        </p>
      )}
    </>
  );
}

export default function ModelsPage() {
  const { versions, current } = useVersions();
  const groups = useMemo(() => groupEvaluation(current?.evaluation ?? []), [current]);
  return (
    <>
      <PageHeader title="Mô hình" question="Mô hình chia khách thành mấy cụm, và vì sao?">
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
              <h2>Vì sao chọn K = {current.k}?</h2>
              <ModelChoice current={current} />
              <ul className="criteria" aria-label="Tiêu chí chọn số cụm">
                {CRITERIA.map((text) => (
                  <li key={text}>{text}</li>
                ))}
              </ul>
              {groups.map(([preprocessing, rows]) => (
                <Evaluation
                  key={preprocessing}
                  preprocessing={preprocessing}
                  rows={rows}
                  chosenK={current.preprocessing === preprocessing ? current.k : undefined}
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
                      <td>
                        {item.is_active ? <span className="badge">✓ Đang dùng</span> : "Bản cũ"}
                      </td>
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
