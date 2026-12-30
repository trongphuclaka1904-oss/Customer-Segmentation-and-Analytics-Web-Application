import { Link } from "react-router";

import { Help, PageHeader, SegmentMark, VersionSelect } from "../components/common.jsx";
import { GalaxyMap } from "../components/GalaxyMap.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { segmentLabel } from "../lib/domain.js";
import { formatNumber, formatPercent } from "../lib/format.js";
import { useSegmentMap } from "../lib/useSegmentMap.js";
import { useVersions } from "../lib/versions.jsx";

function Galaxy({ summary, visualization }) {
  const { segments } = summary;
  const { points, explained_variance_ratio: variance } = visualization;
  if (points.length === 0) {
    return (
      <Empty>
        <p>Phiên bản này chưa có khách nào được gán cụm, nên bản đồ chưa có ngôi sao nào.</p>
        <Link className="button" to="/customers">
          Mở danh sách khách hàng
        </Link>
      </Empty>
    );
  }
  return (
    <>
      <div className="galaxy-key">
        <ul className="legend">
          {segments.map(({ segment_id: id, name, count }) => (
            <li key={id}>
              <SegmentMark id={id} />
              {segmentLabel(id, name)}
              <span className="hint">{formatNumber(count)} khách</span>
            </li>
          ))}
        </ul>
        <span className="size-key hint">
          <i /> <i /> Sao càng lớn, tổng chi càng nhiều
        </span>
      </div>
      <GalaxyMap
        segments={segments}
        points={points}
        label={`Bản đồ ${formatNumber(points.length)} khách hàng, tô màu theo cụm`}
      />
      <Help>
        <p>
          Hai ngôi sao gần nhau thường là hai khách có cách chi tiêu khá giống nhau. Các cụm nằm liền
          nhau vì chi tiêu của khách thay đổi dần dần, không có ranh giới rõ.
        </p>
        <p>
          Vị trí do PCA gộp sáu khoản chi thành hai trục, giữ {formatPercent(variance[0])} phương sai
          theo chiều ngang và {formatPercent(variance[1])} theo chiều dọc. PCA chỉ dùng để vẽ, việc
          chia cụm dùng đủ sáu khoản chi.
        </p>
        <p>
          Cỡ sao có giới hạn hai đầu, nên khách chi rất lớn không che mất khách khác. Muốn xem số
          chính xác, mở <Link to="/customers?sort=total_spend&order=desc">danh sách khách hàng</Link>.
        </p>
      </Help>
    </>
  );
}

export default function GalaxyPage() {
  const { name } = useVersions();
  const query = useSegmentMap(name);
  return (
    <div className="night">
      <PageHeader title="Galaxy" question="Mỗi ngôi sao là một khách hàng.">
        <VersionSelect />
      </PageHeader>
      <AsyncView query={query}>{(data) => <Galaxy {...data} />}</AsyncView>
    </div>
  );
}
