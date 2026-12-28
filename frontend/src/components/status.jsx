/** Ba trạng thái dùng chung: đang tải, lỗi có nút thử lại, và rỗng. */

/** `showFields` tắt ở form, vì lỗi từng trường đã nằm cạnh ô nhập. */
export function ErrorBox({ error, onRetry, showFields = true }) {
  // Các lỗi khác đã đủ rõ ở message, chỉ lỗi tham số mới cần nói sai ở đâu.
  const fields = showFields && error.code === "invalid_input" ? Object.entries(error.fields) : [];
  return (
    <div className="notice notice-error" role="alert">
      <p>
        <strong>{error.message}</strong>
      </p>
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
      {onRetry && (
        <button type="button" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Empty({ children }) {
  return <div className="notice">{children}</div>;
}

/** Vẽ `children(data)` khi có dữ liệu, nếu không thì hiện đúng trạng thái. */
export function AsyncView({ query, children }) {
  if (query.error) return <ErrorBox error={query.error} onRetry={query.reload} />;
  if (!query.data) {
    return (
      <p className="loading" role="status">
        Đang tải…
      </p>
    );
  }
  return (
    <div className={query.loading ? "stale" : undefined} aria-busy={query.loading}>
      {children(query.data)}
    </div>
  );
}
