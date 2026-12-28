import { useState } from "react";
import { Link, useSearchParams } from "react-router";

import { exportCustomers, getCustomers } from "../api/client.js";
import { AssignButton } from "../components/AssignButton.jsx";
import {
  PageHeader, Pagination, SegmentTag, Select, VersionSelect,
} from "../components/common.jsx";
import { AsyncView, Empty, ErrorBox } from "../components/status.jsx";
import { CHANNELS, FEATURES, REGIONS, segmentLabel } from "../lib/domain.js";
import { formatNumber } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

const FILTERS = ["segment_id", "channel", "region", "sort", "order"];
const COLUMNS = [...FEATURES, { key: "total_spend", label: "Tổng chi" }];

function SortHeader({ column, label, filters, onSort }) {
  const active = (filters.sort ?? "id") === column;
  const descending = active && filters.order === "desc";
  // Bấm lần đầu vào khoản chi thì xếp cao xuống thấp, vì thường cần xem khách chi nhiều nhất.
  const next = active ? !descending : column !== "id";
  return (
    <th
      scope="col"
      className={column === "id" ? undefined : "number"}
      aria-sort={active ? (descending ? "descending" : "ascending") : undefined}
    >
      <button
        type="button"
        className="sort"
        onClick={() => onSort({ sort: column, order: next ? "desc" : "asc" })}
      >
        {label}
        <span aria-hidden="true">{active ? (descending ? "\u00a0↓" : "\u00a0↑") : ""}</span>
      </button>
    </th>
  );
}

function ExportButton({ params, onError }) {
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    onError(null);
    try {
      const url = URL.createObjectURL(await exportCustomers(params));
      const link = document.createElement("a");
      link.href = url;
      link.download = "customers.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" disabled={busy} onClick={download}>
      {busy ? "Đang xuất…" : "Xuất CSV"}
    </button>
  );
}

export default function CustomersPage() {
  const { name, current, active, showAssigned } = useVersions();
  // Bộ lọc nằm trên địa chỉ trang, nên nút Quay lại và đường dẫn chia sẻ đều giữ được.
  const [search, setSearch] = useSearchParams();
  const [actionError, setActionError] = useState(null);
  const [message, setMessage] = useState("");

  const page = Number(search.get("page")) || 1;
  const filters = { model_version: name };
  for (const key of FILTERS) filters[key] = search.get(key) ?? undefined;
  const query = useApi((signal) => getCustomers({ ...filters, page }, signal), [name, `${search}`]);

  function update(changes) {
    const next = new URLSearchParams(search);
    for (const [key, value] of Object.entries({ page: "", ...changes })) {
      if (value === "") next.delete(key);
      else next.set(key, value);
    }
    setMessage("");
    setSearch(next);
  }

  function handleAssigned(result) {
    const segment = segmentLabel(result.segment_id, result.segment_name);
    setMessage(`Đã gán khách ${result.customer_id} vào ${segment}.`);
    showAssigned(result.model_version);
    query.reload();
  }

  const canAssign = active !== null && name === active.version;
  const options = (labels) =>
    Object.entries(labels).map(([value, label]) => (
      <option key={value} value={value}>
        {label}
      </option>
    ));

  return (
    <>
      <PageHeader title="Khách hàng">
        <ExportButton params={filters} onError={setActionError} />
      </PageHeader>
      <div className="filters" role="group" aria-label="Bộ lọc">
        {/* Mã cụm của phiên bản khác mang nghĩa khác, nên bỏ bộ lọc cụm khi đổi phiên bản. */}
        <VersionSelect onChange={() => update({ segment_id: "" })} />
        <Select
          label="Cụm"
          value={filters.segment_id ?? ""}
          onChange={(value) => update({ segment_id: value })}
        >
          <option value="">Tất cả</option>
          {current?.segments.map((item) => (
            <option key={item.segment_id} value={item.segment_id}>
              {segmentLabel(item.segment_id, item.name)}
            </option>
          ))}
        </Select>
        <Select
          label="Kênh"
          value={filters.channel ?? ""}
          onChange={(value) => update({ channel: value })}
        >
          <option value="">Tất cả</option>
          {options(CHANNELS)}
        </Select>
        <Select
          label="Vùng"
          value={filters.region ?? ""}
          onChange={(value) => update({ region: value })}
        >
          <option value="">Tất cả</option>
          {options(REGIONS)}
        </Select>
        <button type="button" disabled={`${search}` === ""} onClick={() => setSearch({})}>
          Xóa bộ lọc
        </button>
      </div>
      {actionError && <ErrorBox error={actionError} />}
      <p role="status" className="message">
        {message}
      </p>
      <AsyncView query={query}>
        {(data) =>
          data.total === 0 ? (
            <Empty>Không có khách nào khớp bộ lọc.</Empty>
          ) : (
            <>
              <div className="table-scroll panel">
                <table>
                  <caption>Chi tiêu theo đơn vị tiền tệ của nguồn. Bấm tên cột để sắp xếp.</caption>
                  <thead>
                    <tr>
                      <SortHeader column="id" label="Khách" filters={filters} onSort={update} />
                      <th scope="col">Cụm</th>
                      {COLUMNS.map(({ key, label }) => (
                        <SortHeader
                          key={key}
                          column={key}
                          label={label}
                          filters={filters}
                          onSort={update}
                        />
                      ))}
                      <th scope="col">Kênh</th>
                      <th scope="col">Vùng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <th scope="row">
                          <Link to={`/customers/${item.id}`}>Khách {item.id}</Link>
                        </th>
                        <td>
                          {item.assignment ? (
                            <SegmentTag
                              id={item.assignment.segment_id}
                              name={item.assignment.segment_name}
                            />
                          ) : (
                            <span className="unassigned">
                              Chưa gán
                              {canAssign && (
                                <AssignButton
                                  customerId={item.id}
                                  onDone={handleAssigned}
                                  onError={setActionError}
                                >
                                  Gán cụm
                                </AssignButton>
                              )}
                            </span>
                          )}
                        </td>
                        {COLUMNS.map(({ key }) => (
                          <td key={key} className="number">
                            {formatNumber(item[key])}
                          </td>
                        ))}
                        <td>{CHANNELS[item.channel] ?? "–"}</td>
                        <td>{REGIONS[item.region] ?? "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.page}
                pageSize={data.page_size}
                total={data.total}
                onChange={(value) => update({ page: value })}
              />
            </>
          )
        }
      </AsyncView>
    </>
  );
}
