import { ArrowRight, Orbit } from "lucide-react";
import { Link } from "react-router";

import { getCustomers, getSummary } from "../api/client.js";
import {
  Differences, Help, PageHeader, SegmentFacts, SegmentMark, segmentStyle, VersionSelect,
} from "../components/common.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { compareSpend, segmentColor, segmentLabel } from "../lib/domain.js";
import { formatNumber, formatPercent } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

/** Một thanh 100% chia theo cụm. Phần quá hẹp không ghi số, số đó vẫn có ở thẻ của cụm. */
function ShareRow({ label, segments, field }) {
  return (
    <div className="share-row">
      <span>{label}</span>
      <div className="share-bar">
        {segments
          .filter((item) => item[field] > 0)
          .map((item) => (
            <div
              key={item.segment_id}
              style={{ flexGrow: item[field] }}
              title={`${segmentLabel(item.segment_id, item.name)}: ${formatPercent(item[field])}`}
            >
              <div style={{ background: segmentColor(item.segment_id) }} />
              {item[field] >= 0.1 && formatPercent(item[field])}
            </div>
          ))}
      </div>
    </div>
  );
}

function Highlight({ segments }) {
  const top = segments.reduce((best, item) => (item.spend_share > best.spend_share ? item : best));
  return (
    <section className="highlight">
      <p className="headline">
        <strong>{segmentLabel(top.segment_id, top.name)}</strong> chiếm {formatPercent(top.share)} số
        khách {top.spend_share > top.share ? "nhưng" : "và"} mang về <strong>{formatPercent(top.spend_share)}</strong> tổng chi tiêu.
      </p>
      <div>
        <ShareRow label="Số khách" segments={segments} field="share" />
        <ShareRow label="Chi tiêu" segments={segments} field="spend_share" />
        <ul className="legend">
          {segments.map((item) => (
            <li key={item.segment_id}>
              <SegmentMark id={item.segment_id} />
              {segmentLabel(item.segment_id, item.name)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function GalaxyBanner({ count }) {
  return (
    <section className="night galaxy-banner">
      <div>
        <h2>Khám phá {formatNumber(count)} khách trên bản đồ sao</h2>
        <p>Mỗi ngôi sao là một khách, khách có cách chi tiêu giống nhau thường nằm gần nhau.</p>
      </div>
      <Link className="button primary" to="/galaxy">
        <Orbit size={20} aria-hidden="true" />
        Mở Galaxy
      </Link>
    </section>
  );
}

function SegmentCard({ segment, overallMedian }) {
  const { segment_id: id, name, description, count } = segment;
  return (
    <article className="segment-card" style={segmentStyle(id)}>
      <h3>
        <SegmentMark id={id} />
        {segmentLabel(id, name)}
      </h3>
      {description && <p>{description}</p>}
      <SegmentFacts segment={segment} />
      {segment.median_spend && (
        <Differences comparison={compareSpend(segment.median_spend, overallMedian)} />
      )}
      <div className="card-links">
        <Link className="button" to={`/galaxy?segment=${id}`}>
          <Orbit size={18} aria-hidden="true" />
          Xem trên Galaxy
        </Link>
        <Link className="button quiet" to={`/customers?segment_id=${id}`}>
          Xem {formatNumber(count)} khách
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function Overview({ summary, totalCustomers }) {
  const assigned = summary.assigned_customer_count;
  const unassigned = totalCustomers - assigned;
  if (assigned === 0) {
    return (
      <Empty>
        <p>Phiên bản này chưa có khách nào được gán cụm.</p>
        <Link className="button" to="/customers">
          Mở danh sách khách hàng
        </Link>
      </Empty>
    );
  }
  return (
    <>
      <Highlight segments={summary.segments} />
      <GalaxyBanner count={assigned} />
      <div className="section-title">
        <h2>Chân dung từng cụm</h2>
        <p>
          {formatNumber(assigned)} khách trong {formatNumber(summary.k)} cụm
          {unassigned > 0 && `, còn ${formatNumber(unassigned)} khách chưa gán`}
        </p>
      </div>
      <div className="cards">
        {summary.segments.map((item) => (
          <SegmentCard
            key={item.segment_id}
            segment={item}
            overallMedian={summary.overall_median}
          />
        ))}
      </div>
      <Help>
        <p>
          <strong>Cụm</strong> là nhóm khách có cách chi tiêu giống nhau, do mô hình K-Means tự tìm
          ra từ sáu nhóm hàng.
        </p>
        <p>
          <strong>Mặt bằng chung</strong> là mức chi của khách đứng giữa (trung vị) trong tất cả
          khách đã gán. ×2 nghĩa là gấp đôi mức đó. Thẻ chỉ nêu tối đa ba nhóm hàng mỗi chiều, cao hơn
          từ 1,25 lần hoặc thấp hơn 0,8 lần.
        </p>
      </Help>
    </>
  );
}

export default function OverviewPage() {
  const { name } = useVersions();
  const query = useApi(
    async (signal) => {
      const [summary, customers] = await Promise.all([
        getSummary(name, signal),
        getCustomers({ page_size: 1, model_version: name }, signal),
      ]);
      return { summary, totalCustomers: customers.total };
    },
    [name],
  );
  return (
    <>
      <PageHeader
        title="Tổng quan"
        question="Có những nhóm khách nào, và nhóm nào đóng góp nhiều nhất?"
      >
        <VersionSelect />
      </PageHeader>
      <AsyncView query={query}>{(data) => <Overview {...data} />}</AsyncView>
    </>
  );
}
