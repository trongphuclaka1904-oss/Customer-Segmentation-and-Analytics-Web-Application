import { useState } from "react";
import { Link, useParams } from "react-router";

import { getCustomer } from "../api/client.js";
import { AssignButton } from "../components/AssignButton.jsx";
import { Differences, PageHeader, SegmentTag, VersionSelect } from "../components/common.jsx";
import { AsyncView, Empty, ErrorBox } from "../components/status.jsx";
import {
  CHANNELS, compareSpend, FEATURES, REGIONS, segmentColor, segmentLabel,
} from "../lib/domain.js";
import { formatDecimal, formatNumber, formatTime } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

/** Thanh là khách này, hai vạch là trung vị của cụm và của mọi khách. Mọi dòng dùng chung thang. */
function SpendBar({ value, segmentMedian, overallMedian, max, color }) {
  const position = (amount) => `${(amount / max) * 100}%`;
  return (
    <div className="bullet" aria-hidden="true">
      <div className="bullet-fill" style={{ width: position(value), background: color }} />
      <div className="mark mark-overall" style={{ left: position(overallMedian) }} />
      <div className="mark mark-segment" style={{ left: position(segmentMedian) }} />
    </div>
  );
}

function SpendComparison({ customer }) {
  const { segment_median: segment, overall_median: overall } = customer.comparison;
  const color = segmentColor(customer.assignment.segment_id);
  const max = Math.max(
    1,
    ...FEATURES.flatMap(({ key }) => [customer[key], segment[key], overall[key]]),
  );
  return (
    <section className="panel">
      <h2>So với cụm và mặt bằng chung</h2>
      <p>Khách này so với trung vị của mọi khách đã gán:</p>
      <Differences comparison={compareSpend(customer, overall)} />
      <ul className="legend">
        <li>
          <span className="key key-bar" style={{ background: color }} /> Khách này
        </li>
        <li>
          <span className="key key-segment" /> Trung vị cụm
        </li>
        <li>
          <span className="key key-overall" /> Trung vị chung
        </li>
      </ul>
      <div className="table-scroll">
        <table>
          <caption>Chi tiêu theo đơn vị tiền tệ của nguồn</caption>
          <thead>
            <tr>
              <th scope="col">Nhóm hàng</th>
              <td className="bullet-column" />
              <th scope="col" className="number">
                Khách này
              </th>
              <th scope="col" className="number">
                Trung vị cụm
              </th>
              <th scope="col" className="number">
                Trung vị chung
              </th>
            </tr>
          </thead>
          <tbody>
            {FEATURES.map(({ key, label }) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>
                  <SpendBar
                    value={customer[key]}
                    segmentMedian={segment[key]}
                    overallMedian={overall[key]}
                    max={max}
                    color={color}
                  />
                </td>
                <td className="number">{formatNumber(customer[key])}</td>
                <td className="number">{formatNumber(segment[key])}</td>
                <td className="number">{formatNumber(overall[key])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function SpendTable({ customer }) {
  return (
    <section className="panel">
      <h2>Chi tiêu</h2>
      <dl className="facts">
        {FEATURES.map(({ key, label }) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{formatNumber(customer[key])}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function AssignmentPanel({ customer }) {
  const { assignment, distance_to_center: distance } = customer;
  if (!assignment) return <Empty>Khách này chưa được gán cụm trong phiên bản đang xem.</Empty>;
  return (
    <section className="panel">
      <h2>
        <SegmentTag id={assignment.segment_id} name={assignment.segment_name} />
      </h2>
      {distance === null ? (
        <p>Không tính được khoảng cách vì thiếu gói mô hình của phiên bản này.</p>
      ) : (
        <p>
          Đây là cụm có tâm gần khách này nhất, cách <strong>{formatDecimal(distance)}</strong> trong
          không gian đã chuẩn hóa.
        </p>
      )}
      {customer.is_unusual && (
        <p className="notice notice-warning">
          <strong>⚠ Khách bất thường.</strong> Khoảng cách này vượt ngưỡng của mô hình, nên cụm chỉ
          mang tính tham khảo.
        </p>
      )}
      <p className="hint">
        Gán lúc {formatTime(assignment.assigned_at)} bằng phiên bản {assignment.model_version}.
      </p>
    </section>
  );
}

function AssignmentHistory({ customer }) {
  if (customer.history.length === 0) return null;
  return (
    <section className="panel">
      <h2>Lịch sử gán cụm</h2>
      <div className="table-scroll">
        <table>
          <caption>
            {customer.history.length} trên {formatNumber(customer.history_total)} lượt, mới nhất ở
            trên, gồm mọi phiên bản
          </caption>
          <thead>
            <tr>
              <th scope="col">Thời điểm</th>
              <th scope="col">Cụm</th>
              <th scope="col">Phiên bản</th>
            </tr>
          </thead>
          <tbody>
            {customer.history.map((item, index) => (
              <tr key={index}>
                <td>{formatTime(item.assigned_at)}</td>
                <td>
                  <SegmentTag id={item.segment_id} name={item.segment_name} />
                </td>
                <td>{item.model_version}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CustomerDetail({ id }) {
  const { name, active, showAssigned } = useVersions();
  const query = useApi((signal) => getCustomer(id, name, signal), [id, name]);
  const [actionError, setActionError] = useState(null);
  const [message, setMessage] = useState("");

  function handleAssigned(result) {
    const segment = segmentLabel(result.segment_id, result.segment_name);
    setMessage(`Đã gán vào ${segment} bằng phiên bản ${result.model_version}.`);
    showAssigned(result.model_version);
    query.reload();
  }

  return (
    <>
      <PageHeader title={`Khách ${id}`}>
        <VersionSelect />
      </PageHeader>
      {actionError && <ErrorBox error={actionError} />}
      <p role="status" className="message">
        {message}
      </p>
      <AsyncView query={query}>
        {(customer) => (
          <>
            <dl className="facts">
              <div>
                <dt>Tổng chi</dt>
                <dd>{formatNumber(customer.total_spend)}</dd>
              </div>
              <div>
                <dt>Kênh</dt>
                <dd>{CHANNELS[customer.channel] ?? "Không có"}</dd>
              </div>
              <div>
                <dt>Vùng</dt>
                <dd>{REGIONS[customer.region] ?? "Không có"}</dd>
              </div>
              <div>
                <dt>Ngày tạo</dt>
                <dd>{formatTime(customer.created_at)}</dd>
              </div>
            </dl>
            <AssignmentPanel customer={customer} />
            {active && (
              <p className="action">
                <AssignButton
                  customerId={customer.id}
                  onDone={handleAssigned}
                  onError={setActionError}
                >
                  {customer.assignment ? "Gán lại" : "Gán cụm"}
                </AssignButton>
                <span className="hint">Luôn dùng phiên bản đang hoạt động: {active.version}</span>
              </p>
            )}
            {customer.comparison ? (
              <SpendComparison customer={customer} />
            ) : (
              <SpendTable customer={customer} />
            )}
            <AssignmentHistory customer={customer} />
          </>
        )}
      </AsyncView>
      <Link to="/customers">Về danh sách khách hàng</Link>
    </>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams();
  return <CustomerDetail key={id} id={id} />;
}
