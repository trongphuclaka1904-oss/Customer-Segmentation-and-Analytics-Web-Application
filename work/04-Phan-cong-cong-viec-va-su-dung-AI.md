# Phân công công việc và sử dụng AI


Tài liệu này phân chia công việc cho hai thành viên theo nội dung trong [work/BA.docx](./BA.docx). Mỗi thành viên phụ trách một mảng kỹ thuật chính, có sản phẩm bàn giao rõ ràng và cùng tham gia kiểm tra toàn bộ hệ thống. Phần giữa kỳ là thiết kế, nghiên cứu và lập kế hoạch. Phần triển khai cuối kỳ được thực hiện sau khi hai bên thống nhất hợp đồng dữ liệu, phiên bản mô hình và API.


## Thành viên 1 — Nguyễn Tuấn Vỹ

**Phụ trách chính:** dữ liệu, mô hình phân cụm và phân tích đặc điểm khách hàng.

| Nhóm việc                   | Công việc thực hiện                                                                                                                                                                                                                                        | Sản phẩm bàn giao                                                           |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| A1. Phân tích bài toán    | Làm rõ nhu cầu phân nhóm khách hàng bán sỉ, người dùng mục tiêu, giá trị của việc xem cụm và giới hạn của ứng dụng.                                                                                                                   | Nội dung Problem & Proposal.                                                  |
| A2. Tìm hiểu dataset        | Kiểm tra nguồn UCI Wholesale Customers, quy mô 440 dòng theo tài liệu, ý nghĩa tám cột, kiểu dữ liệu, giá trị thiếu, giá trị âm và dữ liệu trùng.                                                                                       | Bảng mô tả dataset và nguồn tham khảo.                                   |
| A3. Chọn đặc trưng        | Chốt sáu đặc trưng chi tiêu `Fresh`, `Milk`, `Grocery`, `Frozen`, `Detergents_Paper`, `Delicassen`. Giữ `Channel` và `Region` cho phần mô tả nếu cần, không đưa mã danh mục trực tiếp vào K-Means.                        | Danh sách đầu vào mô hình và lý do chọn.                              |
| A4. Tiền xử lý             | Thiết kế kiểm tra schema, kiểu dữ liệu, miền giá trị, trùng lặp và ngoại lệ. Giải thích việc dùng `StandardScaler` trước khi tính khoảng cách.                                                                                        | Bảng bước xử lý, lý do và đầu ra.                                     |
| A5. Thiết kế K-Means        | Mô tả cách K-Means hoạt động, ý nghĩa của K, cấu hình thử nghiệm, ưu điểm và hạn chế của mô hình.                                                                                                                                        | Nội dung ML Plan.                                                             |
| A6. Đánh giá mô hình     | Thử các giá trị K từ 2 đến 8, so sánh Silhouette Score, inertia, quy mô cụm, hồ sơ chi tiêu và độ ổn định qua nhiều seed.                                                                                                                  | Bảng kế hoạch thực nghiệm và kết quả đánh giá sau khi chạy.        |
| A7. Phân tích cụm          | Tính số khách, tỷ trọng, trung bình, trung vị và điểm nổi bật của sáu nhóm chi tiêu theo đơn vị gốc. Chỉ đặt tên mô tả cụm sau khi đọc thống kê.                                                                                | Bảng đặc điểm cụm và dữ liệu cho dashboard.                           |
| A8. Trực quan hóa           | Thiết kế PCA 2D để hiển thị, phân biệt rõ PCA phục vụ vẽ còn K-Means chạy trên sáu đặc trưng đã chuẩn hóa.                                                                                                                              | Dữ liệu scatter, ý nghĩa trục và chú giải cụm.                        |
| A9. Pipeline dữ liệu và ML | Viết luồng nhập dữ liệu vào PostgreSQL, đọc dữ liệu qua SQLAlchemy, tiền xử lý, fit, đánh giá, lưu `scaler`, K-Means, PCA và metadata theo phiên bản. Cung cấp hợp đồng đầu vào, đầu ra và logic gán cụm cho thành viên 2. | Implementation Pipeline, gói mô hình và tài liệu bàn giao đặc trưng. |

### AI hỗ trợ thành viên 1

- Dùng AI để gợi ý cấu trúc phân tích A1–A9, sắp xếp nội dung thành các phần có thể đưa vào tài liệu giữa kỳ và kiểm tra sự nhất quán giữa dataset, đặc trưng, K-Means, PCA và pipeline.
- Dùng AI để giải thích các khái niệm `StandardScaler`, Silhouette Score, inertia, K-Means, PCA và lý do không dùng Accuracy trong bài toán không giám sát.
- Dùng AI để dự thảo bảng kiểm tra dữ liệu, bảng kế hoạch thử K và sơ đồ `Input → Process → Output`.
- Dùng AI để rà soát hợp đồng bàn giao cho thành viên 2, gồm thứ tự sáu đặc trưng, kiểu dữ liệu, scaler, model version và dữ liệu phục vụ dashboard.

Thành viên 1 chịu trách nhiệm kiểm tra lại bằng dữ liệu thực tế, tự chọn K dựa trên kết quả chạy, xác nhận các thống kê và giải thích được mô hình khi trình bày. Nội dung AI gợi ý không được dùng làm kết quả đo nếu chưa chạy kiểm chứng.

## Thành viên 2 — Nguyễn Hoàng Trọng Phúc

**Phụ trách chính:** PostgreSQL, ORM, FastAPI, giao diện, tích hợp mô hình và kiểm thử đầu cuối.

| Nhóm việc                           | Công việc thực hiện                                                                                                                                                                           | Sản phẩm bàn giao                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| B1. Thiết kế kiến trúc            | Xác định quan hệ React, FastAPI, Pydantic, SQLAlchemy, PostgreSQL và mô-đun ML trong luồng huấn luyện và luồng sử dụng.                                                             | Sơ đồ kiến trúc và phần giải thích kết nối.         |
| B2. Thiết kế database               | Thiết kế các bảng `customers`, `model_versions`, `customer_segments`, khóa chính, khóa ngoại, phiên bản mô hình, lịch sử gán cụm và chỉ mục cần thiết.                 | Bảng schema database dự kiến và migration.                 |
| B3. Thiết kế API                    | Xác định API health, danh sách khách hàng, thêm khách hàng, gán cụm, thống kê cụm, trực quan hóa và lịch sử. Mô tả JSON, lỗi 422/404/409/503 và idempotency key.           | Danh sách endpoint và hợp đồng JSON đầu vào, đầu ra. |
| B4. Thiết kế màn hình             | Thiết kế năm màn hình Tổng quan, Khách hàng, Thêm khách hàng, Phân tích cụm và Lịch sử. Xác định API, thao tác người dùng, trạng thái tải, rỗng và lỗi.             | Danh sách màn hình và luồng sử dụng.                    |
| B5. Tích hợp ML                     | Thiết kế cách FastAPI tải gói joblib theo `model_version`, kiểm tra metadata, gọi `scaler.transform`, K-Means `predict`, PCA `transform` và ghi kết quả trong cùng giao dịch. | Quy trình gán cụm khách hàng mới.                        |
| B6. Cấu trúc dự án                | Phân chia backend, frontend, ML, scripts, tests, docs và README. Nêu rõ trách nhiệm của các file chính.                                                                                  | Cây thư mục dự kiến và quy ước module.                 |
| B7. Chọn thư viện                  | Chọn React/Vite, Fetch, Chart.js, FastAPI, Pydantic, Uvicorn, SQLAlchemy, psycopg, Alembic, pandas, NumPy, scikit-learn, joblib, pytest và HTTPX theo từng mục đích.                        | Bảng thư viện và mục đích sử dụng.                    |
| B8. Kế hoạch kiểm thử             | Lập ca kiểm thử tạo hồ sơ, gán cụm, nhập sai, rollback, idempotency, lịch sử, đổi phiên bản, phân trang, trạng thái rỗng và kiểm tra giao diện.                             | Checklist kiểm thử và kết quả chạy thực tế.            |
| B9. Tổng hợp tài liệu kiến trúc | Ghép sơ đồ, schema, API, màn hình, cây thư mục, thư viện và checklist thành tài liệu thống nhất.                                                                                 | Project Architecture & File Structure.                         |

### AI hỗ trợ thành viên 2

- Dùng AI để dự thảo kiến trúc React ↔ FastAPI ↔ SQLAlchemy ↔ PostgreSQL ↔ ML, sơ đồ Mermaid và cây thư mục theo đúng phạm vi đề tài.
- Dùng AI để gợi ý cấu trúc schema, endpoint, JSON request/response, mã lỗi, giao dịch rollback và cơ chế idempotency.
- Dùng AI để dự thảo luồng màn hình, checklist kiểm thử API, database, tích hợp ML và các trạng thái giao diện.
- Dùng AI để rà soát sự khớp nhau giữa API, schema, năm màn hình và hợp đồng mô hình do thành viên 1 bàn giao.

Thành viên 2 chịu trách nhiệm quyết định thiết kế cuối cùng, kiểm tra bằng PostgreSQL và API thật, triển khai giao diện, chạy kiểm thử và xác nhận demo đầu cuối. AI không thay thế việc kiểm tra kết nối, giao dịch, dữ liệu trả về hoặc khả năng sử dụng của giao diện.

## Phần việc chung và nguyên tắc phối hợp

Để chia đều trách nhiệm, mỗi người phải trình bày được phần mình và trả lời được câu hỏi về toàn bộ hệ thống. Hai thành viên cùng thực hiện các việc sau:

- Thống nhất phạm vi chức năng gồm danh sách khách hàng, cụm được gán, thống kê cụm, biểu đồ phân bố, thêm khách hàng, gán bằng mô hình đã lưu và lịch sử kết quả.
- Đối chiếu schema database, thứ tự sáu đặc trưng, kiểu dữ liệu, `model_version`, định dạng đầu vào/đầu ra và dữ liệu dashboard trước khi tích hợp.
- Hoàn thiện sơ đồ Mermaid theo từng bước nhận gì, xử lý gì và tạo ra gì cho cả luồng huấn luyện và luồng sử dụng.
- Cùng kiểm tra tài liệu, slide, tiến độ, AI Prompt Log và kết quả demo. Các kiểm thử trong tài liệu giữa kỳ được xem là kế hoạch cho đến khi có kết quả chạy thực tế.

## Nguyên tắc sử dụng AI

- AI được dùng để tìm hướng giải thích, lập dàn ý, soạn bản nháp, rà soát tính nhất quán, gợi ý kiểm thử và hỗ trợ viết tài liệu kỹ thuật.
- Thành viên sử dụng AI phải đọc, kiểm tra và chỉnh sửa đầu ra theo dataset, schema, code và kết quả chạy thật của dự án.
- Không ghi nhận một kết quả mô hình, số liệu đánh giá, trạng thái API hoặc kết quả kiểm thử nếu chưa được nhóm tự thực hiện và xác nhận.
- AI Prompt Log cần lưu các yêu cầu quan trọng, đặc biệt các prompt dùng để soạn thiết kế B1–B9 và đối chiếu với hợp đồng phần A.
