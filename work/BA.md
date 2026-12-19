# Phân công công việc

## Customer Segmentation and Analytics Web Application

Tài liệu này mô tả phần việc của hai thành viên trong dự án phân cụm khách hàng bán sỉ. Phạm vi được chia thành hai mảng liên kết với nhau:

- **Dữ liệu và mô hình** gồm kiểm tra bộ UCI, chuẩn hóa, huấn luyện K-Means, đánh giá và phân tích hồ sơ cụm.
- **Hệ thống ứng dụng** gồm PostgreSQL, SQLAlchemy, FastAPI, React, tích hợp mô hình và kiểm thử đầu cuối.

Hai mảng dùng chung một hợp đồng dữ liệu, một thứ tự đặc trưng và quy tắc quản lý phiên bản mô hình.

## 1. Phân công tổng quát

| Thành viên | Phạm vi chính | Sản phẩm bàn giao |
|---|---|---|
| **Nguyễn Tuấn Vỹ** | Dữ liệu, tiền xử lý, K-Means, đánh giá, hồ sơ cụm và gói mô hình | Bảng kiểm tra dữ liệu, kế hoạch thực nghiệm, artifact joblib, metadata, hồ sơ cụm và dữ liệu PCA |
| **Nguyễn Hoàng Trọng Phúc** | Database, ORM, API, giao diện, tích hợp ML và kiểm thử | Schema PostgreSQL, API JSON, năm màn hình, service suy luận, checklist kiểm thử và tài liệu kiến trúc |

## 2. Phần dữ liệu và mô hình

### A1. Phân tích bài toán

Mục tiêu là tìm những khách hàng bán sỉ có kiểu chi tiêu gần nhau trên sáu nhóm hàng. Kết quả phục vụ ba nhu cầu chính:

- xem danh sách khách hàng và cụm hiện tại
- so sánh quy mô và đặc điểm chi tiêu giữa các cụm
- gán cụm cho hồ sơ mới bằng mô hình đã lưu

Đây là bài toán học không giám sát. Dữ liệu không có nhãn mục tiêu `y`, còn `segment_id` là nhãn do K-Means tạo ra.

### A2. Kiểm tra bộ dữ liệu UCI

Nguồn sử dụng là **UCI Wholesale Customers**, mã dataset 292.

| Nội dung | Quy ước kiểm tra |
|---|---|
| Quy mô | 440 dòng, 8 cột |
| Biến chi tiêu | `Fresh`, `Milk`, `Grocery`, `Frozen`, `Detergents_Paper`, `Delicassen` |
| Biến phân loại | `Channel`, `Region` |
| Kiểu dữ liệu | Số nguyên |
| Chất lượng | Kiểm tra ô trống, giá trị âm, sai kiểu, sai miền, dòng trùng và ngoại lệ |
| Đối soát nhập liệu | Số dòng trong PostgreSQL phải khớp với lô nguồn |

Tài liệu giữa kỳ ghi nhận 0 ô trống và 0 dòng trùng toàn bộ. Kết quả này vẫn cần được xác nhận lại bằng lần chạy chính thức.

### A3. Hợp đồng sáu đặc trưng

Vector đầu vào phải giữ nguyên thứ tự sau:

```text
fresh, milk, grocery, frozen, detergents_paper, delicassen
```

| Trường | Ý nghĩa |
|---|---|
| `fresh` | Chi tiêu cho đồ tươi |
| `milk` | Chi tiêu cho sản phẩm sữa |
| `grocery` | Chi tiêu cho hàng tạp hóa |
| `frozen` | Chi tiêu cho hàng đông lạnh |
| `detergents_paper` | Chi tiêu cho chất tẩy rửa và sản phẩm giấy |
| `delicassen` | Chi tiêu cho thực phẩm chế biến |

`Channel` và `Region` chỉ dùng cho mô tả hoặc phân tích bổ sung. Hai trường này không đưa trực tiếp vào K-Means vì là mã danh mục.

### A4. Tiền xử lý

Quy trình tiền xử lý gồm các bước:

1. Kiểm tra đủ tám cột và đúng kiểu dữ liệu.
2. Kiểm tra miền giá trị, ô trống, giá trị âm và dòng lỗi.
3. Rà soát dòng trùng, min, max, phân vị và các điểm cực trị.
4. Tạo ma trận `X` có kích thước `n × 6`.
5. Chuyển dữ liệu sang `float64`.
6. Fit `StandardScaler` trên lô huấn luyện.
7. Lưu scaler để dùng lại khi suy luận.

Chuẩn hóa giúp sáu nhóm hàng có đóng góp cân bằng hơn vào khoảng cách Euclid. Không được fit lại scaler khi nhận yêu cầu gán cụm.

### A5. Thiết kế K-Means

K-Means dùng `k-means++` để khởi tạo tâm. Mỗi điểm được gán cho tâm gần nhất, sau đó các tâm được cập nhật bằng trung bình của những điểm trong cụm. Hai bước lặp lại đến khi hội tụ hoặc đạt giới hạn vòng lặp.

Cấu hình thử nghiệm cơ sở:

```text
K: 2 đến 8
n_init: 20
random_state: 42
```

Mô hình phù hợp với mẫu nhỏ gồm sáu biến số và cho phép gán khách mới bằng các tâm đã lưu. Các hạn chế cần nêu gồm độ nhạy với ngoại lệ, seed khởi tạo và những cụm có hình dạng hoặc mật độ quá khác nhau.

### A6. Đánh giá và chọn K

Mỗi giá trị K được so sánh bằng:

- Silhouette Score
- inertia
- số khách ở từng cụm
- tỷ trọng nhỏ nhất
- hồ sơ chi tiêu của từng cụm
- độ ổn định qua nhiều seed

Silhouette phản ánh mức độ tách biệt giữa các cụm. Inertia hỗ trợ tìm vùng elbow nhưng thường giảm khi K tăng. K cuối cùng phải cân bằng giữa chỉ số, quy mô cụm và khả năng giải thích. Không dùng Accuracy vì dữ liệu không có nhãn chuẩn.

> **Trạng thái giữa kỳ**  Bảng K từ 2 đến 8 mới là kế hoạch thực nghiệm. Chưa được điền số liệu hoặc công bố K cuối cùng nếu chưa chạy và xác nhận.

### A7. Hồ sơ cụm

Với K đã chọn, mỗi cụm cần có:

- số khách và tỷ trọng
- trung bình và trung vị của sáu khoản chi
- so sánh với mặt bằng chung
- điểm nổi bật để mô tả cụm

Tên mô tả chỉ được đặt sau khi đọc thống kê. Dữ liệu phục vụ dashboard gồm:

```text
segment_id, count, share, mean_spend,
median_spend, description, model_version
```

### A8. PCA và trực quan hóa

PCA được fit trên dữ liệu đã chuẩn hóa để tạo hai tọa độ `PC1` và `PC2` cho scatter plot. PCA chỉ phục vụ hiển thị. K-Means vẫn chạy trên đủ sáu đặc trưng. Artifact cần lưu tỷ lệ phương sai giải thích của hai trục.

### A9. Pipeline và gói bàn giao

```text
CSV UCI
→ kiểm tra dữ liệu
→ nhập PostgreSQL
→ đọc qua SQLAlchemy
→ tạo ma trận sáu đặc trưng
→ StandardScaler
→ thử K-Means
→ đánh giá
→ chọn K
→ fit PCA
→ đóng gói joblib
```

Artifact bàn giao cần có:

- `StandardScaler`, K-Means và PCA
- thứ tự sáu đặc trưng và kiểu dữ liệu
- K, seed và số mẫu huấn luyện
- mã băm dữ liệu nguồn và mã băm gói
- phiên bản thư viện
- bảng đánh giá và hồ sơ cụm
- `model_version`

## 3. Phần hệ thống ứng dụng

### B1. Kiến trúc

```text
React
  ↕ REST / JSON
FastAPI + Pydantic
  ↕ truy vấn và giao dịch
SQLAlchemy
  ↕ psycopg
PostgreSQL
  ↕
Dịch vụ ML trong backend
```

React chỉ gọi FastAPI. Pydantic kiểm tra request, FastAPI điều phối nghiệp vụ, SQLAlchemy quản lý truy vấn và giao dịch, còn PostgreSQL lưu hồ sơ, phiên bản mô hình và lịch sử gán.

### B2. Schema PostgreSQL

| Bảng | Vai trò | Trường chính |
|---|---|---|
| `customers` | Hồ sơ khách hàng | ID, sáu khoản chi, `channel`, `region`, thông tin dòng nguồn |
| `model_versions` | Phiên bản artifact | `version`, `k`, `artifact_key`, metadata, trạng thái hoạt động |
| `customer_segments` | Lịch sử gán cụm | `customer_id`, `model_version`, `segment_id`, thời điểm gán |
| `api_operations` | Idempotency | request key, request hash, response JSON và HTTP status |

Các ràng buộc quan trọng gồm sáu khoản chi không được rỗng hoặc âm, cặp `(source_hash, source_row)` không được nhập lặp và chỉ có một phiên bản hoạt động tại một thời điểm.

### B3. API REST/JSON

| Phương thức | Endpoint | Chức năng |
|---|---|---|
| GET | `/health` | Kiểm tra dịch vụ |
| GET | `/customers` | Danh sách khách hàng và nhãn gần nhất |
| POST | `/customers` | Tạo hồ sơ, có thể gán cụm ngay |
| POST | `/cluster` | Gán cụm cho khách đã tồn tại |
| GET | `/segments/summary` | Thống kê từng cụm |
| GET | `/segments/visualization` | Tọa độ PCA cho scatter plot |
| GET | `/cluster-history` | Lịch sử các lượt gán |

API ghi dùng `Idempotency-Key`. Các mã lỗi chính là `422` cho dữ liệu sai, `404` khi thiếu đối tượng, `409` khi request trùng khóa nhưng khác nội dung và `503` khi artifact chưa sẵn sàng.

### B4. Màn hình React

| Màn hình | Nội dung và thao tác |
|---|---|
| Tổng quan | Phiên bản, số khách đã gán, số cụm, tỷ trọng và biểu đồ cột |
| Khách hàng | Danh sách, phân trang, lọc và gán lại hồ sơ |
| Thêm khách hàng | Nhập sáu khoản chi, chỉ lưu hoặc lưu kèm gán cụm |
| Phân tích cụm | Scatter PC1–PC2 và bảng hồ sơ theo cụm |
| Lịch sử | Lọc phiên bản, phân trang và xem từng lượt gán |

Các màn hình cần có trạng thái đang tải, rỗng, lỗi và thử lại. Form giữ dữ liệu khi gửi lỗi và khóa nút trong thời gian chờ phản hồi.

### B5. Tích hợp mô hình

Khi có yêu cầu gán cụm, backend thực hiện:

1. Chọn phiên bản đang hoạt động.
2. Tải artifact và kiểm tra metadata.
3. Sắp sáu khoản chi theo đúng hợp đồng.
4. Chuyển vector sang `float64`.
5. Gọi `scaler.transform` rồi `kmeans.predict`.
6. Gọi `pca.transform` nếu cần tọa độ hiển thị.
7. Ghi nhãn, phiên bản và thời điểm vào `customer_segments`.
8. Commit cùng giao dịch và trả JSON.

Không fit lại mô hình trong request. Nếu suy luận hoặc ghi dữ liệu lỗi, toàn bộ giao dịch phải rollback.

### B6. Cấu trúc mã nguồn

```text
backend/app/          FastAPI, schema, ORM và service
backend/migrations/   Migration bằng Alembic
backend/tests/        Kiểm thử API và tích hợp
frontend/src/         Pages, components và lớp gọi API
ml/                    Feature schema, train, profiling, inference
ml/artifacts/          Gói mô hình theo phiên bản
scripts/               Nhập dữ liệu UCI
docs/                  Pipeline, kiến trúc và kế hoạch kiểm thử
```

### B7. Thư viện

| Nhóm | Công nghệ | Mục đích |
|---|---|---|
| Giao diện | React, Vite, Fetch API, Chart.js | Màn hình, gọi REST và biểu đồ |
| Backend | FastAPI, Uvicorn, Pydantic | API, máy chủ ASGI và xác thực dữ liệu |
| Database | PostgreSQL, SQLAlchemy, psycopg, Alembic | Lưu trữ, ORM, kết nối và migration |
| ML | pandas, NumPy, scikit-learn, joblib | Chuẩn hóa, K-Means, PCA và đóng gói |
| Kiểm thử | pytest, HTTPX | Kiểm tra router, giao dịch và tích hợp |

### B8. Kiểm thử

Checklist bao gồm:

- nhập lại cùng CSV mà không nhân đôi dữ liệu
- tạo hồ sơ không gán và tạo hồ sơ kèm gán
- xử lý ID không tồn tại và thiếu phiên bản hoạt động
- từ chối dữ liệu âm, sai kiểu, số thập phân hoặc vượt giới hạn
- kiểm tra idempotency với cùng và khác nội dung
- rollback khi suy luận hoặc ghi database lỗi
- giữ lịch sử khi gán lại cùng khách
- đổi phiên bản mà không làm sai kết quả cũ
- kiểm tra phân trang, trạng thái rỗng và thao tác bằng bàn phím
- đối chiếu số khách trong bảng, số điểm scatter và `assigned_customer_count`

### B9. Tài liệu kiến trúc

Tài liệu kiến trúc tập hợp sơ đồ hệ thống, schema, endpoint, hợp đồng JSON, màn hình, cây thư mục, thư viện và checklist kiểm thử. Đây là cơ sở để hai phần dữ liệu–ML và ứng dụng thống nhất trước khi triển khai cuối kỳ.

## 4. Điểm bàn giao giữa hai phần

| Nội dung | Phần dữ liệu–ML bàn giao | Phần ứng dụng tiếp nhận |
|---|---|---|
| Đặc trưng | Tên, thứ tự và kiểu dữ liệu của sáu biến | Dùng đúng thứ tự khi tạo vector request |
| Artifact | Scaler, K-Means, PCA và metadata | Tải, kiểm tra hash và cache theo phiên bản |
| Nhãn cụm | Nhãn ban đầu theo `customer_id` | Ghi vào `customer_segments` |
| Hồ sơ cụm | Count, share, mean, median và mô tả | Trả qua summary API và hiển thị dashboard |
| PCA | Tọa độ và explained variance | Trả qua visualization API |

## 5. Kiểm tra chung

Một hồ sơ mẫu phải đi được qua toàn bộ luồng:

```text
React nhập dữ liệu
→ FastAPI xác thực
→ service tải artifact
→ scaler.transform và kmeans.predict
→ PostgreSQL lưu kết quả
→ dashboard đọc thống kê
→ lịch sử hiển thị đúng phiên bản
```

Trước khi demo, cần đối chiếu:

- thứ tự sáu đặc trưng giữa artifact, API và database
- `model_version` giữa gói mô hình và các bản ghi
- nhãn nằm trong khoảng `0` đến `K - 1`
- scaler, K-Means và PCA thuộc cùng một gói
- tổng số khách theo cụm khớp `assigned_customer_count`
- dashboard và lịch sử dùng cùng phiên bản

## 6. Câu trả lời ngắn khi trình bày

**Phần dữ liệu và mô hình**

> Phần này kiểm tra dữ liệu UCI, chọn sáu khoản chi, chuẩn hóa, thử và đánh giá K-Means, phân tích hồ sơ cụm, tạo PCA để hiển thị rồi đóng gói mô hình theo phiên bản. Bàn giao chính là hợp đồng đặc trưng, scaler, artifact, metadata và thống kê cụm.

**Phần hệ thống ứng dụng**

> Phần này thiết kế PostgreSQL, SQLAlchemy, FastAPI và React. Artifact được đưa vào luồng gán cụm, kết quả được lưu cùng phiên bản trong database, sau đó API cung cấp dữ liệu cho dashboard và lịch sử. Kiểm thử đi từ thao tác trên giao diện đến bản ghi PostgreSQL.

> **Lưu ý tiến độ**  Tài liệu hiện mô tả thiết kế và kế hoạch giữa kỳ. Bảng kết quả K từ 2 đến 8, K cuối cùng, số liệu hồ sơ cụm và bằng chứng chạy API hoặc PostgreSQL thật cần được bổ sung sau giai đoạn triển khai.
