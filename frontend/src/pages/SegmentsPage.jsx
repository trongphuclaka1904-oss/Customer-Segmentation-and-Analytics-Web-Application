import { useMemo } from "react";
import { Link, useNavigate } from "react-router";

import { getSummary, getVisualization } from "../api/client.js";
import { axis, ChartCanvas } from "../components/ChartCanvas.jsx";
import { Help, PageHeader, SegmentTag, VersionSelect } from "../components/common.jsx";
import { Heatmap } from "../components/Heatmap.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { FEATURES, segmentColor, segmentLabel, segmentShape } from "../lib/domain.js";
import { formatDecimal, formatNumber, formatPercent } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

function Scatter({ segments, visualization }) {
  const navigate = useNavigate();
  const [first, second] = visualization.explained_variance_ratio;

  const data = useMemo(
    () => ({
      datasets: segments.map((item) => ({
        label: segmentLabel(item.segment_id, item.name),
        data: visualization.points
          .filter((point) => point.segment_id === item.segment_id)
          .map((point) => ({ x: point.pc1, y: point.pc2, customerId: point.customer_id })),
        backgroundColor: segmentColor(item.segment_id),
        pointStyle: segmentShape(item.segment_id),
        borderColor: "#ffffff",
        borderWidth: 1,
        radius: 5,
        hoverRadius: 8,
      })),
    }),
    [segments, visualization],
  );

  const options = useMemo(
    () => ({
      // Bắt điểm gần con trỏ nhất, không cần trỏ trúng chấm nhỏ.
      interaction: { mode: "nearest", intersect: false },
      scales: {
        x: axis(`PC1 (giữ ${formatPercent(first)} phương sai)`),
        y: axis(`PC2 (giữ ${formatPercent(second)} phương sai)`),
      },
      plugins: {
        tooltip: {
          callbacks: {
            title: ([item]) => `Khách ${item.raw.customerId}`,
            label: ({ dataset, raw }) => [
              dataset.label,
              `PC1 ${formatDecimal(raw.x)} · PC2 ${formatDecimal(raw.y)}`,
            ],
          },
        },
      },
      onClick: (event, [hit], chart) => {
        if (!hit) return;
        const point = chart.data.datasets[hit.datasetIndex].data[hit.index];
        navigate(`/customers/${point.customerId}`);
      },
    }),
    [first, second, navigate],
  );

  return (
    <section className="panel">
      <h2>Bản đồ khách hàng</h2>
      <p className="hint">
        Mỗi điểm là một khách, hai điểm gần nhau thường có cách chi tiêu giống nhau. Bấm vào điểm để
        xem khách đó.
      </p>
      <ul className="legend">
        {segments.map((item) => (
          <li key={item.segment_id}>
            <SegmentTag id={item.segment_id} name={item.name} />
          </li>
        ))}
      </ul>
      <ChartCanvas
        type="scatter"
        data={data}
        options={options}
        label={`Biểu đồ phân tán ${visualization.points.length} khách theo hai thành phần PCA`}
      />
      <Help>
        <p>
          Mỗi khách có sáu khoản chi, không vẽ trực tiếp lên mặt phẳng được. PCA gộp sáu số đó thành
          hai trục và giữ lại {formatPercent(first + second)} phương sai.
        </p>
        <p>
          PCA chỉ dùng để vẽ. Việc chia cụm dùng đủ sáu khoản chi, nên hai cụm chồng nhau ở đây vẫn
          có thể tách nhau trên thực tế.
        </p>
        <p>
          Muốn xem dạng bảng, mở <Link to="/customers">danh sách khách hàng</Link>.
        </p>
      </Help>
    </section>
  );
}

function MeanTable({ segments, overall }) {
  return (
    <details className="panel">
      <summary>Xem bảng số trung bình</summary>
      <p className="hint">
        Trung bình bị kéo lên bởi vài khách chi rất lớn, nên phần trên dùng trung vị.
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Cụm</th>
              {FEATURES.map(({ key, label }) => (
                <th key={key} scope="col" className="number">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {segments.map((item) => (
              <tr key={item.segment_id}>
                <th scope="row">
                  <SegmentTag id={item.segment_id} name={item.name} />
                </th>
                {FEATURES.map(({ key }) => (
                  <td key={key} className="number">
                    {formatNumber(item.mean_spend?.[key])}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Mặt bằng chung</th>
              {FEATURES.map(({ key }) => (
                <td key={key} className="number">
                  {formatNumber(overall[key])}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  );
}

export default function SegmentsPage() {
  const { name } = useVersions();
  const query = useApi(
    async (signal) => {
      const summary = await getSummary(name, signal);
      // Dùng đúng phiên bản vừa nhận, phòng khi bản hoạt động đổi giữa hai lần gọi.
      const visualization = await getVisualization(summary.model_version, signal);
      return { summary, visualization };
    },
    [name],
  );
  return (
    <>
      <PageHeader title="Phân tích cụm" question="Các nhóm khách khác nhau ở nhóm hàng nào?">
        <VersionSelect />
      </PageHeader>
      <AsyncView query={query}>
        {({ summary, visualization }) =>
          summary.assigned_customer_count === 0 ? (
            <Empty>Phiên bản này chưa có khách nào được gán cụm.</Empty>
          ) : (
            <>
              <section className="panel">
                <h2>Các cụm khác nhau ở nhóm hàng nào</h2>
                <p className="hint">
                  Xanh là mua nhiều hơn mặt bằng chung, đỏ là mua ít hơn. Ô càng đậm chênh càng nhiều.
                </p>
                <Heatmap segments={summary.segments} overall={summary.overall_median} />
                <Help>
                  <p>
                    Số lớn là tỷ lệ so với mặt bằng chung, ×2 nghĩa là gấp đôi. Số nhỏ là trung vị chi
                    tiêu của cụm, theo đơn vị tiền tệ của nguồn.
                  </p>
                  <p>
                    <strong>Trung vị</strong> là mức chi của khách đứng giữa khi xếp từ thấp đến cao,
                    nên không bị vài khách chi rất lớn làm lệch.
                  </p>
                </Help>
              </section>
              <Scatter segments={summary.segments} visualization={visualization} />
              <MeanTable segments={summary.segments} overall={summary.overall_mean} />
            </>
          )
        }
      </AsyncView>
    </>
  );
}
