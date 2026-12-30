import { useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { Help, PageHeader, SegmentMark, VersionSelect } from "../components/common.jsx";
import { CustomerLookup } from "../components/customer.jsx";
import { CustomerPanel } from "../components/CustomerPanel.jsx";
import { GalaxyMap } from "../components/GalaxyMap.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { segmentLabel } from "../lib/domain.js";
import { formatNumber, formatPercent } from "../lib/format.js";
import { useSegmentMap } from "../lib/useSegmentMap.js";
import { useVersions } from "../lib/versions.jsx";

function Guide() {
  return (
    <>
      <h2>Chọn một ngôi sao</h2>
      <p>Bấm vào ngôi sao bất kỳ để xem khách đó là ai và chi tiêu khác mặt bằng chung ở đâu.</p>
      <p>
        Cuộn chuột, chụm hai ngón tay hoặc bấm nút <strong>+</strong> để phóng to vùng đông khách, rồi
        kéo để di chuyển.
      </p>
      <p>Đã biết mã khách thì tìm ở ô phía trên.</p>
    </>
  );
}

function Galaxy({ summary, visualization }) {
  // Khách đang chọn nằm trên địa chỉ trang, nên mở thẳng được từ trang khác và tải lại không mất.
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const panel = useRef(null);
  const requested = search.get("customer") ?? "";
  const selectedId = /^\d{1,15}$/.test(requested) ? Number(requested) : null;

  function open(id, state) {
    setSearch(id === null ? {} : { customer: id }, { replace: true, state });
  }

  function find(id) {
    open(id);
    panel.current.focus();
  }

  function close() {
    // Nút vừa bấm sắp biến mất, nên giữ tiêu điểm lại ở bảng.
    if (panel.current.contains(document.activeElement)) panel.current.focus();
    open(null);
  }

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
      <div
        className="galaxy-layout"
        onKeyDown={(event) => {
          if (event.key === "Escape" && selectedId !== null) close();
        }}
      >
        <CustomerLookup onFind={find} />
        <GalaxyMap
          segments={segments}
          points={points}
          label={`Bản đồ ${formatNumber(points.length)} khách hàng, tô màu theo cụm`}
          selectedId={selectedId}
          // Sao vừa bấm đã ở ngay trước mắt, chỉ bay tới khi mở bằng mã hoặc từ trang khác.
          flight={location.state?.clicked ? null : location.key}
          onSelect={(id) => open(id, { clicked: true })}
        />
        <aside className="panel galaxy-panel" ref={panel} tabIndex={-1} aria-label="Khách đang chọn">
          {selectedId === null ? (
            <Guide />
          ) : (
            <CustomerPanel id={selectedId} version={summary.model_version} onClose={close} />
          )}
        </aside>
      </div>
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
