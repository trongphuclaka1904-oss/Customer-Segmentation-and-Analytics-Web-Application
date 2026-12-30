import { SlidersHorizontal } from "lucide-react";
import { Link } from "react-router";

import { getCustomer } from "../api/client.js";
import { segmentColor } from "../lib/domain.js";
import { useApi } from "../lib/useApi.js";
import { CloseButton, SegmentTag } from "./common.jsx";
import { CustomerFacts, Fit } from "./customer.jsx";
import { SpendingDna } from "./SpendingDna.jsx";
import { AsyncView } from "./status.jsx";

function Assigned({ customer }) {
  const { segment_id: id, segment_name: name } = customer.assignment;
  const { segment_median: segment, overall_median: overall } = customer.comparison;
  return (
    <>
      <SegmentTag id={id} name={name} />
      <Fit customer={customer} />
      <h3>Spending DNA</h3>
      <SpendingDna
        label="Khách này"
        values={customer}
        reference={segment}
        baseline={overall}
        color={segmentColor(id)}
      />
    </>
  );
}

/** Hồ sơ tóm tắt của ngôi sao đang chọn, đọc theo cùng phiên bản mô hình với bản đồ. */
export function CustomerPanel({ id, version, onClose }) {
  const query = useApi((signal) => getCustomer(id, version, signal), [id, version]);
  return (
    <>
      <CloseButton onClick={onClose} />
      <AsyncView query={query}>
        {(customer) => (
          <>
            <h2>Khách {customer.id}</h2>
            {customer.assignment ? (
              <Assigned customer={customer} />
            ) : (
              <p>
                Khách này chưa được gán cụm trong phiên bản {version}, nên chưa có ngôi sao trên bản
                đồ.
              </p>
            )}
            <CustomerFacts customer={customer} />
            <Link className="button" to={`/customers/${customer.id}`}>
              Mở trang chi tiết
            </Link>
            <Link className="button" to={`/galaxy/what-if?customer=${customer.id}`}>
              <SlidersHorizontal size={18} aria-hidden="true" />
              Thử đổi mức chi
            </Link>
          </>
        )}
      </AsyncView>
    </>
  );
}
