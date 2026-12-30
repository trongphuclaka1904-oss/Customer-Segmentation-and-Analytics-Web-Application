import { Maximize, Minus, Plus } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";

import { FEATURES, segmentColor, segmentLabel } from "../lib/domain.js";
import { formatNumber } from "../lib/format.js";
import { layoutStars, nearestStar, starScale } from "../lib/galaxy.js";
import { useSize } from "../lib/useSize.js";
import { MAX_ZOOM, useZoom } from "../lib/useZoom.js";
import { segmentPath, SegmentMark } from "./common.jsx";

const ARROWS = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] };

/** Quầng sáng và lõi sao của một cụm. Lõi sáng ở giữa nhưng phần lớn vẫn đúng màu cụm. */
function SegmentGradients({ id }) {
  const color = segmentColor(id);
  return (
    <>
      <radialGradient id={`halo-${id}`}>
        <stop offset="0" stopColor={color} stopOpacity="0.2" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`star-${id}`}>
        <stop offset="0" stopColor={`color-mix(in srgb, ${color} 35%, white)`} />
        <stop offset="0.6" stopColor={color} />
      </radialGradient>
    </>
  );
}

/** Đặt hình bán kính 5 đơn vị vào chỗ của ngôi sao. --star-scale do bản đồ đổi khi phóng to. */
const place = ({ x, y, radius }) =>
  `translate(${x}px, ${y}px) scale(calc(${radius / 5} * var(--star-scale)))`;

/** Khi đang xem một cụm thì chỉ sao của cụm đó sáng và bấm được. */
const isActive = (star, focusedId) => focusedId === null || star.segment_id === focusedId;

/** Tách riêng để không phải vẽ lại hàng trăm sao mỗi khi kéo hoặc rê chuột. */
const StarField = memo(function StarField({ segments, stars, focusedId }) {
  const fade = (star) => (isActive(star, focusedId) ? undefined : "faded");
  return (
    <>
      <defs>
        {segments.map((item) => (
          <SegmentGradients key={item.segment_id} id={item.segment_id} />
        ))}
      </defs>
      {/* Vẽ hết quầng sáng trước, để không quầng nào phủ lên lõi của sao khác. */}
      <g className="galaxy-halos">
        {stars.map((star) => (
          <circle
            key={star.customer_id}
            className={fade(star)}
            r="25"
            fill={`url(#halo-${star.segment_id})`}
            style={{ transform: place(star) }}
          />
        ))}
      </g>
      <g className="galaxy-stars">
        {stars.map((star) => (
          // Hình của cụm nằm trong khung 12 x 12, tâm ở (6, 6).
          <g
            key={star.customer_id}
            className={fade(star)}
            data-customer={star.customer_id}
            fill={`url(#star-${star.segment_id})`}
            style={{ transform: `${place(star)} translate(-6px, -6px)` }}
          >
            {segmentPath(star.segment_id)}
          </g>
        ))}
      </g>
    </>
  );
});

/** Thông tin nhanh cạnh ngôi sao. Bảng bên phải đã có đủ nên trình đọc màn hình bỏ qua phần này. */
function StarTooltip({ star, name, x, y, width, height }) {
  const top = FEATURES.find(({ key }) => key === star.top_feature);
  const side = x > width / 2 ? { right: width - x + 20 } : { left: x + 20 };
  return (
    <div
      className="star-tooltip"
      aria-hidden="true"
      style={{ ...side, top: Math.max(72, Math.min(height - 72, y)) }}
    >
      <strong>Khách {star.customer_id}</strong>
      <span>
        <SegmentMark id={star.segment_id} /> {segmentLabel(star.segment_id, name)}
      </span>
      <span>Tổng chi {formatNumber(star.total_spend)}</span>
      {top && <span>Nhiều nhất: {top.label}</span>}
    </div>
  );
}

function ZoomControls({ k, commands }) {
  const actions = [
    ["Phóng to", Plus, () => commands.zoomBy(2), k >= MAX_ZOOM],
    ["Thu nhỏ", Minus, () => commands.zoomBy(0.5), k <= 1],
    ["Xem toàn cảnh", Maximize, commands.reset, k <= 1],
  ];
  return (
    <div className="galaxy-controls">
      {actions.map(([label, Icon, run, disabled]) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label}
          disabled={disabled}
          onClick={run}
        >
          <Icon size={20} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/**
 * Mỗi khách là một ngôi sao: vị trí theo PCA, màu và hình theo cụm, cỡ theo tổng chi.
 * `flight` đổi giá trị thì bản đồ bay tới khách đang chọn, để trống thì đứng yên.
 */
export function GalaxyMap({
  segments, points, label, focusedId, selectedId, flight, onSelect,
}) {
  const [frame, { width, height }] = useSize();
  const [sky, view, commands] = useZoom(width, height);
  const [hoveredId, setHoveredId] = useState(null);
  const stars = useMemo(
    () => (width > 0 ? layoutStars(points, width, height) : []),
    [points, width, height],
  );
  const selected = stars.find((star) => star.customer_id === selectedId);
  const pointed = stars.find((star) => star.customer_id === hoveredId) ?? selected;

  useEffect(() => {
    if (selected && flight) commands.flyTo(selected.x, selected.y);
  }, [commands, selected, flight]);

  function starAt(event) {
    const box = sky.current.getBoundingClientRect();
    const [x, y] = view.invert([event.clientX - box.left, event.clientY - box.top]);
    const active = stars.filter((star) => isActive(star, focusedId));
    return nearestStar(active, x, y, view.k)?.customer_id ?? null;
  }

  function hover(event) {
    const dragging = event.buttons !== 0;
    setHoveredId(event.pointerType === "touch" || dragging ? null : starAt(event));
  }

  function pan(event) {
    const step = ARROWS[event.key];
    if (!step || view.k === 1) return;
    event.preventDefault();
    commands.panBy(...step);
  }

  const onScreen = (star) => {
    const [x, y] = view.apply([star.x, star.y]);
    return { x, y, visible: x >= 0 && x <= width && y >= 0 && y <= height };
  };
  const pointedAt = pointed && onScreen(pointed);
  const selectedAt = selected && onScreen(selected);
  const zoomed = view.k > 1;

  return (
    <div
      className="galaxy"
      ref={frame}
      role="group"
      aria-label="Bản đồ sao. Khi đã phóng to, dùng phím mũi tên để di chuyển."
      tabIndex={0}
      onKeyDown={pan}
    >
      <svg
        ref={sky}
        width={width}
        height={height}
        role="img"
        aria-label={label}
        style={{
          cursor: hoveredId !== null ? "pointer" : zoomed ? "grab" : undefined,
          touchAction: zoomed ? "none" : "pan-y",
        }}
        onPointerMove={hover}
        onPointerLeave={() => setHoveredId(null)}
        onClick={(event) => onSelect(starAt(event))}
      >
        <g transform={view} style={{ "--star-scale": starScale(view.k) }}>
          <StarField segments={segments} stars={stars} focusedId={focusedId} />
        </g>
        {selectedAt && (
          <circle
            className="galaxy-ring"
            cx={selectedAt.x}
            cy={selectedAt.y}
            r={selected.radius * view.k * starScale(view.k) + 6}
          />
        )}
      </svg>
      {pointedAt?.visible && (
        <StarTooltip
          star={pointed}
          name={segments.find((item) => item.segment_id === pointed.segment_id)?.name}
          x={pointedAt.x}
          y={pointedAt.y}
          width={width}
          height={height}
        />
      )}
      <ZoomControls k={view.k} commands={commands} />
    </div>
  );
}
