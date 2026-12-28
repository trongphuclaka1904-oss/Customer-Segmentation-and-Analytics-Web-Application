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
Chart.defaults.font.family = 'system-ui, "Segoe UI", sans-serif';
Chart.defaults.color = "#5b6673";
Chart.defaults.animation = false;
Chart.defaults.locale = "vi-VN";

/** Trục mảnh, lưới nhạt để dữ liệu là phần nổi bật nhất. */
export const axis = (title, options = {}) => ({
  type: "linear",
  title: { display: true, text: title },
  grid: { color: "#e7e9ec" },
  border: { color: "#c2c7cd" },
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
