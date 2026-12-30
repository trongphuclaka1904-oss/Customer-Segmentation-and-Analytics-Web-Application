import { Download, Search, X } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { exportCustomers, getCustomers } from "../api/client.js";
import { AssignButton } from "../components/AssignButton.jsx";
import {
  PageHeader, Pagination, SegmentMark, segmentStyle, SegmentTag, Select, SuccessMessage,
  VersionSelect,
} from "../components/common.jsx";
import { AsyncView, Empty, ErrorBox } from "../components/status.jsx";
import { CHANNELS, FEATURES, REGIONS, segmentLabel } from "../lib/domain.js";
import { formatNumber } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

const FILTERS = ["segment_id", "channel", "region", "sort", "order"];
const COLUMNS = [...FEATURES, { key: "total_spend", label: "Tổng chi" }];

const columnClass = (key) => (key === "total_spend" ? "number" : "number wide-only");

const describePlace = ({ channel, region }) =>
  [CHANNELS[channel], REGIONS[region]].filter(Boolean).join(" · ") || "Chưa rõ kênh, vùng";

function SortHeader({ column, label, className, filters, onSort }) {
  const active = (filters.sort ?? "id") === column;
  const descending = active && filters.order === "desc";
  const next = active ? !descending : column !== "id";
  return (
    <th
      scope="col"
      className={className}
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
      <Download size={18} aria-hidden="true" />
      {busy ? "Đang xuất…" : "Xuất CSV"}
    </button>
  );
}

function CustomerLookup({ returnState }) {
  const navigate = useNavigate();
  function submit(event) {
    event.preventDefault();
    navigate(`/customers/${Number(new FormData(event.target).get("id"))}`, { state: returnState });
  }
  return (
    <form className="lookup" role="search" onSubmit={submit}>
      <label className="field-inline">
        Tìm theo mã khách
        <input
          name="id"
          inputMode="numeric"
          pattern="[0-9]{1,15}"
          title="Mã khách chỉ gồm chữ số"
          placeholder="Ví dụ: 12"
          autoComplete="off"
          required
        />
      </label>
      <button type="submit">
        <Search size={18} aria-hidden="true" />
        Mở
      </button>
    </form>
  );
}

function SegmentFilter({ segments, value, onChange, children }) {
  return (
    <div className="pills" role="group" aria-label="Lọc theo cụm">
      <button type="button" aria-pressed={value === undefined} onClick={() => onChange("")}>
        Tất cả khách
      </button>
      {segments.map(({ segment_id: id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === `${id}`}
          style={segmentStyle(id)}
          onClick={() => onChange(id)}
        >
          <SegmentMark id={id} />
          {segmentLabel(id, name)}
        </button>
      ))}
      {children}
    </div>
  );
}

export default function CustomersPage() {
  const { name, current, active, showAssigned } = useVersions();
  const [search, setSearch] = useSearchParams();
  const returnState = { listFilters: search.toString(), version: name };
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
  const labelFilter = (key, label, labels) => (
    <Select
      label={label}
      value={filters[key] ?? ""}
      onChange={(value) => update({ [key]: value })}
    >
      <option value="">Tất cả</option>
      {Object.entries(labels).map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </Select>
  );

  return (
    <>
      <PageHeader title="Khách hàng" question="Ai thuộc nhóm nào, và họ chi bao nhiêu?">
        <ExportButton params={filters} onError={setActionError} />
      </PageHeader>
      <div className="panel filters">
        <SegmentFilter
          segments={current?.segments ?? []}
          value={filters.segment_id}
          onChange={(value) => update({ segment_id: value })}
        >
          {search.size > 0 && (
            <button type="button" className="quiet" onClick={() => setSearch({})}>
              <X size={18} aria-hidden="true" />
              Xóa bộ lọc
            </button>
          )}
        </SegmentFilter>
        <CustomerLookup returnState={returnState} />
        {labelFilter("channel", "Kênh", CHANNELS)}
        {labelFilter("region", "Vùng", REGIONS)}
        <VersionSelect onChange={() => update({ segment_id: "" })} />
      </div>
      {actionError && <ErrorBox error={actionError} />}
      <SuccessMessage>{message}</SuccessMessage>
      <AsyncView query={query}>
        {(data) =>
          data.total === 0 ? (
            <Empty>
              {search.size ? (
                <>
                  <p>Không có khách nào khớp bộ lọc.</p>
                  <button type="button" onClick={() => setSearch({})}>Xem tất cả khách hàng</button>
                </>
              ) : (
                <Link className="button" to="/customers/new">Thêm khách hàng đầu tiên</Link>
              )}
            </Empty>
          ) : (
            <>
              <div className="table-scroll panel">
                <table className="customers">
                  <caption>Bấm tên cột để sắp xếp. Chi tiêu theo đơn vị tiền tệ của nguồn.</caption>
                  <thead>
                    <tr>
                      <SortHeader column="id" label="Khách" filters={filters} onSort={update} />
                      <th scope="col">Cụm</th>
                      {COLUMNS.map(({ key, label }) => (
                        <SortHeader
                          key={key}
                          column={key}
                          label={label}
                          className={columnClass(key)}
                          filters={filters}
                          onSort={update}
                        />
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <th scope="row">
                          <Link to={`/customers/${item.id}`} state={returnState}>Khách {item.id}</Link>
                          <small className="wide-only">{describePlace(item)}</small>
                        </th>
                        <td>
                          {item.assignment ? (
                            <SegmentTag
                              id={item.assignment.segment_id}
                              name={item.assignment.segment_name}
                            />
                          ) : canAssign ? (
                            <AssignButton
                              customerId={item.id}
                              onDone={handleAssigned}
                              onError={setActionError}
                            >
                              Gán cụm
                            </AssignButton>
                          ) : (
                            "Chưa gán"
                          )}
                        </td>
                        {COLUMNS.map(({ key }) => (
                          <td key={key} className={columnClass(key)}>
                            {formatNumber(item[key])}
                          </td>
                        ))}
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
