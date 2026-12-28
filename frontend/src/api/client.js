// Nơi duy nhất trong frontend gọi HTTP.

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

/** Lỗi theo dạng chung của backend: code, message, fields. */
export class ApiError extends Error {
  constructor(status, { code, message, fields } = {}) {
    super(message ?? "Yêu cầu thất bại.");
    this.status = status;
    this.code = code ?? "unknown";
    this.fields = fields ?? {};
  }
}

async function request(path, options) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0, { code: "network", message: "Không kết nối được máy chủ API." });
  }
  const body = await response.json().catch(() => undefined);
  if (!response.ok) throw new ApiError(response.status, body);
  return body;
}

export const getReady = (signal) => request("/ready", { signal });
