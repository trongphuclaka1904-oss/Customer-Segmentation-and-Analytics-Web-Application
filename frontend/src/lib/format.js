const integer = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 1 });
const dateTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "medium" });

const orDash = (format) => (value) => (value === null || value === undefined ? "–" : format(value));

export const formatNumber = orDash((value) => integer.format(value));
export const formatDecimal = orDash((value) => decimal.format(value));
export const formatPercent = orDash((value) => percent.format(value));
/** API trả giờ UTC, ở đây đổi sang giờ của máy người dùng. */
export const formatTime = orDash((value) => dateTime.format(new Date(value)));
export const formatRatio = (value) => `×${decimal.format(value)}`;

/**
 * Đọc số tiền người dùng gõ. Nhận "1200", "1.200", "1 200"; trả về null nếu không phải số nguyên.
 * "1.5" bị từ chối thay vì âm thầm hiểu thành 15.
 */
export function parseSpend(text) {
  const value = text.trim();
  if (/^\d+$/.test(value)) return Number(value);
  if (/^\d{1,3}([.,\s]\d{3})+$/.test(value)) return Number(value.replace(/[.,\s]/g, ""));
  return null;
}
