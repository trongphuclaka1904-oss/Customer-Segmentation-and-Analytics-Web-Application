# Customer-Segmentation-and-Analytics-Web-Application

Ứng dụng phân nhóm khách hàng bán sỉ theo chi tiêu. Định hướng, cấu trúc và phân công nằm trong [PROJECT_GUIDE.md](PROJECT_GUIDE.md).

## Cài đặt lần đầu

Cần có [uv](https://docs.astral.sh/uv/), Node.js và PostgreSQL 17. Chạy các lệnh sau trong PowerShell, tại thư mục gốc của dự án.

**1. Cài thư viện**

```powershell
uv sync
npm install --prefix frontend
```

**2. Thiết lập database**

```powershell
uv run python -m scripts.setup_db
```

Lệnh này hỏi mật khẩu PostgreSQL một lần, rồi tạo `.env`, hai database và các bảng. Chạy lại vẫn an toàn, dữ liệu có sẵn được giữ nguyên. Nếu tài khoản không phải `postgres` hoặc cổng không phải 5432, hãy sao chép `.env.example` thành `.env` và sửa trước khi chạy. Không commit `.env`.

## Chạy ứng dụng

```powershell
uv run python main.py
```

- Giao diện: http://127.0.0.1:5173
- Tài liệu API: http://127.0.0.1:8000/docs

Nhấn `Ctrl+C` để dừng cả hai. Khi chưa có mô hình, giao diện báo "Chưa có phiên bản mô hình hoạt động", đây là trạng thái đúng.

## Chạy thử với dữ liệu giả

Dùng khi chưa có dữ liệu và mô hình thật.

```powershell
uv run python -m scripts.setup_demo
uv run python main.py --demo
```

Dữ liệu giả nằm trong một database riêng có đuôi `_demo`, database chính không bị đụng tới. Chạy lại `setup_demo` sẽ tạo lại dữ liệu demo từ đầu, nên chạy lại sau mỗi lần cập nhật mã. Không dùng số liệu demo trong báo cáo.

## Đưa mô hình thật vào sử dụng

```powershell
uv run python -m scripts.activate_model wholesale-v1
```

Lệnh này kiểm tra gói trong `ml/artifacts/wholesale-v1/`, gán lại mọi khách rồi đổi phiên bản hoạt động. Nếu có lỗi, phiên bản cũ giữ nguyên. Muốn quay về phiên bản cũ thì chạy lại lệnh với tên phiên bản đó.

## Kiểm thử

```powershell
uv run pytest
npm test --prefix frontend
```

Lệnh thứ nhất kiểm thử backend, lệnh thứ hai kiểm thử các hàm tính toán của giao diện. Kiểm thử backend xóa và tạo lại bảng trong `TEST_DATABASE_URL`, nên tên database đó phải kết thúc bằng `_test`.

## Thay đổi cấu trúc bảng

Sửa `backend/app/models.py`, tạo migration, đọc lại tệp sinh ra rồi mới áp dụng.

```powershell
uv run alembic revision --autogenerate -m "mo ta thay doi"
uv run alembic upgrade head
```

`alembic downgrade` xóa bảng cùng dữ liệu bên trong, chỉ dùng khi chắc chắn.

---

## Câu hỏi thường gặp khi bảo vệ

# 1. **X/y là gì?**

   “X là dữ liệu đầu vào gồm sáu khoản chi hằng năm của mỗi khách: đồ tươi, sữa, hàng tạp hóa, đồ đông lạnh, chất tẩy rửa và giấy, thực phẩm chế biến. Với đủ 440 khách, X có 440 dòng và 6 cột. Bài này là học không giám sát nên không có nhãn mục tiêu y. Mã cụm là kết quả do K-Means tạo ra sau khi phân nhóm.”

# 2. **Vì sao chọn K-Means?**

   “Nhóm em muốn gom những khách có mức chi tiêu tương tự trên sáu nhóm hàng. K-Means phù hợp vì sau khi chuẩn hóa dữ liệu, mô hình có thể gán khách mới vào tâm cụm gần nhất mà không cần huấn luyện lại. Nhóm dự kiến thử K từ 2 đến 8 rồi so sánh Silhouette, inertia và đặc điểm chi tiêu của từng cụm trước khi chốt K.”

# 3. **FastAPI và SQLAlchemy làm gì?**

   “FastAPI nhận yêu cầu từ giao diện React, dùng Pydantic để kiểm tra dữ liệu, gọi mô hình khi cần và trả kết quả dạng JSON. SQLAlchemy giúp backend truy vấn, ghi dữ liệu và quản lý giao dịch với PostgreSQL. Ví dụ, khi bấm ‘Lưu và gán cụm’, FastAPI điều phối việc gán, còn SQLAlchemy quản lý giao dịch lưu cả hồ sơ và kết quả gán.”

# 4. **Em phụ trách phần nào?**

   **Nguyễn Tuấn Vỹ** — “Em phụ trách phần dữ liệu và mô hình: kiểm tra dữ liệu UCI, chọn sáu đặc trưng chi tiêu, thiết kế bước chuẩn hóa và cách đánh giá K-Means. Khi tích hợp, em bàn giao cho Phúc thứ tự các đặc trưng và gói mô hình theo phiên bản.”
   **Nguyễn Hoàng Trọng Phúc** — “Em phụ trách thiết kế cơ sở dữ liệu PostgreSQL, API FastAPI và giao diện React. Phần tích hợp của em là đưa mô hình của Vỹ vào luồng gán cụm, lưu kết quả và kiểm tra từ thao tác trên giao diện đến dữ liệu trong PostgreSQL.”
