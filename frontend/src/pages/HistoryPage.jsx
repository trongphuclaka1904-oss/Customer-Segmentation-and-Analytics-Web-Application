import { Link, useSearchParams } from "react-router";

import { getHistory } from "../api/client.js";
import { PageHeader, Pagination, SegmentTag, Select } from "../components/common.jsx";
import { AsyncView, Empty } from "../components/status.jsx";
import { formatTime } from "../lib/format.js";
import { useApi } from "../lib/useApi.js";
import { useVersions } from "../lib/versions.jsx";

export default function HistoryPage() {
  const { versions } = useVersions();
  const [search, setSearch] = useSearchParams();
  // Màn hình này có bộ lọc riêng, mặc định xem mọi phiên bản.
  const version = search.get("model_version") ?? "";
  const page = Number(search.get("page")) || 1;
  const query = useApi(
    (signal) => getHistory({ model_version: version, page }, signal),
    [version, page],
  );
  const show = (nextVersion, nextPage) =>
    setSearch({
      ...(nextVersion && { model_version: nextVersion }),
      ...(nextPage > 1 && { page: nextPage }),
    });

  return (
    <>
      <PageHeader
        title="Lịch sử gán cụm"
        question="Khách được gán vào cụm nào, khi nào, bằng phiên bản mô hình nào?"
      >
        <Select label="Phiên bản mô hình" value={version} onChange={(value) => show(value, 1)}>
          <option value="">Tất cả</option>
          {versions.map((item) => (
            <option key={item.version} value={item.version}>
              {item.version}
            </option>
          ))}
        </Select>
      </PageHeader>
      <AsyncView query={query}>
        {(data) =>
          data.total === 0 ? (
            <Empty>Chưa có lượt gán cụm nào.</Empty>
          ) : (
            <>
              <div className="table-scroll panel">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Thời điểm</th>
                      <th scope="col">Khách</th>
                      <th scope="col">Cụm</th>
                      <th scope="col">Phiên bản</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td>{formatTime(item.assigned_at)}</td>
                        <td>
                          <Link to={`/customers/${item.customer_id}`}>Khách {item.customer_id}</Link>
                        </td>
                        <td>
                          <SegmentTag id={item.segment_id} name={item.segment_name} />
                        </td>
                        <td>{item.model_version}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data.page}
                pageSize={data.page_size}
                total={data.total}
                onChange={(value) => show(version, value)}
              />
              <p className="hint">
                Mỗi lần gán thêm một dòng mới, không ghi đè dòng cũ. Giờ hiển thị theo máy của bạn.
              </p>
            </>
          )
        }
      </AsyncView>
    </>
  );
}
