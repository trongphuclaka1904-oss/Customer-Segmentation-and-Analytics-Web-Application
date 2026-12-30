import { CircleX, Inbox, RotateCw, TriangleAlert } from "lucide-react";

export function ErrorBox({ error, onRetry, showFields = true }) {
  const fields = showFields && error.code === "invalid_input" ? Object.entries(error.fields) : [];
  return (
    <div className="notice notice-error" role="alert">
      <CircleX size={24} aria-hidden="true" />
      <div>
        <strong>{error.message}</strong>
        {fields.length > 0 && (
          <ul>
            {fields.map(([name, message]) => (
              <li key={name}>
                {name}: {message}
              </li>
            ))}
          </ul>
        )}
        {error.code === "no_active_model" && (
          <p>Cần huấn luyện và kích hoạt một phiên bản mô hình trước khi xem phân tích.</p>
        )}
        {error.code === "network" && <p>Kiểm tra xem ứng dụng còn đang chạy không rồi thử lại.</p>}
        {onRetry && (
          <button type="button" onClick={onRetry}>
            <RotateCw size={18} aria-hidden="true" />
            Thử lại
          </button>
        )}
      </div>
    </div>
  );
}

export function Warning({ children }) {
  return (
    <div className="notice notice-warning">
      <TriangleAlert size={24} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Empty({ children }) {
  return (
    <div className="empty">
      <Inbox size={40} strokeWidth={1.5} aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function AsyncView({ query, children }) {
  if (query.error) return <ErrorBox error={query.error} onRetry={query.reload} />;
  if (!query.data) {
    return (
      <div className="loading" role="status">
        <span className="visually-hidden">Đang tải…</span>
        <div />
        <div />
        <div />
      </div>
    );
  }
  return (
    <div className={query.loading ? "stale" : undefined} aria-busy={query.loading}>
      {children(query.data)}
    </div>
  );
}
