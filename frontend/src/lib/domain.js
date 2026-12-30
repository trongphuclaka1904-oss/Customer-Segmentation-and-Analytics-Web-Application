// Tên gọi và quy ước hiển thị dùng chung.

/** Sáu nhóm hàng, cùng thứ tự với FEATURES trong ml/feature_schema.py. */
export const FEATURES = [
  { key: "fresh", label: "Đồ tươi" },
  { key: "milk", label: "Sữa" },
  { key: "grocery", label: "Tạp hóa" },
  { key: "frozen", label: "Đông lạnh" },
  { key: "detergents_paper", label: "Tẩy rửa và giấy" },
  { key: "delicassen", label: "Thực phẩm chế biến" },
];

export const MAX_SPEND = 2_147_483_647;

// Ý nghĩa mã theo mô tả của UCI Wholesale Customers.
export const CHANNELS = { 1: "Nhà hàng, khách sạn", 2: "Bán lẻ" };
export const REGIONS = { 1: "Lisbon", 2: "Porto", 3: "Vùng khác" };

// Năm màu đầu đã kiểm tra với người mù màu, cả trên nền tối của Galaxy. Hai màu thứ tư và thứ năm
// hơi nhạt trên nền trắng, nên từ cụm thứ tư phải dựa thêm vào hình dạng và tên.
const COLORS = [
  "#0072b2", "#d55e00", "#009e73", "#e07bb8", "#c9a800", "#4d4d4d", "#b0366b", "#5b8db8",
];
const SHAPES = ["circle", "triangle", "rect", "rectRot", "cross"];

/** Màu gắn với mã cụm, không đổi theo bộ lọc hay thứ hạng. */
export const segmentColor = (id) => COLORS[id % COLORS.length];
export const segmentShape = (id) => SHAPES[id % SHAPES.length];
export const segmentLabel = (id, name) => name || `Cụm ${id}`;
/** Nhóm khi thử đổi K gọi bằng chữ cái, để không nhầm với mã cụm chính thức. */
export const trialLabel = (id) => `Nhóm thử ${String.fromCharCode(65 + id)}`;

/**
 * So từng nhóm hàng với mặt bằng chung, trả về các nhóm chênh rõ rệt nhất.
 * Dùng để trả lời "cụm này (khách này) khác ở điểm nào".
 */
export function compareSpend(values, baseline) {
  const ratios = FEATURES.filter(({ key }) => baseline[key] > 0).map(({ key, label }) => ({
    key,
    label,
    ratio: values[key] / baseline[key],
  }));
  return {
    higher: ratios.filter((item) => item.ratio >= 1.25).sort((a, b) => b.ratio - a.ratio),
    lower: ratios.filter((item) => item.ratio <= 0.8).sort((a, b) => a.ratio - b.ratio),
  };
}
