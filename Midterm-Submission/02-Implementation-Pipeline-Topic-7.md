# Implementation Pipeline

**Topic 7 · Customer Segmentation and Analytics Web Application**  
**Nguyễn Tuấn Vỹ · Nguyễn Hoàng Trọng Phúc**

## 1. Từ hồ sơ chi tiêu đến cụm khách hàng

Nhân viên kinh doanh cần biết khách nào có mức chi tiêu tương tự và nhóm hàng nào tạo nên khác biệt giữa các cụm. Ứng dụng cho phép tra cứu từng khách, so sánh các cụm và gán cụm cho hồ sơ mới. Dữ liệu chi tiêu năm chỉ hỗ trợ phân tích mô tả trong phạm vi mẫu bán sỉ.

Nhóm dự kiến huấn luyện theo đợt và gán cụm khi người dùng gửi yêu cầu. CSV chỉ dùng để nhập dữ liệu. Cả hai luồng đều đọc dữ liệu từ PostgreSQL qua SQLAlchemy. Nguyễn Tuấn Vỹ phụ trách nhập dữ liệu, huấn luyện theo đợt và phân tích cụm. Nguyễn Hoàng Trọng Phúc phụ trách lưu trữ, API và giao diện. Hai luồng dùng chung [quy ước dữ liệu và phiên bản mô hình](03-Project-Architecture-and-File-Structure-Topic-7.md).

```mermaid
flowchart TD
    A["CSV của UCI"] --> B["Kiểm tra và nhập qua SQLAlchemy"]
    B --> C[("PostgreSQL")]
    C -->|Truy vấn lô qua ORM| D["Huấn luyện và chọn K"]
    D --> E["Gói mô hình theo phiên bản"]
    D -->|Ghi phiên bản và nhãn qua ORM| C
    F["Nhân viên dùng React"] -->|Gửi biểu mẫu| G["FastAPI"]
    E -->|Nạp gói đã kích hoạt| G
    G <-->|SQLAlchemy| C
    G -->|JSON| F
```

## 2. Kiểm tra và nhập dữ liệu

Theo kết quả kiểm tra nguồn của nhóm, tệp [UCI Wholesale Customers, mã 292](https://archive.ics.uci.edu/dataset/292/wholesale+customers) có 440 dòng, 8 cột số nguyên, 0 ô trống và 0 dòng trùng toàn bộ. Khi nhập, cần đối chiếu số dòng trong PostgreSQL với đúng lô nguồn. Mỗi dòng đại diện cho một khách hàng. Tệp không có ID hoặc nhãn cụm chuẩn.

```mermaid
flowchart TD
    A["CSV và mã băm tệp"] --> B{"Đúng cột, kiểu và miền?"}
    B -->|Không| C["Ghi vị trí lỗi để sửa và kiểm tra lại"]
    B -->|Có| D["Rà trùng và ngoại lệ"]
    D --> E["Nạp qua ORM theo mã băm và số dòng"]
    E --> F{"Số dòng của lô khớp nguồn?"}
    F -->|Không| G["Hoàn tác giao dịch và kiểm tra nhật ký"]
    F -->|Có| H["Xác nhận lô và lưu nhật ký nhập"]
```

| Đầu vào | Xử lý | Đầu ra |
|---|---|---|
| Tiêu đề và từng dòng CSV | Kiểm tra đủ tám cột. Sáu khoản chi năm phải là số nguyên từ 0 đến 2.147.483.647 theo đơn vị tiền tệ của nguồn. Kiểm tra Channel thuộc {1, 2} và Region thuộc {1, 2, 3}. | Dòng hợp lệ hoặc lỗi kèm số dòng, tên cột và giá trị cần sửa. |
| Hồ sơ giống nhau | Đối chiếu cả dòng. Hai khách có thể chi tiêu giống nhau nên giữ riêng từng dòng hợp lệ. | Danh sách nghi trùng để rà soát. |
| Giá trị cực trị | Xem min, max, phân vị và biểu đồ hộp. Xác minh lỗi nhập và giữ khoản chi lớn hợp lệ trong lần chạy chính. | Báo cáo chất lượng và các điểm cần xem lại khi chọn K. |
| Lô hợp lệ | Dùng cặp (`source_hash`, `source_row`) để tránh nạp lại cùng dòng. PostgreSQL sinh ID. Đối chiếu dòng mới, dòng đã có và tổng số dòng theo mã băm. | Bảng `customers` và nhật ký lô. Nạp lại đúng tệp giữ nguyên số khách. |

## 3. Huấn luyện, đánh giá và đóng gói

```mermaid
flowchart TD
    A["Lô đã đối soát trong PostgreSQL"] --> B["SQLAlchemy lấy ID và sáu khoản chi"]
    B --> C["StandardScaler"]
    C --> D["K-Means với K từ 2 đến 8"]
    D --> E["So sánh chỉ số, quy mô và hồ sơ"]
    B -->|Chi tiêu gốc theo ID| E
    E --> F["Chọn K sau khi thử nhiều seed"]
    C --> G["PCA hai chiều để vẽ"]
    G --> H["Đóng gói scaler, K-Means và PCA"]
    F --> H
    H --> I["Kiểm tra gói, ghi nhãn và kích hoạt phiên bản"]
```

### 3.1. Tạo ma trận và huấn luyện

| Đầu vào | Xử lý | Đầu ra |
|---|---|---|
| Mã băm lô đã chọn | Truy vấn `customers` qua SQLAlchemy theo lô, sắp theo ID. Giữ ID riêng để nối kết quả. Channel và Region là mã danh mục, chỉ dùng để mô tả. | Danh sách ID và ma trận X kiểu `float64` gồm n khách × 6 cột. |
| X theo thứ tự `fresh`, `milk`, `grocery`, `frozen`, `detergents_paper`, `delicassen` | Fit StandardScaler trên lô huấn luyện. Trừ trung bình và chia theo độ lệch chuẩn từng cột để cột có độ phân tán lớn bớt chi phối khoảng cách. | Ma trận chuẩn hóa Z và scaler dùng lại khi suy luận. |
| Z và từng giá trị K | Khởi tạo K tâm bằng `k-means++`. Gán từng điểm cho tâm gần nhất theo khoảng cách Euclid, rồi cập nhật tâm bằng trung bình của các điểm trong cụm. Lặp đến khi hội tụ hoặc đạt giới hạn vòng lặp. | Tâm, nhãn và tổng bình phương khoảng cách đến tâm tương ứng (inertia). |
| Z và nhãn từng phương án | Tính Silhouette, đếm khách và nối nhãn với khoản chi gốc theo ID. | Bảng so sánh và hồ sơ từng cụm. |
| Z và mô hình đã chọn | Fit PCA hai chiều trên Z. Lưu scaler, K-Means và PCA trong cùng gói joblib. | Gói theo phiên bản, tọa độ hiển thị và thông tin tái lập lần chạy. |

K-Means phù hợp với mẫu nhỏ gồm sáu biến số và có thể gán khách mới bằng các tâm đã lưu. Kết quả nhạy với ngoại lệ, cách khởi tạo và các cụm có hình dạng hoặc mật độ rất khác nhau.

### 3.2. Kế hoạch chọn K

Dùng cùng Z với `n_init=20` và `random_state=42` cho lần so sánh cơ sở. Mỗi ô “—” chờ kết quả thực nghiệm. Ghi lại seed khi chạy bổ sung để kiểm tra độ ổn định của quy mô và đặc điểm cụm.

| K | Silhouette | Inertia | Số khách từng cụm | Tỷ trọng nhỏ nhất | Hồ sơ và độ ổn định |
|---:|---:|---:|---|---:|---|
| 2 | — | — | — | — | — |
| 3 | — | — | — | — | — |
| 4 | — | — | — | — | — |
| 5 | — | — | — | — | — |
| 6 | — | — | — | — | — |
| 7 | — | — | — | — | — |
| 8 | — | — | — | — | — |

Silhouette gần 1 cho thấy các điểm thường gần cụm của mình và xa cụm lân cận. Inertia thường giảm khi tăng K, nên tìm điểm mà mức giảm bắt đầu chậm lại trên đường elbow. Đây là đánh giá nội bộ trên lô huấn luyện. Thiếu nhãn chuẩn để tính Accuracy.

Ưu tiên K có Silhouette tốt, mức giảm inertia hợp lý và các nhóm dễ giải thích. Với cụm rất nhỏ, kiểm tra xem vài khoản chi cực lớn có tạo ra cụm riêng hay không. Nếu hai phương án tương đương và cụm mới khó phân biệt về chi tiêu, ưu tiên K nhỏ hơn.

### 3.3. Bàn giao phiên bản

Vỹ bàn giao gói cùng thứ tự cột, kiểu dữ liệu, K, seed, số mẫu, mã băm nguồn và gói, phiên bản thư viện, bảng đánh giá và hồ sơ cụm. Phúc kiểm tra khả năng tải lại và đối chiếu nhãn dự đoán với nhãn đã lưu trên cùng đầu vào. Ghi phiên bản vào `model_versions` và từng nhãn vào `customer_segments` theo ID. Chỉ kích hoạt khi gói đọc được và mỗi khách trong lô có đúng một kết quả ban đầu hợp lệ.

## 4. Gán cụm khi sử dụng ứng dụng

```mermaid
flowchart TD
    A["React gửi hồ sơ hoặc ID"] --> B{"Pydantic kiểm tra đầu vào"}
    B -->|Sai| C["422 và trường cần sửa"]
    B -->|Hợp lệ| D["Đối chiếu khóa yêu cầu"]
    D -->|Đã xử lý| E["Trả kết quả cũ hoặc 409 nếu khác nội dung"]
    D -->|Thao tác mới| F["Tạo hoặc đọc hồ sơ trong giao dịch"]
    F -->|Chỉ lưu| G["Lưu phản hồi và commit"]
    F -->|Cần gán| H["Dùng scaler và K-Means đã lưu"]
    H --> I["Ghi nhãn, phiên bản và thời điểm"]
    I --> G
    G --> J["201 và JSON cho React"]
    F -->|Không tìm thấy khách| K["Rollback và trả lỗi"]
    H -->|Lỗi mô hình| K
    I -->|Lỗi ghi| K
    G -->|Giao dịch thất bại| K
```

| Đầu vào | Xử lý | Đầu ra |
|---|---|---|
| `POST /customers` với sáu khoản chi và danh mục tùy chọn | Kiểm tra kiểu và miền. Nếu `assign_segment=false`, chỉ tạo hồ sơ. Nếu là `true`, tạo và gán trong cùng giao dịch. | `customer_id` và `assignment` bằng null hoặc chứa nhãn, phiên bản, thời điểm. |
| `POST /cluster` với `customer_id` | Đọc sáu khoản chi từ hồ sơ đã có. Trả 404 nếu thiếu khách. | Dữ liệu gốc để gán, giữ nguyên ID. |
| Sáu khoản chi cần gán | Cố định phiên bản hoạt động cho yêu cầu. Sắp theo tên cột, đổi sang `float64`, gọi `scaler.transform` rồi `kmeans.predict`. Không fit lại khi nhận yêu cầu. | Nhãn từ 0 đến K−1. Nếu gói cần dùng chưa sẵn sàng, trả 503 và hoàn tác thao tác. |
| ID và nhãn hợp lệ | Ghi lượt gán qua SQLAlchemy. Lưu phản hồi theo `Idempotency-Key` cùng giao dịch. | Sau commit, `POST /cluster` trả `customer_id`, `segment_id`, `model_version` và `assigned_at`. Gửi lại cùng khóa và nội dung nhận kết quả cũ. |

## 5. Đọc dashboard và lịch sử

React lấy thống kê từ `GET /segments/summary` rồi dùng đúng `model_version` đó cho `GET /segments/visualization`. Với mỗi khách, chọn lượt gán mới nhất trong phiên bản theo `assigned_at` rồi `id` giảm dần. `GET /cluster-history` giữ mọi lượt gán. Vì vậy khi một khách được gán hai lần trong cùng phiên bản, lịch sử có hai dòng và biểu đồ có một điểm.

| Mã cụm | Số khách | Tỷ trọng | Fresh | Milk | Grocery | Frozen | Detergents_Paper | Delicassen | Điểm nổi bật |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Mỗi cụm một dòng | — | — | — | — | — | — | — | — | Chờ phân tích |

- **Quy mô.** Biểu đồ cột hiển thị số khách mỗi cụm. Tỷ trọng bằng số khách của cụm chia tổng số khách đã gán trong phiên bản. Nếu chưa có khách đã gán, hiển thị trạng thái trống.
- **Chi tiêu.** Sáu cột trong bảng là trung bình theo đơn vị gốc. So sánh với trung bình cùng mặt hàng của toàn bộ khách đã gán và xem thêm trung vị để phát hiện ảnh hưởng của ngoại lệ. Có thể phân tích thêm theo Channel và Region khi có dữ liệu. Chỉ đặt tên cụm sau khi đọc thống kê.
- **Phân bố.** Mỗi điểm có trục ngang PC1, trục dọc PC2 và màu theo nhãn K-Means. Dùng `pca.transform` trên dữ liệu đã chuẩn hóa bằng đúng gói của phiên bản. Ghi tỷ lệ phương sai giải thích trên mỗi trục. Hai điểm gần nhau trên hình vẫn có thể cách xa trong sáu chiều dùng để phân cụm.

Khi tích hợp, cả hai thành viên đối chiếu tổng số điểm, tổng số khách theo cụm và `assigned_customer_count` trên cùng dữ liệu. Thử tải lại lịch sử và đổi phiên bản để xác nhận nhãn và tọa độ luôn đi cùng gói đã tạo ra chúng.


## 6. Đối chiếu đầu vào và đầu ra của màn hình phân tích

| Đầu vào | Cách xử lý | Đầu ra cần kiểm tra |
|---|---|---|
| Phiên bản và các lượt gán | Lấy lượt mới nhất của mỗi khách, nối với khoản chi gốc và tổng hợp theo cụm. | Số khách, tỷ trọng, trung bình và trung vị của từng nhóm hàng. |
| Sáu khoản chi của mỗi khách đã gán | Dùng scaler và PCA của cùng phiên bản. Ghép tọa độ với nhãn đã lưu theo ID. | Một điểm cho mỗi khách, kèm mã cụm, PC1, PC2 và tỷ lệ phương sai trên hai trục. |
| Phiên bản và trang lịch sử | Truy vấn toàn bộ lượt gán theo bộ lọc, xếp thời điểm mới nhất trước. | Danh sách có ID khách, mã cụm, phiên bản và thời điểm để đối chiếu với kết quả trên form. |
