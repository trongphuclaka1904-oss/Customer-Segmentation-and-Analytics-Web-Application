import { SlidersHorizontal } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { getSimilarCustomers } from "../api/client.js";
import { Help, PageHeader, SegmentFilter, VersionSelect } from "../components/common.jsx";
import { CustomerLookup } from "../components/customer.jsx";
import { CustomerPanel } from "../components/CustomerPanel.jsx";
import { GalaxyMap } from "../components/GalaxyMap.jsx";
import { SegmentPanel } from "../components/SegmentPanel.jsx";
import { SimilarCustomers } from "../components/SimilarCustomers.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { formatNumber, formatPercent, parseCustomerId } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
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
      <p>
        Chọn một cụm ở hàng nút phía trên để chỉ làm nổi cụm đó. Đã biết mã khách thì tìm ở ô phía trên.
      </p>
    </>
  );
}

function Galaxy({ summary, visualization }) {
  const { segments } = summary;
  const { points, explained_variance_ratio: variance } = visualization;
  // Cụm và khách đang chọn nằm trên địa chỉ trang, nên mở thẳng được từ trang khác.
  const [search, setSearch] = useSearchParams();
  const location = useLocation();
  const panel = useRef(null);
  const focused = segments.find((item) => `${item.segment_id}` === search.get("segment"));
  const selectedId = parseCustomerId(search.get("customer"));
  const version = summary.model_version;
  const [linked, setLinked] = useState(true);
  const similar = useApi(
    async (signal) =>
      selectedId === null ? null : getSimilarCustomers(selectedId, version, signal),
    [selectedId, version],
  );
  // Trong lúc tải, `data` vẫn là của khách trước nên phải đối chiếu mã trước khi dùng.
  const fresh = similar.data?.customer_id === selectedId && similar.data.model_version === version;
  const neighbours = fresh ? similar.data.items : null;

  /** Giữ hoặc bỏ từng lựa chọn. `clicked` nghĩa là sao đã ở trước mắt, bản đồ không cần bay tới. */
  function show({ segment, customer }, clicked = false) {
    const next = {};
    if (segment !== undefined) next.segment = segment;
    if (customer !== undefined) next.customer = customer;
    setSearch(next, { replace: true, state: { clicked } });
  }

  /** Lùi một bậc: từ khách về cụm đang xem, từ cụm về toàn bộ khách. */
  function back() {
    // Nút vừa bấm sắp biến mất, nên giữ tiêu điểm lại ở bảng.
    if (panel.current.contains(document.activeElement)) panel.current.focus();
    show({ segment: selectedId === null ? undefined : focused?.segment_id });
  }

  function pick(id) {
    if (id === null) back();
    else show({ segment: focused?.segment_id, customer: id }, true);
  }

  function find(id) {
    // Khách thuộc cụm khác thì thôi làm nổi cụm đang xem, nếu không ngôi sao cần tìm sẽ bị mờ.
    const segment = points.find((point) => point.customer_id === id)?.segment_id;
    show({ segment: segment === focused?.segment_id ? segment : undefined, customer: id });
    panel.current.focus();
  }

  const onMap = points.some((point) => point.customer_id === selectedId);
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
      <SegmentFilter
        segments={segments}
        value={focused && `${focused.segment_id}`}
        onChange={(value) => show({ segment: value === "" ? undefined : value })}
      />
      <div
        className="galaxy-layout"
        onKeyDown={(event) => {
          if (event.key === "Escape") back();
        }}
      >
        <CustomerLookup onFind={find} />
        <figure className="galaxy-figure">
          <GalaxyMap
            segments={segments}
            points={points}
            label={`Bản đồ ${formatNumber(points.length)} khách hàng, tô màu theo cụm`}
            focusedId={focused?.segment_id ?? null}
            selectedId={selectedId}
            links={linked ? neighbours?.map((item) => item.customer_id) : undefined}
            flight={location.state?.clicked ? null : location.key}
            onSelect={pick}
          />
          <figcaption className="hint">
            Sao càng lớn, tổng chi càng nhiều. Vị trí do PCA tính và chỉ để vẽ. Các cụm nằm sát nhau là
            đúng với dữ liệu, vì chi tiêu của khách thay đổi dần dần.
          </figcaption>
        </figure>
        <aside className="panel galaxy-panel" ref={panel} tabIndex={-1} aria-label="Đang chọn">
          {selectedId !== null ? (
            <CustomerPanel id={selectedId} version={version} onClose={back}>
              <SimilarCustomers
                items={neighbours}
                error={similar.loading ? null : similar.error}
                onRetry={similar.reload}
                linked={linked}
                onLink={onMap ? setLinked : undefined}
                onFind={find}
              />
            </CustomerPanel>
          ) : focused ? (
            <SegmentPanel segment={focused} overallMedian={summary.overall_median} onClose={back} />
          ) : (
            <Guide />
          )}
        </aside>
      </div>
      <Help>
        <p>
          Hai ngôi sao gần nhau thường là hai khách có cách chi tiêu khá giống nhau. PCA gộp sáu khoản
          chi thành hai trục, giữ {formatPercent(variance[0])} phương sai theo chiều ngang và{" "}
          {formatPercent(variance[1])} theo chiều dọc, nên một phần khác biệt không hiện trên bản đồ.
          Việc chia cụm dùng đủ sáu khoản chi, không dùng hai trục này.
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
  const [, setSearch] = useSearchParams();
  const query = useSegmentMap(name);
  return (
    <div className="night night-page">
      <PageHeader title="Galaxy" question="Mỗi ngôi sao là một khách hàng.">
        <div className="header-tools">
          <Link className="button" to="/galaxy/what-if">
            <SlidersHorizontal size={18} aria-hidden="true" />
            Thử What-If
          </Link>
          {/* Mã cụm của phiên bản khác mang nghĩa khác, nên thôi làm nổi cụm khi đổi phiên bản. */}
          <VersionSelect
            onChange={() =>
              setSearch(
                (params) => {
                  params.delete("segment");
                  return params;
                },
                { replace: true },
              )
            }
          />
        </div>
      </PageHeader>
      <AsyncView query={query}>{(data) => <Galaxy {...data} />}</AsyncView>
    </div>
  );
}
