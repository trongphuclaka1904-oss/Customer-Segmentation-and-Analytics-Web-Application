import { MAX_SPEND, trialLabel } from "./domain.js";

const RADIUS = { min: 2.5, typical: 5, max: 14 };
const CONTROLS_WIDTH = 56;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return (sorted[Math.floor(middle)] + sorted[Math.ceil(middle) - 1]) / 2;
}

export function starRadius(totalSpend, medianSpend) {
  const radius = RADIUS.typical * Math.sqrt(totalSpend / (medianSpend || 1));
  return Math.min(RADIUS.max, Math.max(RADIUS.min, radius));
}

export function starPlacer(points, width, height, padding = 32) {
  const range = (key) => {
    const values = points.map((point) => point[key]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    return { center: (low + high) / 2, span: high - low || 1 };
  };
  const horizontal = range("pc1");
  const vertical = range("pc2");
  const scale = Math.min(
    (width - CONTROLS_WIDTH - 2 * padding) / horizontal.span,
    (height - 2 * padding) / vertical.span,
  );
  const shrink = Math.max(0.6, Math.min(1, width / 800));
  const medianSpend = median(points.map((point) => point.total_spend));
  return (point) => ({
    ...point,
    x: (width - CONTROLS_WIDTH) / 2 + (point.pc1 - horizontal.center) * scale,
    y: height / 2 - (point.pc2 - vertical.center) * scale,
    radius: starRadius(point.total_spend, medianSpend) * shrink,
  });
}

export const layoutStars = (points, width, height) =>
  points.map(starPlacer(points, width, height));

export function withTrial(points, trial) {
  const groups = new Map(trial.points.map((point) => [point.customer_id, point.segment_id]));
  return {
    segments: trial.segments.map((item) => ({ ...item, name: trialLabel(item.segment_id) })),
    points: points
      .filter((point) => groups.has(point.customer_id))
      .map((point) => ({ ...point, segment_id: groups.get(point.customer_id) })),
  };
}

export const TRIAL_K = [2, 3, 4, 5];
export const parseTrialK = (text) => TRIAL_K.find((k) => `${k}` === text) ?? null;

export function keepInside(star, width, height, margin = 24) {
  const x = Math.min(width - CONTROLS_WIDTH - margin, Math.max(margin, star.x));
  const y = Math.min(height - margin, Math.max(margin, star.y));
  return { ...star, x, y, outside: x !== star.x || y !== star.y };
}

export const starScale = (k) => 1 / Math.sqrt(k);

export function nearestStar(stars, x, y, k, reach = 22) {
  let nearest;
  let best = Infinity;
  for (const star of stars) {
    const distance = Math.hypot(star.x - x, star.y - y);
    if (distance < best && distance <= Math.max(reach / k, star.radius * starScale(k))) {
      nearest = star;
      best = distance;
    }
  }
  return nearest;
}

export const DNA_LIMIT = 4;

export function dnaLevel(value, baseline) {
  if (value === baseline) return 0;
  return Math.max(-DNA_LIMIT, Math.min(DNA_LIMIT, Math.log2(value / baseline)));
}

export function spendAt(level, baseline) {
  if (level <= -DNA_LIMIT) return 0;
  return Math.min(MAX_SPEND, Math.round(baseline * 2 ** level));
}
