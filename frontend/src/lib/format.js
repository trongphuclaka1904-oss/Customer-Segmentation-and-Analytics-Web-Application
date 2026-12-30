import { MAX_SPEND } from "./domain.js";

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

/** Kiểm tra số tiền trong ô nhập: {amount, error}, đúng một trong hai là null. */
export function readSpend(text) {
  const amount = parseSpend(text);
  if (text.trim() === "") return { amount: null, error: "Hãy nhập số tiền, nhập 0 nếu không mua." };
  if (amount === null) {
    return { amount, error: "Phải là số nguyên từ 0 trở lên, ví dụ 1200." };
  }
  if (amount > MAX_SPEND) {
    return { amount: null, error: `Không được vượt quá ${formatNumber(MAX_SPEND)}.` };
  }
  return { amount, error: null };
}

/** Mã khách trên địa chỉ trang, null khi bỏ trống hoặc không phải số. */
export const parseCustomerId = (text) => (/^\d{1,15}$/.test(text ?? "") ? Number(text) : null);
