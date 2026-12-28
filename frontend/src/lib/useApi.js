import { useCallback, useEffect, useMemo, useState } from "react";

/**
 * Gọi API khi `deps` đổi. Trong lúc tải lại vẫn giữ dữ liệu cũ để màn hình không nhấp nháy.
 * `load` nhận AbortSignal, yêu cầu cũ bị hủy nên không thể ghi đè kết quả mới hơn.
 */
export function useApi(load, deps) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true }));
    load(controller.signal)
      .then((data) => setState({ data, error: null, loading: false }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        setState({ data: null, error, loading: false });
      });
    return () => controller.abort();
    // `load` là hàm tạo mới mỗi lần vẽ, nên chỉ theo dõi các giá trị nó phụ thuộc.
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return useMemo(() => ({ ...state, reload }), [state, reload]);
}
