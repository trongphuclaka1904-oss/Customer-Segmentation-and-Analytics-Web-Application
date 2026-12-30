import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, CircleCheck, Info, X } from "lucide-react";
import { useEffect, useRef } from "react";

import { segmentColor, segmentLabel, segmentShape } from "../lib/domain.js";
import { formatNumber, formatPercent, formatRatio } from "../lib/format.js";
import { useVersions } from "../lib/versions.jsx";
import { FeatureIcon } from "./icons.jsx";

const PATHS = {
  circle: <circle cx="6" cy="6" r="5" />,
  triangle: <path d="M6 1 11.5 11H.5Z" />,
  rect: <rect x="1.5" y="1.5" width="9" height="9" />,
  rectRot: <path d="M6 0 12 6 6 12 0 6Z" />,
  cross: <path d="M4 .5h4V4h3.5v4H8v3.5H4V8H.5V4H4Z" />,
};

/** Biến --segment để CSS tô nền nhạt theo màu cụm. */
export const segmentStyle = (id) => ({ "--segment": segmentColor(id) });

/** Hình của cụm trong khung 12 x 12, để bản đồ sao và biểu đồ dùng chung một ký hiệu. */
export const segmentPath = (id) => PATHS[segmentShape(id)];

/** Màu và hình dạng giống hệt trên biểu đồ phân tán. */
export function SegmentMark({ id }) {
  return (
    <svg className="segment-mark" viewBox="0 0 12 12" aria-hidden="true" fill={segmentColor(id)}>
      {segmentPath(id)}
    </svg>
  );
}

export function SegmentTag({ id, name }) {
  return (
    <span className="segment-tag" style={segmentStyle(id)}>
      <SegmentMark id={id} />
      {segmentLabel(id, name)}
    </span>
  );
}

/** Hàng nút chọn một cụm hoặc tất cả. `value` là mã cụm dạng chữ, đúng như trên địa chỉ trang. */
export function SegmentFilter({ segments, value, onChange, children }) {
  return (
    <div className="pills" role="group" aria-label="Lọc theo cụm">
      <button type="button" aria-pressed={value === undefined} onClick={() => onChange("")}>
        Tất cả khách
      </button>
      {segments.map(({ segment_id: id, name, count }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === `${id}`}
          style={segmentStyle(id)}
          onClick={() => onChange(id)}
        >
          <SegmentMark id={id} />
          {segmentLabel(id, name)}
          {count !== undefined && (
            <span className="hint wide-only">{formatNumber(count)} khách</span>
          )}
        </button>
      ))}
      {children}
    </div>
  );
}

/** Quy mô của cụm. Tổng quan và Galaxy dùng chung khối này nên số liệu luôn giống nhau. */
export function SegmentFacts({ segment }) {
  const { count, share, spend_share: spendShare } = segment;
  return (
    <dl className="segment-facts">
      <div>
        <dt>Số khách</dt>
        <dd>{formatNumber(count)}</dd>
        <dd>{formatPercent(share)}</dd>
      </div>
      <div>
        <dt>Tỷ trọng chi</dt>
        <dd>{formatPercent(spendShare)}</dd>
        {/* Tỷ trọng chi chia tỷ trọng khách chính là mức chi mỗi khách so với bình quân. */}
        {share > 0 && <dd>mỗi khách chi {formatRatio(spendShare / share)} bình quân</dd>}
      </div>
    </dl>
  );
}

/** Tiêu đề trang. Nhận tiêu điểm khi chuyển trang để người dùng bàn phím biết đã sang màn hình mới. */
export function PageHeader({ title, question, children }) {
  const heading = useRef(null);
  useEffect(() => {
    document.title = `${title} · Customer Galaxy`;
  }, [title]);
  useEffect(() => heading.current.focus(), []);
  return (
    <header className="page-header">
      <div>
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {question && <p>{question}</p>}
      </div>
      {children}
    </header>
  );
}

/** Lời giải thích thuật ngữ, đóng sẵn để người đã quen không phải đọc lại. */
export function Help({ title = "Cách đọc", children }) {
  return (
    <details className="help">
      <summary>
        <Info size={18} aria-hidden="true" />
        {title}
      </summary>
      <div>{children}</div>
    </details>
  );
}

/** Vùng thông báo thành công. Luôn có trên trang để trình đọc màn hình đọc khi nội dung đổi. */
export function SuccessMessage({ children }) {
  return (
    <p role="status" className="message">
      {children && <CircleCheck size={20} aria-hidden="true" />}
      {children}
    </p>
  );
}

/** Nút đóng ở góc bảng thông tin. */
export function CloseButton({ onClick }) {
  return (
    <button type="button" className="quiet close" aria-label="Bỏ chọn" onClick={onClick}>
      <X size={20} aria-hidden="true" />
    </button>
  );
}

export function Select({ label, value, onChange, children }) {
  return (
    <label className="field-inline">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  );
}

/** Chỉ đổi phiên bản đang xem. Gán cụm luôn dùng bản đang hoạt động ở máy chủ. */
export function VersionSelect({ onChange }) {
  const { versions, name, select } = useVersions();
  if (versions.length === 0) return null;
  const change = (version) => {
    select(version);
    onChange?.();
  };
  return (
    <Select label="Phiên bản mô hình" value={name ?? ""} onChange={change}>
      {name === undefined && <option value="">Chưa có bản hoạt động</option>}
      {versions.map((item) => (
        <option key={item.version} value={item.version}>
          {item.version}
          {item.is_active ? " (đang dùng)" : ""}
        </option>
      ))}
    </Select>
  );
}

export function Pagination({ page, pageSize, total, onChange }) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="pagination" aria-label="Phân trang">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={18} aria-hidden="true" />
        Trang trước
      </button>
      <span role="status">
        Trang {formatNumber(page)} / {formatNumber(last)} · {formatNumber(total)} dòng
      </span>
      <button type="button" disabled={page >= last} onClick={() => onChange(page + 1)}>
        Trang sau
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </nav>
  );
}

function DifferenceList({ title, Arrow, items }) {
  if (items.length === 0) return null;
  return (
    <div>
      <p className="differences-title">
        <Arrow size={16} aria-hidden="true" />
        {title}
      </p>
      <ul>
        {items.slice(0, 3).map(({ key, label, ratio }) => (
          <li key={key}>
            <FeatureIcon name={key} />
            {label} <strong>{formatRatio(ratio)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Các nhóm hàng chênh rõ nhất so với mặt bằng chung, lấy từ compareSpend. */
export function Differences({ comparison }) {
  const { higher, lower } = comparison;
  if (higher.length + lower.length === 0) return <p>Gần với mặt bằng chung ở mọi nhóm hàng.</p>;
  return (
    <div className="differences">
      <DifferenceList title="Nhiều hơn mặt bằng chung" Arrow={ArrowUp} items={higher} />
      <DifferenceList title="Ít hơn mặt bằng chung" Arrow={ArrowDown} items={lower} />
    </div>
  );
}
