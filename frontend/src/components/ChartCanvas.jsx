import {
  Chart,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
} from "chart.js";
import { useEffect, useRef } from "react";

Chart.register(
  LinearScale, LineController, LineElement, PointElement, ScatterController, Tooltip,
);
Chart.defaults.font.family = '"Be Vietnam Pro", system-ui, sans-serif';
Chart.defaults.font.size = 13;
Chart.defaults.color = "#665b6b";
Chart.defaults.animation = false;
Chart.defaults.locale = "vi-VN";

/** Trục mảnh, lưới nhạt để dữ liệu là phần nổi bật nhất. */
export const axis = (title, options = {}) => ({
  type: "linear",
  title: { display: true, text: title },
  grid: { color: "#ece7ee" },
  border: { color: "#c9c0cd" },
  ...options,
});

/** Trình đọc màn hình không đọc được canvas, nên nơi dùng phải kèm bảng số liệu. */
export function ChartCanvas({ type, data, options, label, height = 420 }) {
  const canvas = useRef(null);
  useEffect(() => {
    const chart = new Chart(canvas.current, {
      type,
      data,
      options: { maintainAspectRatio: false, ...options },
    });
    return () => chart.destroy();
  }, [type, data, options]);
  return (
    <div className="chart" style={{ height }}>
      <canvas ref={canvas} role="img" aria-label={label} />
    </div>
  );
}
