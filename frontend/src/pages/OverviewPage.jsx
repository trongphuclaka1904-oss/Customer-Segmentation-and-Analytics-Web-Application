import { Link } from "react-router";

import { getCustomers, getSummary } from "../api/client.js";
import { Differences, PageHeader, SegmentTag, VersionSelect } from "../components/common.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { compareSpend, segmentColor, segmentLabel } from "../lib/domain.js";
import { formatNumber, formatPercent } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

function ShareBar({ value, color }) {
  return (
    <div className="share">
      {/* Chừa 4rem cho con số, nên mọi thanh vẫn cùng một thang. */}
      <div style={{ width: `calc(${value} * (100% - 4rem))`, background: color }} />
      {formatPercent(value)}
    </div>
  );
}

function Overview({ summary, totalCustomers }) {
  const { segments, overall_median: overallMedian } = summary;
  const assigned = summary.assigned_customer_count;
  if (assigned === 0) {
    return (
      <Empty>
        Phiên bản này chưa có khách nào được gán cụm. Mở <Link to="/customers">Khách hàng</Link> để
        gán.
      </Empty>
    );
  }
  const top = segments.reduce((best, item) => (item.spend_share > best.spend_share ? item : best));
  return (
    <>
      <p className="headline">
        <strong>{segmentLabel(top.segment_id, top.name)}</strong> đóng góp{" "}
        <strong>{formatPercent(top.spend_share)}</strong> tổng chi tiêu, với{" "}
        <strong>{formatPercent(top.share)}</strong> số khách.
      </p>
      <dl className="stats">
        <div>
          <dt>Khách đã gán cụm</dt>
          <dd>{formatNumber(assigned)}</dd>
        </div>
        <div>
          <dt>Khách chưa gán</dt>
          <dd>{formatNumber(totalCustomers - assigned)}</dd>
        </div>
        <div>
          <dt>Số cụm</dt>
          <dd>{formatNumber(summary.k)}</dd>
        </div>
      </dl>

      <section className="panel">
        <h2>Tỷ trọng khách và tỷ trọng chi tiêu</h2>
        <p className="hint">
          Tỷ trọng chi lớn hơn tỷ trọng khách nghĩa là mỗi khách trong cụm chi nhiều hơn bình quân.
        </p>
        <div className="table-scroll">
          <table className="shares">
            <thead>
              <tr>
                <th scope="col">Cụm</th>
                <th scope="col" className="number">
                  Số khách
                </th>
                <th scope="col">Tỷ trọng khách</th>
                <th scope="col">Tỷ trọng chi tiêu</th>
              </tr>
            </thead>
            <tbody>
              {segments.map((item) => (
                <tr key={item.segment_id}>
                  <th scope="row">
                    <SegmentTag id={item.segment_id} name={item.name} />
                  </th>
                  <td className="number">{formatNumber(item.count)}</td>
                  <td>
                    <ShareBar value={item.share} color={segmentColor(item.segment_id)} />
                  </td>
                  <td>
                    <ShareBar value={item.spend_share} color={segmentColor(item.segment_id)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h2>Chân dung từng cụm</h2>
      <div className="cards">
        {segments.map((item) => (
          <article key={item.segment_id} className="panel">
            <h3>
              <SegmentTag id={item.segment_id} name={item.name} />
            </h3>
            {item.description && <p>{item.description}</p>}
            {item.median_spend && (
              <Differences comparison={compareSpend(item.median_spend, overallMedian)} />
            )}
            <Link to={`/customers?segment_id=${item.segment_id}`}>
              Xem {formatNumber(item.count)} khách
            </Link>
          </article>
        ))}
      </div>
      <p className="hint">
        So trung vị của cụm với trung vị của mọi khách đã gán. Chỉ nêu nhóm hàng cao hơn từ 1,25 lần
        hoặc thấp hơn 0,8 lần.
      </p>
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
      <PageHeader title="Tổng quan">
        <VersionSelect />
      </PageHeader>
      <AsyncView query={query}>{(data) => <Overview {...data} />}</AsyncView>
    </>
  );
}
