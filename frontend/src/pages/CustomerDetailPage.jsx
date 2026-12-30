import { ArrowLeft, CircleCheck } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useParams } from "react-router";

import { getCustomer } from "../api/client.js";
import { AssignButton } from "../components/AssignButton.jsx";
import {
  Differences, Help, PageHeader, SegmentMark, segmentStyle, SegmentTag, SuccessMessage,
  VersionSelect,
} from "../components/common.jsx";
import { FeatureIcon } from "../components/icons.jsx";
import { AsyncView, ErrorBox, Warning } from "../components/status.jsx";
import {
  CHANNELS, compareSpend, FEATURES, REGIONS, segmentColor, segmentLabel,
} from "../lib/domain.js";
import { formatDecimal, formatNumber, formatTime } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

function Fit({ customer }) {
  const distance = customer.distance_to_center;
  if (distance === null) {
    return <p>Không tính được khoảng cách vì thiếu gói mô hình của phiên bản này.</p>;
  }
  if (customer.is_unusual) {
    return (
      <Warning>
        <strong>Khách bất thường.</strong> Khách này cách tâm cụm {formatDecimal(distance)}, vượt
        ngưỡng của mô hình. Tên cụm chỉ nên dùng để tham khảo.
      </Warning>
    );
  }
  return (
    <p className="fit">
      <CircleCheck size={20} aria-hidden="true" />
      Nằm trong phạm vi bình thường của cụm, cách tâm {formatDecimal(distance)}.
    </p>
  );
}

function AssignmentReason({ explanation }) {
  const { second_segment_id, second_segment_name, second_distance, contributions } = explanation;
  const drivers = FEATURES.filter(({ key }) => contributions[key] > 0)
    .sort((a, b) => contributions[b.key] - contributions[a.key])
    .slice(0, 2)
    .map(({ label }) => label.toLocaleLowerCase("vi"));
  if (!drivers.length) return null;
  return (
    <div className="assignment-reason">
      <h3>Vì sao khách thuộc cụm này?</h3>
      <p>
        Cụm gần thứ hai là <b>{segmentLabel(second_segment_id, second_segment_name)}</b>,
        cách khách {formatDecimal(second_distance)}. Khi so hai tâm cụm, mức chi cho{" "}
        <strong>{drivers.join(" và ")}</strong> góp phần nhiều nhất giúp khách gần tâm cụm hiện tại hơn.
      </p>
      <p className="hint">Phép so sánh dựa trên chi tiêu đã chuẩn hóa và không giải thích động cơ mua hàng.</p>
    </div>
  );
}

function AssignmentPanel({ customer, children }) {
  const { assignment } = customer;
  if (!assignment) {
    return (
      <section className="segment-card">
        <h2>Chưa gán cụm</h2>
        <p>Khách này chưa được gán cụm trong phiên bản đang xem.</p>
        {children}
      </section>
    );
  }
  const { segment_id: id, segment_name: name } = assignment;
  return (
    <section className="segment-card" style={segmentStyle(id)}>
      <h2>
        <SegmentMark id={id} />
        {segmentLabel(id, name)}
      </h2>
      <Fit customer={customer} />
      {customer.explanation && <AssignmentReason explanation={customer.explanation} />}
      {customer.comparison && (
        <Differences comparison={compareSpend(customer, customer.comparison.overall_median)} />
      )}
      {children}
    </section>
  );
}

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
      <ul className="legend bullet-legend">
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
        <table className="comparison">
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
                <th scope="row">
                  <FeatureIcon name={key} />
                  {label}
                </th>
                <td className="bullet-column">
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
      <Help>
        <p>
          Mô hình đo khoảng cách từ khách này tới tâm của từng cụm theo cả sáu nhóm hàng, rồi chọn
          cụm có tâm gần nhất.
        </p>
        <p>
          Thanh màu càng gần vạch liền thì khách càng giống một khách điển hình của cụm ở nhóm hàng
          đó. Chi tiêu tính theo đơn vị tiền tệ của nguồn.
        </p>
      </Help>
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
            <dt>
              <FeatureIcon name={key} />
              {label}
            </dt>
            <dd>{formatNumber(customer[key])}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function AssignmentHistory({ customer }) {
  if (customer.history.length === 0) return null;
  return (
    <section className="panel">
      <h2>Lịch sử gán cụm</h2>
      <p className="hint">
        {customer.history.length} trên {formatNumber(customer.history_total)} lượt, mới nhất ở trên
      </p>
      <ol className="timeline">
        {customer.history.map((item, index) => (
          <li key={index}>
            <SegmentTag id={item.segment_id} name={item.segment_name} />
            <span className="hint">
              {formatTime(item.assigned_at)} · {item.model_version}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Profile({ customer }) {
  const facts = [
    ["Tổng chi", formatNumber(customer.total_spend)],
    ["Kênh", CHANNELS[customer.channel] ?? "Không có"],
    ["Vùng", REGIONS[customer.region] ?? "Không có"],
    ["Ngày tạo", formatTime(customer.created_at)],
  ];
  return (
    <section className="panel">
      <h2>Hồ sơ</h2>
      <dl className="facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function CustomerDetail({ id }) {
  const { name, active, showAssigned } = useVersions();
  const { state } = useLocation();
  const filters = new URLSearchParams(state?.listFilters);
  if (name !== state?.version) {
    filters.delete("segment_id");
    filters.delete("page");
  }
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
      <Link className="back" to={{ pathname: "/customers", search: filters.toString() }}>
        <ArrowLeft size={18} aria-hidden="true" />
        Danh sách khách hàng
      </Link>
      <PageHeader title={`Khách ${id}`} question="Khách này thuộc nhóm nào, và vì sao?">
        <VersionSelect />
      </PageHeader>
      {actionError && <ErrorBox error={actionError} />}
      <SuccessMessage>{message}</SuccessMessage>
      <AsyncView query={query}>
        {(customer) => (
          <div className="columns">
            <div>
              <AssignmentPanel customer={customer}>
                {active && (
                  <div className="action">
                    <AssignButton
                      customerId={customer.id}
                      onDone={handleAssigned}
                      onError={setActionError}
                    >
                      {customer.assignment ? "Gán lại" : "Gán cụm"}
                    </AssignButton>
                    <span className="hint">Dùng phiên bản đang hoạt động: {active.version}</span>
                  </div>
                )}
              </AssignmentPanel>
              {customer.comparison ? (
                <SpendComparison customer={customer} />
              ) : (
                <SpendTable customer={customer} />
              )}
            </div>
            <div>
              <Profile customer={customer} />
              <AssignmentHistory customer={customer} />
            </div>
          </div>
        )}
      </AsyncView>
    </>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams();
  return <CustomerDetail key={id} id={id} />;
}
