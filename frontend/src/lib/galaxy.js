// Đưa tọa độ PCA lên bản đồ sao.

const RADIUS = { min: 2.5, typical: 5, max: 14 };

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return (sorted[Math.floor(middle)] + sorted[Math.ceil(middle) - 1]) / 2;
}

/**
 * Diện tích sao tỷ lệ với tổng chi, khách có tổng chi trung vị là cỡ vừa.
 * Giới hạn hai đầu để khách rất lớn không che sao khác và khách rất nhỏ vẫn nhìn thấy.
 */
export function starRadius(totalSpend, medianSpend) {
  const radius = RADIUS.typical * Math.sqrt(totalSpend / (medianSpend || 1));
  return Math.min(RADIUS.max, Math.max(RADIUS.min, radius));
}

/**
 * Đặt mọi khách vừa khung hình. Hai trục dùng chung một tỷ lệ và không dời riêng điểm nào,
 * nên khoảng cách trên màn hình luôn tỷ lệ với khoảng cách trong tọa độ PCA.
 */
export function layoutStars(points, width, height, padding = 32) {
  if (points.length === 0) return [];
  const range = (key) => {
    const values = points.map((point) => point[key]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    return { center: (low + high) / 2, span: high - low || 1 };
  };
  const horizontal = range("pc1");
  const vertical = range("pc2");
  const scale = Math.min(
    (width - 2 * padding) / horizontal.span,
    (height - 2 * padding) / vertical.span,
  );
  // Bản đồ hẹp hơn 800px thì sao nhỏ lại theo, để màn hình điện thoại không bị che kín.
  const shrink = Math.max(0.6, Math.min(1, width / 800));
  const medianSpend = median(points.map((point) => point.total_spend));
  return points.map((point) => ({
    ...point,
    x: width / 2 + (point.pc1 - horizontal.center) * scale,
    // Trục tung của SVG hướng xuống, còn PC2 hướng lên.
    y: height / 2 - (point.pc2 - vertical.center) * scale,
    radius: starRadius(point.total_spend, medianSpend) * shrink,
  }));
}
