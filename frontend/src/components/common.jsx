import { useEffect, useRef } from "react";

import { segmentColor, segmentLabel, segmentShape } from "../lib/domain.js";
import { formatNumber } from "../lib/format.js";
import { useVersions } from "../lib/versions.jsx";

const PATHS = {
  circle: <circle cx="6" cy="6" r="5" />,
  triangle: <path d="M6 1 11.5 11H.5Z" />,
  rect: <rect x="1.5" y="1.5" width="9" height="9" />,
  rectRot: <path d="M6 0 12 6 6 12 0 6Z" />,
};

/** Tên cụm kèm ký hiệu. Màu và hình dạng giống hệt trên biểu đồ phân tán. */
export function SegmentTag({ id, name }) {
  return (
    <span className="segment-tag">
      <svg viewBox="0 0 12 12" aria-hidden="true" fill={segmentColor(id)}>
        {PATHS[segmentShape(id)]}
      </svg>
      {segmentLabel(id, name)}
    </span>
  );
}

/** Tiêu đề trang. Nhận tiêu điểm khi chuyển trang để người dùng bàn phím biết đã sang màn hình mới. */
export function PageHeader({ title, children }) {
  const heading = useRef(null);
  useEffect(() => {
    document.title = `${title} · Phân nhóm khách hàng`;
  }, [title]);
  useEffect(() => heading.current.focus(), []);
  return (
    <header className="page-header">
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </header>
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
        Trang trước
      </button>
      <span role="status">
        Trang {formatNumber(page)} / {formatNumber(last)} · {formatNumber(total)} dòng
      </span>
      <button type="button" disabled={page >= last} onClick={() => onChange(page + 1)}>
        Trang sau
      </button>
    </nav>
  );
}

/** Câu tóm tắt "khác ở điểm nào", lấy từ compareSpend. */
export function Differences({ comparison }) {
  const { higher, lower } = comparison;
  const names = (items) => items.slice(0, 3).map((item) => item.label.toLowerCase()).join(", ");
  if (higher.length + lower.length === 0) return <p>Gần với mặt bằng chung ở mọi nhóm hàng.</p>;
  return (
    <ul className="differences">
      {higher.length > 0 && (
        <li>
          <span aria-hidden="true">▲</span> Chi nhiều hơn: {names(higher)}
        </li>
      )}
      {lower.length > 0 && (
        <li>
          <span aria-hidden="true">▼</span> Chi ít hơn: {names(lower)}
        </li>
      )}
    </ul>
  );
}
