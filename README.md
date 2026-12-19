# Customer-Segmentation-and-Analytics-Web-Application


# 1. **X/y là gì?**

   “X là dữ liệu đầu vào gồm sáu khoản chi hằng năm của mỗi khách: đồ tươi, sữa, hàng tạp hóa, đồ đông lạnh, chất tẩy rửa và giấy, thực phẩm chế biến. Với đủ 440 khách, X có 440 dòng và 6 cột. Bài này là học không giám sát nên không có nhãn mục tiêu y. Mã cụm là kết quả do K-Means tạo ra sau khi phân nhóm.”

# 2. **Vì sao chọn K-Means?**

   “Nhóm em muốn gom những khách có mức chi tiêu tương tự trên sáu nhóm hàng. K-Means phù hợp vì sau khi chuẩn hóa dữ liệu, mô hình có thể gán khách mới vào tâm cụm gần nhất mà không cần huấn luyện lại. Nhóm dự kiến thử K từ 2 đến 8 rồi so sánh Silhouette, inertia và đặc điểm chi tiêu của từng cụm trước khi chốt K.”

# 3. **FastAPI và SQLAlchemy làm gì?**

   “FastAPI nhận yêu cầu từ giao diện React, dùng Pydantic để kiểm tra dữ liệu, gọi mô hình khi cần và trả kết quả dạng JSON. SQLAlchemy giúp backend truy vấn, ghi dữ liệu và quản lý giao dịch với PostgreSQL. Ví dụ, khi bấm ‘Lưu và gán cụm’, FastAPI điều phối việc gán, còn SQLAlchemy quản lý giao dịch lưu cả hồ sơ và kết quả gán.”

# 4. **Em phụ trách phần nào?**

   **Nguyễn Tuấn Vỹ** — “Em phụ trách phần dữ liệu và mô hình: kiểm tra dữ liệu UCI, chọn sáu đặc trưng chi tiêu, thiết kế bước chuẩn hóa và cách đánh giá K-Means. Khi tích hợp, em bàn giao cho Phúc thứ tự các đặc trưng và gói mô hình theo phiên bản.”
   **Nguyễn Hoàng Trọng Phúc** — “Em phụ trách thiết kế cơ sở dữ liệu PostgreSQL, API FastAPI và giao diện React. Phần tích hợp của em là đưa mô hình của Vỹ vào luồng gán cụm, lưu kết quả và kiểm tra từ thao tác trên giao diện đến dữ liệu trong PostgreSQL.”
