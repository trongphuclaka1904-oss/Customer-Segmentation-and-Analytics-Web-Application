import { segmentLabel } from "../lib/domain.js";
import { formatDecimal } from "../lib/format.js";
import { SegmentMark } from "./common.jsx";
import { ErrorBox } from "./status.jsx";

/**
 * Những khách chi giống nhất, bấm vào để chuyển sang khách đó.
 * `items` là null khi chưa có kết quả. `onLink` để trống khi khách này không có ngôi sao để nối.
 */
export function SimilarCustomers({ items, error, onRetry, linked, onLink, onFind }) {
  return (
    <section className="similar">
      <h3>Khách chi giống nhất</h3>
      {error && <ErrorBox error={error} onRetry={onRetry} />}
      {!error && items === null && <p role="status">Đang tìm…</p>}
      {items?.length === 0 && <p>Chưa có khách nào khác để so sánh.</p>}
      {items?.length > 0 && (
        <>
          <ul>
            {items.map(({ customer_id: id, segment_id: segmentId, segment_name: name, distance }) => (
              <li key={id}>
                <button type="button" onClick={() => onFind(id)}>
                  <SegmentMark id={segmentId} />
                  <span className="visually-hidden">Khách</span> {id}
                  <span className="visually-hidden">, {segmentLabel(segmentId, name)}, cách</span>{" "}
                  <span className="hint">{formatDecimal(distance)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">
            So trên sáu khoản chi, không theo vị trí trên bản đồ. Số càng nhỏ càng giống.
          </p>
          {onLink && (
            <label className="check">
              <input
                type="checkbox"
                checked={linked}
                onChange={(event) => onLink(event.target.checked)}
              />
              Nối trên bản đồ
            </label>
          )}
        </>
      )}
    </section>
  );
}
