import { useEffect, useState } from "react";

import { getReady } from "./api/client.js";

// Trang tạm để kiểm tra kết nối. Các màn hình thật được thêm ở bước 2.
export default function App() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    getReady(controller.signal)
      .then((data) => setState({ status: "ready", data }))
      .catch((error) => {
        if (error.name !== "AbortError") setState({ status: "error", error });
      });
    return () => controller.abort();
  }, [attempt]);

  return (
    <main>
      <h1>Phân nhóm khách hàng bán sỉ</h1>
      <p role="status">
        {state.status === "loading" && "Đang kiểm tra hệ thống…"}
        {state.status === "ready" && `Sẵn sàng. Phiên bản mô hình: ${state.data.model_version}`}
        {state.status === "error" && state.error.message}
      </p>
      {state.status === "error" && (
        <button type="button" onClick={() => setAttempt((count) => count + 1)}>
          Thử lại
        </button>
      )}
    </main>
  );
}
