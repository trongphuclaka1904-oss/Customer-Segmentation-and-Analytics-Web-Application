// Nơi duy nhất trong frontend gọi HTTP.

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

/** Lỗi theo dạng chung của backend: code, message, fields. status = 0 khi mất kết nối. */
export class ApiError extends Error {
  constructor(status, { code, message, fields } = {}) {
    super(message ?? "Yêu cầu thất bại.");
    this.status = status;
    this.code = code ?? "unknown";
    this.fields = fields ?? {};
  }
}

function buildUrl(path, params = {}) {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") query.set(name, value);
  }
  const text = query.toString();
  return `${BASE_URL}${path}${text ? `?${text}` : ""}`;
}

async function send(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError(0, { code: "network", message: "Không kết nối được máy chủ API." });
  }
  if (!response.ok) {
    throw new ApiError(response.status, await response.json().catch(() => undefined));
  }
  return response;
}

const request = async (url, options) => (await send(url, options)).json();

const get = (path, params, signal) => request(buildUrl(path, params), { signal });

const post = (path, body, { key, params, signal } = {}) =>
  request(buildUrl(path, params), {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", ...(key && { "Idempotency-Key": key }) },
    body: JSON.stringify(body),
  });

export const getCustomers = (params, signal) => get("/customers", params, signal);
export const getCustomer = (id, version, signal) =>
  get(`/customers/${encodeURIComponent(id)}`, { model_version: version }, signal);
export const getSimilarCustomers = (id, version, signal) =>
  get(`/customers/${encodeURIComponent(id)}/similar`, { model_version: version }, signal);
export const getSummary = (version, signal) =>
  get("/segments/summary", { model_version: version }, signal);
export const getVisualization = (version, signal) =>
  get("/segments/visualization", { model_version: version }, signal);
/** Thử chia lại thành k nhóm, máy chủ không lưu gì. */
export const exploreSegments = (k, version, signal) =>
  get("/segments/explore", { k, model_version: version }, signal);
export const getHistory = (params, signal) => get("/cluster-history", params, signal);
export const getModelVersions = (signal) => get("/model-versions", {}, signal);
export const exportCustomers = async (params) =>
  (await send(buildUrl("/customers/export", params))).blob();

export const createCustomer = (body, key) => post("/customers", body, { key });
export const assignCustomer = (customerId, key) =>
  post("/cluster", { customer_id: customerId }, { key });
/** Thử gán sáu khoản chi, máy chủ không lưu gì. */
export const previewCluster = (spend, version, signal) =>
  post("/cluster/preview", spend, { params: { model_version: version }, signal });
