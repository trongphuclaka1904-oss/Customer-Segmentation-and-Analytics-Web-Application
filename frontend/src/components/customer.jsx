import { CircleCheck, Search } from "lucide-react";

import { CHANNELS, REGIONS } from "../lib/domain.js";
import { formatDecimal, formatNumber, formatTime } from "../lib/format.js";
import { Warning } from "./status.jsx";

/** Tìm thẳng một khách khi đã biết mã. */
export function CustomerLookup({ label = "Tìm theo mã khách", onFind }) {
  function submit(event) {
    event.preventDefault();
    onFind(Number(new FormData(event.target).get("id")));
  }
  return (
    <form className="lookup" role="search" onSubmit={submit}>
      <label className="field-inline">
        {label}
        <input
          name="id"
          inputMode="numeric"
          pattern="[0-9]{1,15}"
          title="Mã khách chỉ gồm chữ số"
          placeholder="Ví dụ: 12"
          autoComplete="off"
          required
        />
      </label>
      <button type="submit">
        <Search size={18} aria-hidden="true" />
        Mở
      </button>
    </form>
  );
}

/** Khách này có điển hình cho cụm không, nói bằng lời trước rồi mới tới con số. */
export function Fit({ customer }) {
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

export function CustomerFacts({ customer }) {
  const facts = [
    ["Tổng chi", formatNumber(customer.total_spend)],
    ["Kênh", CHANNELS[customer.channel] ?? "Không có"],
    ["Vùng", REGIONS[customer.region] ?? "Không có"],
    ["Ngày tạo", formatTime(customer.created_at)],
  ];
  return (
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
