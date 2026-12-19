# Project Architecture & File Structure

**Topic 7 · Customer Segmentation and Analytics Web Application**
**Nguyễn Tuấn Vỹ · Nguyễn Hoàng Trọng Phúc**

## 1. Phạm vi và kiến trúc

Ứng dụng giúp nhân viên kinh doanh và người quản lý nhà bán sỉ xem những khách hàng có kiểu chi tiêu tương tự, so sánh các cụm và gán cụm cho khách hàng mới. Hệ thống phục vụ phân tích chi tiêu theo năm từ sáu nhóm hàng.

[Implementation Pipeline](02-Implementation-Pipeline-Topic-7.md) trình bày từng bước nhập, huấn luyện và sử dụng mô hình.

```mermaid
flowchart LR
    UI["React"] <-->|REST / JSON| API["FastAPI và Pydantic"]
    API <-->|Truy vấn và giao dịch| ORM["SQLAlchemy"]
    ORM <-->|psycopg| DB[("PostgreSQL")]
    CSV["CSV UCI"] --> IMP["Script nhập"]
    IMP --> ORM
    ORM -->|Lô huấn luyện| ML["Huấn luyện theo đợt"]
    ML -->|Phiên bản và kết quả| ORM
    ML --> ART["Gói joblib theo phiên bản"]
    ART --> INF["Suy luận trong backend"]
    API <-->|Đặc trưng và kết quả| INF
```

React chỉ gọi FastAPI. Cấu hình kết nối PostgreSQL nằm ở phía máy chủ. FastAPI, PostgreSQL, SQLAlchemy và mô hình do nhóm tự huấn luyện là yêu cầu của đề tài. React là lựa chọn giao diện của nhóm.

| Thành phần               | Trách nhiệm                                                        | Giao tiếp                                                                    |
| -------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| React                      | Biểu mẫu, phân trang, lọc phiên bản, biểu đồ và lịch sử  | Gửi HTTP và nhận JSON qua FastAPI                                          |
| FastAPI và Pydantic       | Xác thực đầu vào, điều phối ghi và đọc, định dạng lỗi | Gọi dịch vụ nghiệp vụ, mô-đun ML và ORM                               |
| SQLAlchemy ORM             | Ánh xạ bảng, truy vấn, quản lý phiên và giao dịch           | Sử dụng psycopg kết nối PostgreSQL                                        |
| PostgreSQL                 | Lưu hồ sơ, phiên bản và lịch sử gán cụm                    | Cấp dữ liệu cho cả ứng dụng và huấn luyện ngoại tuyến              |
| ML ngoại tuyến           | Chuẩn hóa, fit, chọn K, tạo PCA và đóng gói                  | Đọc dữ liệu qua ORM, lưu gói và ghi kết quả theo phiên bản         |
| Dịch vụ ML trong backend | Kiểm tra gói, nạp theo phiên bản và dự đoán                 | Nhận đúng sáu đặc trưng từ backend, trả nhãn và tọa độ khi cần |

UCI CSV đi vào hệ thống ở bước nhập. Huấn luyện và vận hành đọc dữ liệu từ PostgreSQL. Frontend truy cập dữ liệu qua API. Với các yêu cầu ghi, FastAPI phản hồi thành công sau khi giao dịch đã commit.

## 2. Dữ liệu và hợp đồng ML

Bản Wholesale Customers của UCI có 440 dòng và 8 cột. Nhóm ghi nhận 0 ô trống và 0 dòng trùng toàn bộ. Số dòng thực nhập PostgreSQL sẽ được đối soát riêng. Đây là học không giám sát. Mỗi dòng biểu diễn một khách hàng, với sáu khoản chi theo năm tính bằng đơn vị tiền tệ của nguồn.

| Thứ tự X | Cột UCI         | Trường API và DB  | Nội dung                            |
| ---------: | ---------------- | -------------------- | ------------------------------------ |
|          1 | Fresh            | `fresh`            | Đồ tươi                          |
|          2 | Milk             | `milk`             | Sản phẩm sữa                      |
|          3 | Grocery          | `grocery`          | Hàng tạp hóa                      |
|          4 | Frozen           | `frozen`           | Hàng đông lạnh                   |
|          5 | Detergents_Paper | `detergents_paper` | Chất tẩy rửa và sản phẩm giấy |
|          6 | Delicassen       | `delicassen`       | Thực phẩm chế biến               |

Sáu trường chi tiêu bắt buộc là số nguyên từ 0 đến 2.147.483.647. Pydantic xác thực kiểu số nguyên nghiêm ngặt. Backend sắp vector theo đúng thứ tự schema `fresh`, `milk`, `grocery`, `frozen`, `detergents_paper`, `delicassen` rồi đổi thành `float64` trước khi gọi scaler. `id` dùng để liên kết bản ghi. `channel` (1–2) và `region` (1–3) là danh mục có thể thiếu đối với hồ sơ mới.

StandardScaler fit trên dữ liệu huấn luyện lấy từ PostgreSQL. K-Means thử K từ 2 đến 8 với `k-means++`, `n_init=20` và seed cơ sở 42. So sánh Silhouette, đường inertia, quy mô và hồ sơ chi tiêu. Dùng thêm seed để kiểm tra độ nhạy. PCA fit trên dữ liệu đã chuẩn hóa để vẽ. K-Means dùng đầy đủ sáu chiều. K cuối cùng và giá trị chỉ số được ghi sau thực nghiệm.

Nguồn dữ liệu [UCI Wholesale Customers](https://archive.ics.uci.edu/dataset/292/wholesale+customers).

## 3. PostgreSQL, quan hệ và giao dịch

```mermaid
erDiagram
    customers ||--o{ customer_segments : "customer_id"
    model_versions ||--o{ customer_segments : "model_version"
    api_operations o|--o| customer_segments : "operation_id"
```

Mỗi lượt gán thuộc đúng một khách và một phiên bản. Lượt gán từ huấn luyện có `operation_id=NULL`. Thao tác chỉ lưu hồ sơ có bản ghi trong `api_operations` và không tạo lượt gán.

| Bảng                 | Cột dự kiến                                                                                                                                                           | Khóa và ràng buộc                                                                                                                                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `customers`         | `id BIGINT`, sáu trường `INTEGER`, `channel SMALLINT`, `region SMALLINT`, `created_at TIMESTAMPTZ`, `source_hash TEXT`, `source_row INTEGER`            | PK tự sinh. Sáu khoản chi NOT NULL. CHECK miền chi tiêu và hai danh mục. Hai trường nguồn cùng có giá trị hoặc cùng NULL. UNIQUE trên cặp nguồn để nhập lại an toàn.                             |
| `model_versions`    | `version TEXT`, `k INTEGER`, `artifact_key TEXT`, `metadata JSONB`, `created_at TIMESTAMPTZ`, `is_active BOOLEAN`                                            | PK `version`, K ≥ 2, khóa gói duy nhất. Chỉ mục unique có điều kiện giới hạn tối đa một phiên bản hoạt động.                                                                                       |
| `customer_segments` | `id BIGINT`, `customer_id BIGINT`, `model_version TEXT`, `segment_id INTEGER`, `assigned_at TIMESTAMPTZ`, `operation_id UUID`                                | PK tự sinh. Hai FK bắt buộc tới `customers.id` và `model_versions.version`. CHECK `segment_id >= 0`. Nhãn từ 0 đến K−1 kiểm tra trong dịch vụ. `operation_id` là FK tùy chọn, duy nhất khi có. |
| `api_operations`    | `operation_id UUID`, `endpoint TEXT`, `request_key TEXT`, `request_hash TEXT`, `response_json JSONB`, `response_status SMALLINT`, `created_at TIMESTAMPTZ` | PK `operation_id`. UNIQUE trên `(endpoint, request_key)`. Cùng khóa và cùng nội dung nhận lại phản hồi đã lưu.                                                                                          |

- Một khách hàng và một phiên bản đều có thể liên kết với nhiều lần gán. Lịch sử lưu thêm bản ghi cho mỗi thao tác gán mới. Mã cụm chỉ có nghĩa trong phiên bản đã tạo ra nó.
- Chỉ mục `(model_version, customer_id, assigned_at DESC, id DESC)` hỗ trợ chọn lần gán gần nhất. Chỉ mục theo phiên bản, thời điểm và ID hỗ trợ lọc lịch sử. Dùng ID để phân định khi thời điểm bằng nhau.
- Với thao tác **Lưu và gán cụm**, tạo hồ sơ, lưu nhãn và lưu kết quả của khóa yêu cầu trong cùng giao dịch. Rollback nếu có lỗi. Khóa duy nhất ở DB phân xử hai yêu cầu gửi đồng thời. Yêu cầu gửi lại đối chiếu nội dung đã chuẩn hóa.
- Gói và kết quả huấn luyện phải đọc được trước khi kích hoạt phiên bản. Thay phiên bản hoạt động trong một giao dịch. Yêu cầu đang chạy giữ nguyên phiên bản đã chọn từ đầu. Giữ gói cũ để dựng lại biểu đồ theo phiên bản.

## 4. Hợp đồng REST/JSON

| Phương thức và đường dẫn | Đầu vào                                                                                              | Thành công                                                                                                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                  | Không có                                                                                              | 200, `{"status":"ok"}`                                                                                                                                                    |
| `GET /customers`               | `page`, `page_size`, `model_version` tùy chọn                                                   | 200, `items`, `total`, `page`, `page_size`, `model_version`. Mỗi dòng trả hồ sơ và `assignment` gần nhất hoặc null.                                    |
| `POST /customers`              | Sáu khoản chi, danh mục tùy chọn, `assign_segment` mặc định false, header `Idempotency-Key` | 201, `customer_id` và `assignment` hoặc null                                                                                                                          |
| `POST /cluster`                | `customer_id` của hồ sơ đã có, header `Idempotency-Key`                                       | 201, `customer_id`, `segment_id`, `model_version`, `assigned_at`                                                                                                    |
| `GET /segments/summary`        | `model_version` tùy chọn                                                                            | 200, `model_version`, `k`, `assigned_customer_count` và `segments` gồm `segment_id`, `count`, `share`, `mean_spend`, `median_spend` và `description` |
| `GET /segments/visualization`  | `model_version` tùy chọn                                                                            | 200, `model_version`, `explained_variance_ratio` và `points` gồm các điểm `customer_id`, `segment_id`, `pc1`, `pc2`                                      |
| `GET /cluster-history`         | `page`, `page_size`, `model_version` tùy chọn                                                   | 200, `items`, `total`, `page`, `page_size`. Mỗi lượt có `customer_id`, `segment_id`, `model_version`, `assigned_at`                                     |

Mặc định trang 1 và 20 dòng, tối đa 100 dòng mỗi trang. Danh sách khách hàng sắp theo ID. Lịch sử sắp theo thời điểm giảm dần và ID giảm dần. Với tổng quan và biểu đồ, mặc định phiên bản hoạt động. Lịch sử không lọc phiên bản khi người dùng chọn xem tất cả. Danh sách khách vẫn hiển thị được khi chưa có mô hình, với `assignment=null`.

Hai API ghi yêu cầu header `Idempotency-Key`. React tạo khóa mới cho mỗi thao tác và giữ nguyên khóa khi thử lại sau lỗi mạng. Backend so sánh nội dung sau khi kiểm tra kiểu và điền giá trị mặc định, trước khi thực hiện lại thao tác. Yêu cầu gán mới dùng phiên bản hoạt động. Bộ lọc phiên bản trên màn hình chỉ áp dụng cho truy vấn đọc.

Ví dụ body **Lưu và gán cụm** với số liệu minh họa.

```json
{
  "fresh": 1200,
  "milk": 300,
  "grocery": 760,
  "frozen": 450,
  "detergents_paper": 140,
  "delicassen": 100,
  "assign_segment": true
}
```

Ví dụ cấu trúc phản hồi 201. Giá trị ID và nhãn chỉ minh họa hợp đồng.

```json
{
  "customer_id": 441,
  "assignment": {
    "segment_id": 1,
    "model_version": "wholesale-v1",
    "assigned_at": "2026-12-16T08:00:00Z"
  }
}
```

Với khách đã có, `POST /cluster` nhận `{"customer_id":441}`. Ví dụ phản hồi cho một lượt gán mới với khóa riêng như sau.

```json
{
  "customer_id": 441,
  "segment_id": 1,
  "model_version": "wholesale-v1",
  "assigned_at": "2026-12-16T08:05:00Z"
}
```

Hai thao tác minh họa tạo hai lượt trong lịch sử. Khi xem phiên bản `wholesale-v1`, danh sách khách và dashboard lấy lượt lúc 08:05 UTC. Khách 441 chỉ đóng góp một lần vào thống kê.

| HTTP | Điều kiện                                            | Hành vi giao diện                                 |
| ---- | ------------------------------------------------------- | --------------------------------------------------- |
| 422  | Thiếu trường, sai kiểu hoặc sai miền              | Giữ dữ liệu, chỉ rõ trường cần sửa         |
| 404  | ID hoặc phiên bản yêu cầu không tồn tại         | Hiển thị thông báo và cho phép đổi bộ lọc |
| 409  | Cùng khóa gửi nhưng nội dung khác                 | Phân biệt gửi lại với thao tác mới           |
| 503  | Phụ thuộc cần thiết tạm thời không dùng được | Giữ dữ liệu và cho phép thử lại              |

## 5. Tích hợp mô hình và dashboard

1. Nguyễn Tuấn Vỹ bàn giao gói joblib gồm StandardScaler, K-Means và PCA, kèm metadata gồm phiên bản, thứ tự cột, K, seed, số mẫu, mã băm tệp nguồn, mã băm gói và phiên bản thư viện.
2. Backend chỉ tải gói nội bộ do nhóm tạo, đối chiếu mã băm, schema sáu trường và phiên bản thư viện. Cache theo `model_version`. Phản hồi lỗi nếu phiên bản cần thiết tải thất bại.
3. Gán cụm bằng `scaler.transform` rồi `kmeans.predict`. Khi dựng scatter dùng `pca.transform` trên cùng vector chuẩn hóa. Giao diện hiển thị phương sai giải thích trên hai trục và chú giải mã hoặc tên cụm.
4. Thống kê chọn một lượt gán gần nhất cho mỗi khách trong phiên bản. Tỷ trọng bằng số khách trong cụm chia số khách đã gán trong phạm vi. Trung bình và trung vị dùng đơn vị chi tiêu gốc. Cụm trống có số khách bằng 0 và thống kê chi tiêu null.
5. Kiểm tra tổng số khách theo cụm khớp số khách đã gán. Dashboard, biểu đồ và hồ sơ cụm dùng cùng phiên bản và bộ lọc. Tên mô tả của cụm được đặt sau khi đọc thống kê.

Trong JSON thống kê, `mean_spend` và `median_spend` dùng sáu khóa ở mục 2, giá trị có thể là số thập phân. `share` là tỷ lệ từ 0 đến 1, giao diện đổi sang phần trăm. Nếu `assigned_customer_count=0`, trả `share=null` và hiển thị trạng thái trống. Mảng `explained_variance_ratio` gồm hai tỷ lệ theo thứ tự PC1, PC2.

## 6. Màn hình và thao tác

| Màn hình         | Dữ liệu                                          | Thao tác và trạng thái                                                                                                                               |
| ------------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tổng quan         | `/segments/summary`                              | Xem phiên bản, số khách đã gán, số cụm, tỷ trọng và biểu đồ cột. Chọn cụm để mở phân tích.                                        |
| Khách hàng       | `/customers`, `/cluster`                       | Phân trang và gán cụm hồ sơ đã có. Hàng không có nhãn hiển thị “Chưa gán”.                                                            |
| Thêm khách hàng | `POST /customers`                                | Nhập sáu khoản chi năm theo đơn vị tiền tệ của nguồn. Chọn “Lưu hồ sơ” hoặc “Lưu và gán cụm”. Hiện ID và kết quả sau commit. |
| Phân tích cụm   | `/segments/summary`, `/segments/visualization` | Chọn phiên bản và xem scatter cùng bảng hồ sơ. Chú giải ghi mã hoặc tên cụm, bảng đọc được bằng bàn phím.                         |
| Lịch sử          | `/cluster-history`                               | Lọc theo phiên bản, phân trang và đối chiếu thời điểm mỗi lượt gán.                                                                       |

Các màn hình đọc có trạng thái đang tải, rỗng và lỗi có thể thử lại. Form giữ nội dung nhập nếu có lỗi và đưa tiêu điểm về trường cần sửa đầu tiên. Nút gửi tạm khóa trong lúc chờ phản hồi.

## 7. Cây thư mục dự kiến

```text
backend/
  app/
    main.py                Khởi tạo FastAPI, router và vòng đời ứng dụng
    config.py              Cấu hình kết nối DB và vị trí gói mô hình
    db.py                  Engine và session SQLAlchemy
    models.py              Bảng, quan hệ, khóa và chỉ mục
    schemas.py             Hợp đồng request và response Pydantic
    api/
      health.py            Kiểm tra API
      customers.py         Liệt kê và tạo khách hàng
      cluster.py           Gán cụm cho khách hàng hiện có
      segments.py          Tổng hợp và dữ liệu scatter
      history.py           Lịch sử theo phiên bản
    services/
      assignments.py       Chọn phiên bản, gán cụm và ghi giao dịch
      model_registry.py    Đọc phiên bản, kiểm gói và cache
      analytics.py         Lượt gán mới nhất, thống kê và PCA
      operations.py        Đối chiếu khóa yêu cầu và phản hồi gửi lại
  migrations/              Lịch sử thay đổi schema bằng Alembic
  tests/                   Kiểm thử API, PostgreSQL và tích hợp ML
frontend/
  src/
    pages/                 Tổng quan, Khách hàng, Thêm, Phân tích, Lịch sử
    components/            Form, bảng, biểu đồ và trạng thái
    api/                   Gọi REST/JSON và ánh xạ lỗi
ml/
  feature_schema.py        Tên, thứ tự và kiểu sáu đặc trưng
  train.py                 Truy vấn ORM, chuẩn hóa, fit và đánh giá
  profiling.py             Thống kê cụm và dữ liệu PCA
  inference.py             Chuẩn hóa, dự đoán, chiếu PCA
  artifacts/               Gói và metadata theo phiên bản
scripts/
  import_customers.py      Kiểm tra và nạp dữ liệu UCI vào PostgreSQL
docs/                      Pipeline, kiến trúc và kế hoạch kiểm thử
README.md                  Trình tự cấu hình DB, nhập, fit và chạy ứng dụng
```

## 8. Thư viện và mục đích

| Phạm vi             | Công nghệ                              | Mục đích                                                                                  |
| -------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------- |
| Giao diện           | React, Vite                              | Xây màn hình, phát triển và đóng gói                                                |
| Dữ liệu giao diện | Fetch API, Chart.js                      | Gọi REST, hiển thị biểu đồ cột và scatter                                            |
| Backend              | Python, FastAPI, Uvicorn, Pydantic       | Viết backend bằng Python, định tuyến HTTP, chạy máy chủ ASGI và kiểm tra dữ liệu |
| DB                   | PostgreSQL, SQLAlchemy, psycopg, Alembic | Lưu dữ liệu, ORM, kết nối và migration                                                 |
| Dữ liệu nguồn     | csv, zipfile, hashlib                    | Đọc, giải nén và định danh lô nhập                                                  |
| ML                   | pandas, NumPy, scikit-learn, joblib      | Tạo ma trận, chuẩn hóa, phân cụm, PCA, lưu gói                                       |
| Kiểm thử           | pytest, HTTPX                            | Kiểm tra router, giao dịch và tích hợp                                                  |

## 9. Kiểm thử và kế hoạch đến cuối kỳ

Các ca dưới đây là kế hoạch. Chạy lần lượt kiểm thử dữ liệu và API, tích hợp trên PostgreSQL thử nghiệm với gói ML của nhóm, rồi kiểm tra toàn bộ luồng trên trình duyệt. Ghi lại đầu vào, phiên bản, kết quả thực tế và bằng chứng cho từng ca.

| Ca kiểm thử                                                         | Kết quả cần xác nhận                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Nạp lại cùng tệp                                                  | Số lượng không nhân đôi, có đối soát lô                              |
| Chỉ lưu với `assign_segment=false`                               | 201, `assignment=null`, danh sách có khách mới, lịch sử giữ nguyên     |
| Gán ID không tồn tại hoặc chọn phiên bản không tồn tại     | 404, không phát sinh lượt gán                                               |
| Gán khi thiếu mô hình hoạt động                                | 503, thao tác tạo kèm gán không để lại hồ sơ dở dang                  |
| Gán lại cùng khách cùng phiên bản với khóa mới              | Lịch sử tăng một lượt, số khách trên dashboard giữ nguyên             |
| Tạo hồ sơ và gán thành công                                    | 201, nhãn trong miền, mở lại lịch sử thấy đúng ID và phiên bản       |
| Thiếu trường, âm, số thập phân, chuỗi hoặc vượt giới hạn | 422, đúng trường, số bản ghi giữ nguyên                                  |
| Cùng khóa và cùng body                                            | Phản hồi đã lưu, đúng một lần ghi kể cả khi gửi đồng thời         |
| Cùng khóa và khác body                                            | 409                                                                              |
| Lỗi suy luận, lỗi ghi hoặc thiếu gói                            | Phản hồi lỗi, thao tác tạo và gán rollback đầy đủ                     |
| Đổi phiên bản khi đang gán                                      | Yêu cầu giữ phiên bản ban đầu, lịch sử cũ còn đọc được           |
| So sánh bảng với scatter                                           | Tổng số điểm và tổng count khớp số khách đã gán trong cùng phạm vi |
| Kiểm thử giao diện                                                 | Phân trang, trạng thái trống và lỗi, nhập bằng bàn phím                |

| Mốc                        | Nguyễn Tuấn Vỹ                            | Nguyễn Hoàng Trọng Phúc                  | Bàn giao                                                |
| --------------------------- | -------------------------------------------- | -------------------------------------------- | -------------------------------------------------------- |
| Chốt thiết kế            | Chốt schema đặc trưng và quy tắc nhập | Chốt migration và API                      | Cùng kiểm tra kiểu, miền và thứ tự cột           |
| Xây phần lõi             | Nạp UCI, fit, đánh giá và lập hồ sơ  | Xây DB, API và các màn hình             | Gói mô hình, metadata và mẫu request/response       |
| Tích hợp                  | Đối chiếu dự đoán, hồ sơ và PCA     | Nạp gói, gọi suy luận và lưu lịch sử | Một ca dữ liệu đi xuyên từ form đến DB           |
| Trước báo cáo cuối kỳ | Hoàn thiện kết quả đánh giá           | Chạy kiểm thử API và trình diễn        | Cùng đối soát, chuẩn bị demo và phần trình bày |

## 10. Nhật ký sử dụng AI (AI Prompt Log)

| Công cụ | Yêu cầu đã tóm tắt                                               | Phần sử dụng                                                          | Việc hai thành viên cần kiểm tra                                                     |
| --------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Codex     | Đọc bản phân tích nghiệp vụ và hoàn thiện tài liệu 02, 03. | Luồng xử lý, sơ đồ Mermaid, bảng dữ liệu và hợp đồng API.   | Dùng một hồ sơ để giải thích từng bước từ form đến lịch sử.               |
| Codex     | Đối chiếu hồ sơ với yêu cầu báo cáo giữa kỳ.               | Xác định phần thuyết trình còn thiếu và rà phạm vi giữa kỳ. | So lại ba định dạng nộp và sáu nội dung thuyết trình.                           |
| Codex     | Bổ sung phần thiếu và ghi rõ từng ý trong bài.                 | Slide, ghi chú thuyết trình và bảng đối chiếu dưới đây.      | Kiểm tra nguồn UCI, lý do chọn K-Means và tự giải thích phần việc của cả hai. |

## 11. Nội dung báo cáo và người trình bày

Slide 1 giới thiệu Topic 7 và hai thành viên. Bảng sau chỉ rõ nội dung từng phần và vị trí giải thích chi tiết. Tệp 02 mô tả quy trình, tệp 03 mô tả kiến trúc. Trong cây thư mục dự kiến, `docs/` sẽ chứa các tài liệu pipeline, kiến trúc và kiểm thử. Hiện tại, hai tài liệu này nằm trong `Midterm-Submission/`.

| Nội dung          | Ý chính                                                                                          | Slide    | Mục tham khảo                                                 | Trình bày   |
| ------------------ | -------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------- | ------------- |
| Problem & Proposal | Nhân viên kinh doanh và quản lý so sánh nhóm khách có cùng kiểu chi tiêu.              | 2        | 02 mục 1, 03 mục 1                                            | Vỹ           |
| Dataset            | Nguồn UCI, 440 khách, 8 cột, X gồm 6 khoản chi, không có nhãn y.                           | 3–4     | 02 mục 2, 03 mục 2                                            | Vỹ           |
| ML Plan            | Chuẩn hóa, lý do dùng K-Means, thử K từ 2 đến 8, Silhouette, inertia và hồ sơ cụm.     | 5–6     | 02 mục 3                                                       | Vỹ           |
| Pipeline           | Nạp dữ liệu, huấn luyện qua ORM, lưu gói, gán khách mới, đọc thống kê và lịch sử. | 7, 9–10 | 02 mục 2–6                                                    | Phúc         |
| Architecture       | React gửi JSON cho FastAPI. Backend gọi ML và đọc ghi PostgreSQL qua SQLAlchemy.              | 8–9     | 03 mục 1–8, cây thư mục ở mục 7 và thư viện ở mục 8 | Phúc         |
| Team Plan          | Từng người nêu nhiệm vụ, sản phẩm bàn giao và cách kiểm tra chung đến cuối kỳ.     | 11–12   | 03 mục 9                                                       | Vỹ và Phúc |

Cả hai thành viên cùng chuẩn bị trả lời về X và y, cách chọn K, vai trò của FastAPI và SQLAlchemy, cách lưu phiên bản và phần việc cá nhân. Kết quả thực nghiệm, mã nguồn và demo thuộc giai đoạn triển khai cuối kỳ.
