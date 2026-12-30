import { useCallback, useLayoutEffect, useMemo, useState } from "react";

/**
 * Gọi API khi `deps` đổi. Trong lúc tải lại vẫn giữ dữ liệu cũ để màn hình không nhấp nháy.
 * `load` nhận AbortSignal, yêu cầu cũ bị hủy nên không thể ghi đè kết quả mới hơn.
 * Dùng useLayoutEffect để `loading` bật ngay khi `deps` đổi, không có lúc nào báo xong với dữ liệu cũ.
 */
export function useApi(load, deps) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ data: null, error: null, loading: true });

  useLayoutEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true }));
    load(controller.signal)
      .then((data) => ({ data, error: null }))
      .catch((error) => ({ data: null, error }))
      .then((result) => {
        // Dữ liệu có thể vừa về xong thì yêu cầu mới bị hủy, nên kiểm tra cả khi thành công.
        if (!controller.signal.aborted) setState({ ...result, loading: false });
      });
    return () => controller.abort();
    // `load` là hàm tạo mới mỗi lần vẽ, nên chỉ theo dõi các giá trị nó phụ thuộc.
  }, [...deps, attempt]);

  const reload = useCallback(() => setAttempt((count) => count + 1), []);
  return useMemo(() => ({ ...state, reload }), [state, reload]);
}
