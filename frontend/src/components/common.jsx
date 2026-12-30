import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, CircleCheck, Info } from "lucide-react";
import { useEffect, useRef } from "react";

import { segmentColor, segmentLabel, segmentShape } from "../lib/domain.js";
import { formatNumber, formatRatio } from "../lib/format.js";
import { useVersions } from "../lib/versions.jsx";
import { FeatureIcon } from "./icons.jsx";

const PATHS = {
  circle: <circle cx="6" cy="6" r="5" />,
  triangle: <path d="M6 1 11.5 11H.5Z" />,
  rect: <rect x="1.5" y="1.5" width="9" height="9" />,
  rectRot: <path d="M6 0 12 6 6 12 0 6Z" />,
};

export const segmentStyle = (id) => ({ "--segment": segmentColor(id) });

export function SegmentMark({ id }) {
  return (
    <svg className="segment-mark" viewBox="0 0 12 12" aria-hidden="true" fill={segmentColor(id)}>
      {PATHS[segmentShape(id)]}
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

export function PageHeader({ title, question, children }) {
  const heading = useRef(null);
  useEffect(() => {
    document.title = `${title} · Phân nhóm khách hàng`;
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

export function SuccessMessage({ children }) {
  return (
    <p role="status" className="message">
      {children && <CircleCheck size={20} aria-hidden="true" />}
      {children}
    </p>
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
