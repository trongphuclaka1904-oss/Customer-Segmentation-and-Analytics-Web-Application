import { Link } from "react-router";

import { FEATURES } from "../lib/domain.js";
import { formatNumber, formatRatio } from "../lib/format.js";
import { SegmentTag } from "./common.jsx";
import { FeatureIcon } from "./icons.jsx";

const LOW = [227, 128, 124];
const MIDDLE = [239, 239, 239];
const HIGH = [109, 167, 236];

/** Màu theo log2 của tỷ lệ, để gấp đôi và bằng một nửa đậm như nhau. Đậm nhất từ 4 lần trở lên. */
function ratioColor(ratio) {
  const level = Math.max(-1, Math.min(1, Math.log2(ratio) / 2));
  const pole = level < 0 ? LOW : HIGH;
  const channels = MIDDLE.map((from, i) => Math.round(from + (pole[i] - from) * Math.abs(level)));
  return `rgb(${channels.join(" ")})`;
}

export function Heatmap({ segments, overall }) {
  return (
    <>
      <div className="table-scroll">
        <table className="heatmap">
          <thead>
            <tr>
              <th scope="col">Cụm</th>
              {FEATURES.map(({ key, label }) => (
                <th key={key} scope="col">
                  <FeatureIcon name={key} />
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {segments.map((item) => (
              <tr key={item.segment_id}>
                <th scope="row">
                  <Link to={`/customers?segment_id=${item.segment_id}`}>
                    <SegmentTag id={item.segment_id} name={item.name} />
                  </Link>
                </th>
                {FEATURES.map(({ key }) => {
                  const value = item.median_spend?.[key];
                  // Mặt bằng chung bằng 0 thì không có tỷ lệ, chỉ hiện số tiền.
                  const ratio = value !== undefined && overall[key] > 0 ? value / overall[key] : null;
                  return (
                    <td key={key} style={ratio === null ? undefined : { background: ratioColor(ratio) }}>
                      <strong>{ratio === null ? "–" : formatRatio(ratio)}</strong>
                      <small>{formatNumber(value)}</small>
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="baseline">
              <th scope="row">Mặt bằng chung</th>
              {FEATURES.map(({ key }) => (
                <td key={key}>
                  <strong>{formatRatio(1)}</strong>
                  <small>{formatNumber(overall[key])}</small>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="scale" aria-hidden="true">
        Thấp hơn (×0,25)
        <span
          style={{
            background: `linear-gradient(90deg, ${ratioColor(0.25)}, ${ratioColor(1)}, ${ratioColor(4)})`,
          }}
        />
        Cao hơn (×4)
      </p>
    </>
  );
}
