import { ArrowRight, ChartScatter, Orbit } from "lucide-react";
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

function ShareRow({ label, segments, field }) {
  return (
    <div className="share-row">
      <span>{label}</span>
      <div className="share-bar">
        {segments
          .filter((item) => item[field] > 0)
          .map((item) => (
            <Link
              key={item.segment_id}
              to={`/customers?segment_id=${item.segment_id}`}
              aria-label={`${segmentLabel(item.segment_id, item.name)}, ${label.toLowerCase()} ${formatPercent(item[field])}. Xem khách hàng`}
              style={{ flexGrow: item[field] }}
              title={`${segmentLabel(item.segment_id, item.name)}: ${formatPercent(item[field])}`}
            >
              <div style={{ background: segmentColor(item.segment_id) }} />
              {item[field] >= 0.1 && <span>{formatPercent(item[field])}</span>}
            </Link>
          ))}
      </div>
    </div>
  );
}

function Highlight({ segments }) {
  const top = segments.reduce((best, item) => (item.spend_share > best.spend_share ? item : best));
  return (
    <section className="highlight" aria-label="Tỷ trọng khách hàng và chi tiêu">
      <div className="headline">
        <h2>Cụm có tổng chi cao nhất</h2>
        <strong>{formatPercent(top.spend_share)}</strong>
        <p>
          tổng chi tiêu đến từ nhóm <b>{segmentLabel(top.segment_id, top.name)}</b>, chiếm{" "}
          {formatPercent(top.share)} số khách đã gán cụm.
        </p>
      </div>
      <div>
        <ShareRow label="Số khách" segments={segments} field="share" />
        <ShareRow label="Chi tiêu" segments={segments} field="spend_share" />
        <ul className="legend">
          {segments.map((item) => (
            <li key={item.segment_id}>
              <Link to={`/customers?segment_id=${item.segment_id}`}>
                <SegmentMark id={item.segment_id} />
                {segmentLabel(item.segment_id, item.name)}
              </Link>
            </li>
          ))}
        </ul>
        <p className="hint">Chọn một phần trên thanh hoặc tên cụm để xem danh sách khách.</p>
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
        <Link to="/segments" className="compare-link">
          <ChartScatter size={18} aria-hidden="true" /> So sánh các cụm
        </Link>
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
        question="Tỷ trọng khách hàng và chi tiêu theo cụm"
      >
        <VersionSelect />
      </PageHeader>
      <AsyncView query={query}>{(data) => <Overview {...data} />}</AsyncView>
    </>
  );
}
