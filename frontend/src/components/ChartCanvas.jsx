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
Chart.defaults.color = "#53657d";
Chart.defaults.animation = false;
Chart.defaults.locale = "vi-VN";

export const axis = (title, options = {}) => ({
  type: "linear",
  title: { display: true, text: title },
  grid: { color: "#e5edf6" },
  border: { color: "#b9c9dc" },
  ...options,
});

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
