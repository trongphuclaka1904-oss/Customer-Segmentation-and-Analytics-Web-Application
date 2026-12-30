import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { segmentColor, segmentLabel } from "../lib/domain.js";
import { formatNumber } from "../lib/format.js";
import { CloseButton, SegmentFacts, SegmentMark } from "./common.jsx";
import { SpendingDna } from "./SpendingDna.jsx";

/** Chân dung của cụm đang xem trên Galaxy. `trial` là nhóm đang thử, chưa có danh sách khách. */
export function SegmentPanel({ segment, overallMedian, trial, onClose }) {
  const { segment_id: id, name, description, count } = segment;
  return (
    <>
      <CloseButton onClick={onClose} />
      <h2>
        <SegmentMark id={id} /> {segmentLabel(id, name)}
      </h2>
      {description && <p>{description}</p>}
      <SegmentFacts segment={segment} />
      {segment.median_spend && (
        <>
          <h3>Spending DNA</h3>
          <SpendingDna
            label="Trung vị cụm"
            values={segment.median_spend}
            baseline={overallMedian}
            color={segmentColor(id)}
          />
        </>
      )}
      {!trial && (
        <Link className="button" to={`/customers?segment_id=${id}`}>
          Xem {formatNumber(count)} khách
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      )}
    </>
  );
}
