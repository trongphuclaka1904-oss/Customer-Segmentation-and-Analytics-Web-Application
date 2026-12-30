import { FEATURES } from "../lib/domain.js";
import { formatNumber, formatRatio } from "../lib/format.js";
import { DNA_LIMIT, dnaLevel } from "../lib/galaxy.js";
import { FeatureIcon } from "./icons.jsx";

const RADIUS = 96;
/** Vòng trong cùng là ×1/4, không ghi nhãn vì hình của khách thường nằm đè lên đó. */
const RINGS = [[-2], [0, "×1"], [2, "×4"], [4, "×16"]];

/** Vị trí trên trục thứ `index`, trục đầu tiên hướng thẳng lên. */
function corner(index, distance) {
  const angle = (index / FEATURES.length) * 2 * Math.PI - Math.PI / 2;
  return [Math.cos(angle) * distance, Math.sin(angle) * distance];
}

const distanceOf = (level) => (RADIUS * (level + DNA_LIMIT)) / (2 * DNA_LIMIT);

const outline = (levelOf) =>
  FEATURES.map(({ key }, index) => corner(index, distanceOf(levelOf(key))).join()).join(" ");

/**
 * Hình dạng chi tiêu trên sáu trục, mỗi trục là tỷ lệ so với mặt bằng chung.
 * Dùng thang nhân, nên gấp bốn và bằng một phần tư cách vòng ×1 một đoạn như nhau.
 * `reference` là đường đối chiếu, có thể để trống.
 */
export function DnaChart({ label, description, values, reference, baseline, color }) {
  return (
    <figure className="dna">
      <svg
        viewBox="-126 -126 252 252"
        role="img"
        aria-label={`Biểu đồ Spending DNA. ${description}`}
      >
        {RINGS.map(([level]) => (
          <polygon
            key={level}
            className={level === 0 ? "dna-ring dna-average" : "dna-ring"}
            points={outline(() => level)}
          />
        ))}
        {FEATURES.map(({ key }, index) => {
          const [x, y] = corner(index, RADIUS);
          const [iconX, iconY] = corner(index, RADIUS + 18);
          return (
            <g key={key}>
              <line className="dna-ring" x2={x} y2={y} />
              <FeatureIcon name={key} size={20} x={iconX - 10} y={iconY - 10} />
            </g>
          );
        })}
        <polygon
          className="dna-shape"
          points={outline((key) => dnaLevel(values[key], baseline[key]))}
          fill={color}
          stroke={color}
        />
        {reference && (
          <polygon
            className="dna-reference"
            points={outline((key) => dnaLevel(reference[key], baseline[key]))}
          />
        )}
        {RINGS.map(([level, text]) => (
          <text key={level} x="5" y={4 - distanceOf(level)}>
            {text}
          </text>
        ))}
      </svg>
      <ul className="legend hint">
        <li>
          <span className="key key-bar" style={{ background: color }} /> {label}
        </li>
        {reference && (
          <li>
            <span className="key key-reference" /> Trung vị cụm
          </li>
        )}
        <li>
          <span className="key key-average" /> Mặt bằng chung
        </li>
      </ul>
    </figure>
  );
}

/** Biểu đồ kèm bảng số. */
export function SpendingDna(props) {
  const { values, baseline } = props;
  return (
    <>
      <DnaChart {...props} description="Số liệu nằm trong bảng ngay bên dưới." />
      <table className="dna-table">
        <thead>
          <tr>
            <th scope="col">Nhóm hàng</th>
            <th scope="col" className="number">
              Chi
            </th>
            <th scope="col" className="number">
              So với chung
            </th>
          </tr>
        </thead>
        <tbody>
          {FEATURES.map(({ key, label }) => (
            <tr key={key}>
              <th scope="row">
                <FeatureIcon name={key} />
                {label}
              </th>
              <td className="number">{formatNumber(values[key])}</td>
              <td className="number">
                {baseline[key] > 0 ? formatRatio(values[key] / baseline[key]) : "–"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
