import { useMemo } from "react";

import { segmentColor } from "../lib/domain.js";
import { layoutStars } from "../lib/galaxy.js";
import { useSize } from "../lib/useSize.js";
import { segmentPath } from "./common.jsx";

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

/** Mỗi khách là một ngôi sao: vị trí theo PCA, màu và hình theo cụm, cỡ theo tổng chi. */
export function GalaxyMap({ segments, points, label }) {
  const [frame, { width, height }] = useSize();
  const stars = useMemo(
    () => (width > 0 ? layoutStars(points, width, height) : []),
    [points, width, height],
  );
  return (
    <div className="galaxy" ref={frame}>
      <svg width={width} height={height} role="img" aria-label={label}>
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
              cx={star.x}
              cy={star.y}
              r={star.radius * 5}
              fill={`url(#halo-${star.segment_id})`}
            />
          ))}
        </g>
        <g className="galaxy-stars">
          {stars.map((star) => (
            // Hình của cụm nằm trong khung 12 x 12, tâm ở (6, 6) và bán kính khoảng 5.
            <g
              key={star.customer_id}
              data-customer={star.customer_id}
              transform={`translate(${star.x} ${star.y}) scale(${star.radius / 5}) translate(-6 -6)`}
              fill={`url(#star-${star.segment_id})`}
            >
              {segmentPath(star.segment_id)}
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
