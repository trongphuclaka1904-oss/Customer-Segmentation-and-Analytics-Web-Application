import { Maximize, Minus, Plus } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";

import { FEATURES, segmentColor, segmentLabel } from "../lib/domain.js";
import { formatNumber } from "../lib/format.js";
import { keepInside, nearestStar, starPlacer, starScale } from "../lib/galaxy.js";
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

/**
 * Thông tin nhanh cạnh ngôi sao. Bảng bên phải đã có đủ nên trình đọc màn hình bỏ qua phần này.
 * `docked` đưa thông tin lên góc phía đối diện, để không che các khách đang được nối.
 */
function StarTooltip({ star, name, x, y, width, height, docked }) {
  const top = FEATURES.find(({ key }) => key === star.top_feature);
  const right = x > width / 2;
  const beside = {
    [right ? "right" : "left"]: (right ? width - x : x) + 20,
    top: Math.max(72, Math.min(height - 72, y)),
  };
  const corner = { [right ? "left" : "right"]: 12, top: 12, transform: "none" };
  return (
    <div className="star-tooltip" aria-hidden="true" style={docked ? corner : beside}>
      <strong>Khách {star.customer_id}</strong>
      <span>
        <SegmentMark id={star.segment_id} /> {segmentLabel(star.segment_id, name)}
      </span>
      <span>Tổng chi {formatNumber(star.total_spend)}</span>
      {top && <span>Nhiều nhất: {top.label}</span>}
    </div>
  );
}

/**
 * Khách giả định. Viền đứt và nhãn đi kèm để không nhầm với khách thật.
 * Phần dời chỗ tách khỏi phần co giãn, nên ngôi sao trượt tới chỗ mới mà không trễ khi phóng to.
 */
function GhostStar({ star, name, k, width, height }) {
  const radius = star.radius * k * starScale(k);
  const ring = radius + 9;
  const anchor = star.x < width / 3 ? "start" : star.x > (width * 2) / 3 ? "end" : "middle";
  return (
    <g className="ghost" style={{ transform: `translate(${star.x}px, ${star.y}px)` }}>
      <g transform={`scale(${1 / k})`}>
        <circle className="ghost-ring" r={ring} />
        <g
          transform={`scale(${radius / 5}) translate(-6 -6)`}
          fill={`url(#star-${star.segment_id})`}
        >
          {segmentPath(star.segment_id)}
        </g>
        <text y={star.y > height - 56 ? -ring - 10 : ring + 18} textAnchor={anchor}>
          Giả định · {segmentLabel(star.segment_id, name)}
          {star.outside && " (ngoài bản đồ)"}
        </text>
      </g>
    </g>
  );
}

/** Nối khách đang chọn với các khách giống nhất. Đường dừng ở mép vòng tròn để không che sao. */
function Links({ from, to }) {
  return (
    <g className="galaxy-links">
      {to.map(({ id, x, y, ring }) => {
        const [dx, dy] = [x - from.x, y - from.y];
        const length = Math.hypot(dx, dy);
        const [start, end] = [from.ring / length, 1 - ring / length];
        return (
          <g key={id} data-link={id}>
            {length > from.ring + ring && (
              <line
                x1={from.x + dx * start}
                y1={from.y + dy * start}
                x2={from.x + dx * end}
                y2={from.y + dy * end}
              />
            )}
            <circle cx={x} cy={y} r={ring} />
          </g>
        );
      })}
    </g>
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
 * `links` là mã các khách được nối với khách đang chọn.
 * `ghost` là khách giả định, chỉ được vẽ thêm chứ không làm các sao khác dời chỗ.
 */
export function GalaxyMap({
  segments, points, label, focusedId = null, selectedId, flight, links = [], ghost, onSelect,
}) {
  const [frame, { width, height }] = useSize();
  const [sky, view, commands] = useZoom(width, height);
  const [hoveredId, setHoveredId] = useState(null);
  const placer = useMemo(() => starPlacer(points, width, height), [points, width, height]);
  const stars = useMemo(() => (width > 0 ? points.map(placer) : []), [points, placer, width]);
  const selected = stars.find((star) => star.customer_id === selectedId);
  // Khi có khách giả định thì chỉ hiện thông tin lúc rê chuột, để không che ngôi sao đang di chuyển.
  const pointed =
    stars.find((star) => star.customer_id === hoveredId) ?? (ghost ? undefined : selected);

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
    const ring = star.radius * view.k * starScale(view.k) + 6;
    return { id: star.customer_id, x, y, ring, visible: x >= 0 && x <= width && y >= 0 && y <= height };
  };
  const pointedAt = pointed && onScreen(pointed);
  const selectedAt = selected && onScreen(selected);
  const linked = selected ? stars.filter((star) => links.includes(star.customer_id)) : [];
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
          cursor: onSelect && hoveredId !== null ? "pointer" : zoomed ? "grab" : undefined,
          touchAction: zoomed ? "none" : "pan-y",
        }}
        onPointerMove={hover}
        onPointerLeave={() => setHoveredId(null)}
        onClick={(event) => onSelect?.(starAt(event))}
      >
        <g transform={view} style={{ "--star-scale": starScale(view.k) }}>
          <StarField segments={segments} stars={stars} focusedId={focusedId} />
          {ghost && width > 0 && (
            <GhostStar
              star={keepInside(placer(ghost), width, height)}
              name={ghost.segment_name}
              k={view.k}
              width={width}
              height={height}
            />
          )}
        </g>
        {linked.length > 0 && <Links from={selectedAt} to={linked.map(onScreen)} />}
        {selectedAt && (
          <circle className="galaxy-ring" cx={selectedAt.x} cy={selectedAt.y} r={selectedAt.ring} />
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
          docked={linked.length > 0 && pointed === selected}
        />
      )}
      <ZoomControls k={view.k} commands={commands} />
    </div>
  );
}
