import { FlaskConical, RotateCcw } from "lucide-react";

import { formatDecimal } from "../lib/format.js";
import { ErrorBox } from "./status.jsx";

/** Luôn hiện khi đang thử đổi K, để không ai nhầm kết quả thử với kết quả của mô hình. */
export function TrialNotice({ k, query, onQuit }) {
  const { data, error, loading, reload } = query;
  const done = !loading && data?.k === k;
  return (
    <section className="trial" aria-label="Thử đổi số nhóm">
      <FlaskConical size={24} aria-hidden="true" />
      <div>
        <strong>Đang thử, không phải kết quả chính thức.</strong>
        <p role="status">
          {done &&
            `Khách được chia lại thành ${k} nhóm, Silhouette ${formatDecimal(data.silhouette)}. ` +
              "Ngôi sao giữ nguyên chỗ, nhưng màu của một khách có thể đổi vì các nhóm đã khác."}
          {loading && `Đang chia lại thành ${k} nhóm…`}
        </p>
        {error && !loading && <ErrorBox error={error} onRetry={reload} />}
      </div>
      <button type="button" onClick={onQuit}>
        <RotateCcw size={18} aria-hidden="true" />
        Về bản chính thức
      </button>
    </section>
  );
}
