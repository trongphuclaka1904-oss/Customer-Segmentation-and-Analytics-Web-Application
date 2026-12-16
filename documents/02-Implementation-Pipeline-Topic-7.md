# Implementation Pipeline

**Topic 7 · Customer Segmentation and Analytics Web Application**  
**Nguyễn Tuấn Vỹ · Nguyễn Hoàng Trọng Phúc**

## 1. Luồng tổng thể

![Từ dữ liệu UCI đến huấn luyện trên PostgreSQL, tích hợp mô hình với FastAPI và trả kết quả cho React](assets/01-tong-quan.png)

## 2. Kiểm tra và nhập dữ liệu

![Đầu vào CSV, bước kiểm tra, nhánh xử lý lỗi và kết quả nạp PostgreSQL](assets/02-nhap-du-lieu.png)

## 3. Huấn luyện, đánh giá và đóng gói

![Truy vấn sáu đặc trưng, chuẩn hóa, thử K, chọn mô hình, fit PCA và lưu kết quả theo phiên bản](assets/03-huan-luyen.png)

## 4. Gán cụm và phục vụ dashboard

![Từ JSON đến xác thực, suy luận, commit hoặc rollback, phản hồi và luồng truy vấn dashboard](assets/04-gan-cum-va-dashboard.png)

