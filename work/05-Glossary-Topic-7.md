# Bảng thuật ngữ: Phân cụm khách hàng bán sỉ

Tài liệu giải thích thiết kế giữa kỳ. Các số dùng để minh họa cách đọc kết quả không phải kết quả huấn luyện. Nguồn: [Phân tích nghiệp vụ](./BA.docx), [Quy trình triển khai](../Midterm-Submission/02-Implementation-Pipeline-Topic-7.md), [Kiến trúc](../Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md), [Phân công](./04-Phan-cong-cong-viec-va-su-dung-AI.md).

## 1. Hiểu một hồ sơ khách hàng

| Thuật ngữ | Vai trò | Ý nghĩa trong dự án |
|---|---|---|
| Customer segmentation | Chia khách hàng thành các nhóm có đặc điểm tương tự. | Nhân viên kinh doanh so sánh cách phân bổ chi tiêu theo năm. Nhóm có số hiệu lớn hơn không có nghĩa là khách tốt hơn. |
| Dataset | Tập hợp các quan sát được thu thập theo cùng cấu trúc. | Có thể hình dung như một bảng: mỗi hàng là một khách, mỗi cột cho biết một thông tin về khách đó. |
| UCI Wholesale Customers | Bộ dữ liệu bán sỉ được chọn cho đề tài. | Theo tài liệu nguồn, bảng có 440 dòng và 8 cột: sáu khoản chi và hai mã danh mục. |
| CSV | Tệp văn bản lưu bảng dưới dạng các dòng và các trường ngăn cách bằng dấu phân cách. | Script đọc CSV khi nhập lô. Sau đó hệ thống lấy hồ sơ từ PostgreSQL để huấn luyện hoặc gán cụm. |
| Feature (đặc trưng) | Một đại lượng mô tả một quan sát cho mô hình. | Ví dụ, tiền mua sữa cả năm là một đặc trưng; số thứ tự của khách không mô tả thói quen mua hàng. |
| `Fresh` | Khoản chi cho đồ tươi. | Đây là số tiền cả năm, không phải số lần mua. API nhận trường `fresh` ở vị trí đầu của vector mô hình. |
| `Milk` | Khoản chi cho sản phẩm sữa. | Giá trị `milk` được so với khoản chi sữa của các khách khác khi chuẩn hóa cột này. |
| `Grocery` | Khoản chi cho hàng tạp hóa. | `grocery` là một đầu vào riêng; không dùng trường này làm tổng của cả sáu khoản chi. |
| `Frozen` | Khoản chi cho hàng đông lạnh. | Hai khách có mức chi đồ tươi giống nhau vẫn có thể khác nhau ở `frozen`. |
| `Detergents_Paper` | Khoản chi cho chất tẩy rửa và sản phẩm giấy. | Nguồn gộp hai loại hàng trong một cột. API giữ nguyên ý nghĩa này trong trường `detergents_paper`. |
| `Delicassen` | Khoản chi cho thực phẩm chế biến thuộc nhóm hàng này của nguồn. | API dùng đúng tên `delicassen` làm đặc trưng thứ sáu để dữ liệu nhập khớp gói mô hình. |
| `Channel` | Mã loại kênh bán hàng. | Hai mã 1 và 2 biểu thị hai loại khác nhau. Mã 2 không có nghĩa là mức chi cao gấp đôi, nên chỉ dùng để mô tả. |
| `Region` | Mã vùng của khách hàng. | Có thể xem một cụm gồm khách từ những vùng nào. Các mã 1–3 không phải khoảng cách địa lý để đưa vào K-Means. |
| Ma trận X | Bảng số đưa vào bước chuẩn hóa. | Với n khách, X có n hàng và sáu cột chi tiêu. Thứ tự cột phải giống nhau giữa lúc học và lúc gán khách mới. |
| Học không giám sát | Tìm cấu trúc trong dữ liệu mà không có đáp án mẫu. | Nhóm dùng mức chi để tìm các cụm rồi xem thống kê để hiểu mỗi cụm có gì nổi bật. |
| Nhãn mục tiêu `y` | Đáp án đã biết cho từng quan sát trong bài toán có giám sát. | Nguồn không cho biết mỗi khách “đúng ra” thuộc cụm nào. Nhãn gán sau huấn luyện không phải đáp án nguồn. |
| Schema | Quy ước một bản ghi có những trường gì và mỗi trường có kiểu gì. | Một hồ sơ phải có đủ sáu trường chi tiêu; thiếu `milk` khác với gửi `milk: 0`. |
| Miền giá trị | Tập các giá trị được chấp nhận cho một trường. | Chi tiêu phải là số nguyên từ 0 đến 2.147.483.647; một số nguyên âm đúng kiểu nhưng ngoài miền. |
| `float64` | Kiểu số thực dùng 64 bit để biểu diễn một giá trị. | Dữ liệu nhập là số nguyên, nhưng sau chuẩn hóa có thể là số như −0,5. Mô hình xử lý vector số thực. |
| Dòng trùng | Hai dòng có cùng nội dung ở mọi cột được so sánh. | Hai khách thật có thể chi giống nhau. Script đánh dấu để rà soát, không tự gộp họ thành một khách. |
| `source_hash` | Giá trị tính từ nội dung tệp để nhận diện lô nguồn. | Nạp lại đúng nội dung thì nhận ra cùng lô, dù chỉ nhìn tên tệp không đủ để kết luận. |
| `source_row` | Số thứ tự dòng trong lô nhập. | Cùng mã lô và cùng số dòng cho biết đây là dòng đã nhập; hai dòng giống nội dung vẫn có số dòng riêng. |
| Ngoại lệ (outlier) | Quan sát có giá trị khác xa phần lớn mẫu. | Khách chi cực nhiều cho sữa có thể kéo tâm cụm về phía mình. Cần phân biệt khách thật với lỗi nhập trước khi loại dữ liệu. |
| Phân vị | Mốc cho biết một tỷ lệ quan sát nằm ở hoặc dưới mức nào. | Phân vị 75% của chi tiêu sữa giúp đọc mức chi của khách trong tương quan với phần lớn mẫu. |
| Biểu đồ hộp | Hình tóm tắt phần giữa của phân bố và làm nổi bật các điểm nằm xa. | Xem riêng từng nhóm hàng để phát hiện khoản chi đáng kiểm tra; một điểm ngoài râu hộp chưa chứng minh dữ liệu sai. |

## 2. Từ dữ liệu đến mô hình

| Thuật ngữ | Vai trò | Ý nghĩa trong dự án |
|---|---|---|
| Pipeline | Chuỗi bước mà đầu ra của bước này trở thành đầu vào của bước sau. | Ví dụ: lấy hồ sơ trong DB, chuẩn hóa sáu khoản chi, học tâm cụm rồi lưu gói dùng lại. |
| Huấn luyện theo đợt | Học mô hình từ một tập dữ liệu được chọn tại một thời điểm. | Gửi form thêm một khách không làm dịch chuyển tâm cụm của phiên bản đang chạy. |
| StandardScaler | Học trung bình và độ phân tán của từng cột để đưa các cột về thang đo có thể so sánh. | Ví dụ cột sữa có trung bình 100 và độ lệch chuẩn 20 thì mức 140 thành `(140−100)/20 = 2`: cao hơn trung bình hai độ lệch chuẩn. |
| Ma trận Z | Bảng đặc trưng sau khi chuẩn hóa X. | Mỗi hàng vẫn đại diện cho cùng một khách. Giá trị âm nghĩa là thấp hơn trung bình của cột, không phải khách chi tiền âm. |
| `fit` | Học tham số từ dữ liệu huấn luyện. | `scaler.fit` học cách chuẩn hóa; khi K-Means được fit trên Z, nó học vị trí các tâm. |
| `transform` | Áp dụng phép biến đổi với tham số đã học. | Gửi hồ sơ mới thì scaler dùng lại trung bình và độ lệch chuẩn cũ để hồ sơ có cùng thang đo với tâm cụm. |
| `predict` | Dùng mô hình đã học để trả kết quả cho đầu vào mới. | `kmeans.predict` nhận sáu giá trị đã chuẩn hóa và trả mã của tâm gần nhất. |
| K-Means | Thuật toán luân phiên gán mỗi điểm cho tâm gần nhất và tính lại tâm từ các điểm đã gán. | Kết quả là các nhóm khách giống nhau về sáu khoản chi; muốn biết nhóm mua nhiều gì phải xem lại dữ liệu gốc. |
| K | Số cụm yêu cầu thuật toán tìm. | Thử K từ 2 đến 8 là so sánh bảy phương án. Tài liệu giữa kỳ chưa chốt số cụm cuối cùng. |
| Tâm cụm | Vector đại diện được tính bằng trung bình từng chiều của các điểm trong cụm. | Tâm có sáu tọa độ và không nhất thiết trùng với hồ sơ của một khách thật. |
| Khoảng cách Euclid | Đo khoảng cách đường thẳng giữa hai điểm trong không gian đặc trưng. | Mô hình xét chênh lệch trên cả sáu chiều đã chuẩn hóa để chọn tâm gần nhất cho một khách. |
| `k-means++` | Cách chọn tâm khởi đầu ưu tiên các điểm cách xa những tâm đã chọn. | Giúp các tâm ban đầu trải ra trong dữ liệu trước khi K-Means bắt đầu cập nhật chúng. |
| `n_init` | Số lần thử các bộ tâm ban đầu cho cùng một K. | Với `n_init=20`, thuật toán thử 20 lần khởi tạo và giữ kết quả có inertia nhỏ nhất; không phải huấn luyện 20 cụm. |
| `random_state` | Tham số đặt hạt giống cho các lựa chọn ngẫu nhiên. | Dùng 42 để tái lập lần so sánh cơ sở trong cùng điều kiện; đổi giá trị để xem kết quả nhạy với khởi tạo đến đâu. |
| Silhouette Score | So khoảng cách của mỗi điểm tới các điểm cùng cụm với khoảng cách tới cụm khác gần nhất. | Điểm gần 1 gợi ý cụm tách rõ; gần 0 gợi ý nằm ở ranh giới. Đọc cùng quy mô cụm trước khi chọn K. |
| Inertia | Tổng bình phương khoảng cách từ mỗi điểm đến tâm của chính cụm đó. | Giá trị thấp hơn nghĩa là điểm gần tâm hơn trên cùng dữ liệu; tăng K thường làm nó giảm dù cụm mới khó giải thích. |
| Elbow (điểm khuỷu) | Chỗ mà đường inertia theo K chuyển từ giảm nhanh sang giảm chậm. | Giúp nhận ra lúc thêm một cụm chỉ cải thiện ít. Nếu không có khuỷu rõ thì xem thêm Silhouette và hồ sơ cụm. |
| Accuracy | Tỷ lệ dự đoán trùng đáp án thật. | Không có `y` chuẩn để tính tỷ lệ này; không diễn giải Silhouette 0,6 thành “đúng 60%”. |
| Profiling (lập hồ sơ cụm) | Mô tả nhóm bằng các đặc điểm người dùng có thể đọc được. | So số khách và sáu khoản chi theo đơn vị gốc rồi mới đề xuất tên cụm. |
| Mean (trung bình) | Tổng các giá trị chia số quan sát. | Ba mức chi 10, 20 và 90 có trung bình 40. Một khách chi lớn có thể nâng mức trung bình của cả cụm. |
| Median (trung vị) | Giá trị giữa sau khi sắp thứ tự; nếu số quan sát chẵn thì lấy trung bình hai giá trị giữa. | Với cùng ví dụ 10, 20 và 90, trung vị là 20. So với trung bình 40 giúp nhận ra ảnh hưởng của mức 90. |
| PCA | Tạo các trục mới để biểu diễn được nhiều biến thiên của dữ liệu bằng ít chiều hơn. | Nhóm dùng hai trục để vẽ trên màn hình. Nhãn cụm vẫn được tính trong sáu chiều, nên nhìn hình không đủ để gán lại nhãn. |
| PC1 | Trục PCA giữ được nhiều biến thiên nhất. | Tọa độ ngang của một khách kết hợp thông tin từ các cột chi tiêu; nó không phải riêng số tiền mua đồ tươi. |
| PC2 | Trục vuông góc với PC1 giữ nhiều biến thiên nhất trong phần còn lại. | Tọa độ dọc giúp phân biệt những khách có vị trí ngang gần nhau. |
| `explained_variance_ratio` | Tỷ lệ biến thiên toàn bộ dữ liệu mà mỗi trục PCA giữ lại. | Ví dụ nếu một trục có tỷ lệ 0,40 thì có thể ghi 40% ở nhãn trục; đây không phải độ chính xác của mô hình. |
| Artifact | Sản phẩm được lưu sau khi huấn luyện. | Gói của một phiên bản chứa scaler, K-Means và PCA đã học; backend cần đúng gói để tái hiện kết quả. |
| joblib | Thư viện lưu và đọc lại đối tượng Python. | Nhóm dùng joblib để lưu gói mô hình nội bộ và tải lại mà không cần huấn luyện mỗi lần mở ứng dụng. |
| Metadata | Thông tin mô tả một gói dữ liệu hoặc mô hình. | Thứ tự cột, K, seed và phiên bản thư viện giúp Phúc kiểm tra cách dùng đúng gói Vỹ bàn giao. |
| Inference (suy luận) | Dùng mô hình đã huấn luyện để xử lý một trường hợp cụ thể. | Khi người dùng chọn gán cụm, backend chuẩn hóa hồ sơ rồi dự đoán nhãn bằng gói đang hoạt động. |
| `model_version` | Mã nhận diện phiên bản đã tạo ra kết quả. | Phải lưu cùng nhãn: cụm 1 ở phiên bản mới không mặc nhiên có cùng đặc điểm với cụm 1 ở bản cũ. |
| Cache | Giữ thứ đã nạp ở nơi có thể dùng lại nhanh. | Backend giữ gói theo mã phiên bản để nhiều yêu cầu liên tiếp không phải đọc cùng tệp từ đĩa. |
| pandas | Thư viện Python xử lý dữ liệu dạng bảng theo hàng và cột. | Có thể nhóm khách theo nhãn và tính thống kê trên từng cột chi tiêu gốc. |
| NumPy | Thư viện tính toán với mảng số nhiều chiều. | Biểu diễn sáu khoản chi của nhiều khách thành ma trận `float64` cho các bước tính toán. |
| scikit-learn | Thư viện Python cung cấp các thuật toán học máy và công cụ đánh giá. | Cung cấp StandardScaler, K-Means và PCA để nhóm tự huấn luyện trên lô dữ liệu đã chọn. |

## 3. Lưu hồ sơ và kết quả

| Thuật ngữ | Vai trò | Ý nghĩa trong dự án |
|---|---|---|
| PostgreSQL | Hệ thống lưu dữ liệu trong các bảng có thể liên kết với nhau. | Khi mở lại ứng dụng, người dùng vẫn tra được hồ sơ khách và những lần khách đó đã được gán cụm. |
| ORM | Cách ánh xạ một dòng trong bảng thành một đối tượng trong chương trình. | Backend có thể đọc các trường của một hồ sơ khách bằng mã Python thay vì tự ghép kết quả từ từng cột. |
| SQLAlchemy | Thư viện Python hỗ trợ truy vấn, ánh xạ bảng và quản lý giao dịch. | Script huấn luyện lấy đúng lô khách qua SQLAlchemy; API cũng dùng thư viện này để lưu kết quả gán. |
| psycopg | Trình điều khiển giúp chương trình Python giao tiếp với PostgreSQL. | Khi SQLAlchemy tạo lệnh truy vấn, psycopg chuyển lệnh đến máy chủ DB và nhận kết quả trả về. |
| `customers` | Bảng lưu một hồ sơ cho mỗi khách. | Cùng một khách có thể được gán nhiều lần mà không cần sao chép sáu khoản chi thành hồ sơ mới. |
| `model_versions` | Bảng đăng ký các phiên bản mô hình. | Backend tra bảng này để biết gói cần tải và phiên bản nào đang hoạt động. |
| `customer_segments` | Bảng ghi từng lần một khách được gán cụm. | Mỗi dòng giữ ID khách, nhãn, phiên bản và thời điểm; gán lại sẽ thêm một dòng lịch sử. |
| `api_operations` | Bảng lưu dấu vết và phản hồi của thao tác API ghi dữ liệu. | Nếu lần đầu đã lưu thành công nhưng trình duyệt mất kết nối, backend có thể trả lại phản hồi cũ. |
| PK (khóa chính) | Giá trị xác định duy nhất một dòng trong bảng. | Hai khách chi tiêu giống hệt nhau vẫn có hai ID riêng trong `customers`. |
| FK (khóa ngoại) | Giá trị phải tham chiếu được đến một dòng trong bảng liên quan. | Không thể lưu lượt gán trỏ tới một ID khách không tồn tại trong `customers`. |
| UNIQUE | Ràng buộc không cho phép lặp lại khóa được chỉ định. | Cặp mã lô và số dòng nguồn chỉ được nhập một lần; quy tắc này vẫn giữ được hai khách có cùng mức chi. |
| CHECK | Điều kiện cơ sở dữ liệu kiểm tra khi ghi một dòng. | Chẳng hạn, DB từ chối nhãn cụm âm kể cả khi dữ liệu đến từ script thay vì form. |
| NOT NULL | Quy định một trường bắt buộc phải có giá trị. | Cột chi tiêu có thể chứa số 0 nếu khách không chi cho mặt hàng đó; để trống lại không hợp lệ. |
| Chỉ mục (index) | Cấu trúc giúp tìm dòng theo một số cột mà không phải dò toàn bảng. | Chỉ mục theo phiên bản, khách và thời điểm hỗ trợ tìm lần gán gần nhất của khách trên dashboard. |
| Transaction (giao dịch) | Gộp nhiều thay đổi để cơ sở dữ liệu xác nhận tất cả cùng nhau. | Với “Lưu và gán cụm”, tạo hồ sơ, ghi nhãn và lưu phản hồi là các phần của cùng một thao tác. |
| Commit | Xác nhận các thay đổi của giao dịch vào cơ sở dữ liệu. | API chỉ báo tạo thành công sau commit. Lúc đó, người dùng có thể tải lại danh sách để thấy hồ sơ vừa tạo. |
| Rollback | Hủy các thay đổi chưa commit của giao dịch đang xử lý. | Nếu tạo hồ sơ xong nhưng không tải được mô hình để gán, rollback bỏ hồ sơ vừa tạo; các hồ sơ đã lưu trước đó vẫn còn. |
| Migration | Bước thay đổi cấu trúc DB được ghi lại để có thể áp dụng ở môi trường khác. | Ví dụ khi thêm bảng lịch sử, cả hai thành viên chạy cùng migration để tạo các cột và khóa giống nhau. |
| Alembic | Công cụ quản lý và chạy migration cho dự án dùng SQLAlchemy. | Công cụ theo dõi DB đã áp dụng bước nào, giúp nhóm nâng cấu trúc DB đúng thứ tự. |

## 4. Từ biểu mẫu đến phản hồi API

Đọc cùng [sơ đồ gán cụm](./implementation-pipeline-diagrams/04-segment-assignment.svg): thử theo một yêu cầu từ lúc người dùng bấm nút đến khi nhận được kết quả. Các nhánh lỗi cho biết khi nào cần sửa dữ liệu và khi nào có thể gửi lại.

| Thuật ngữ | Vai trò | Ý nghĩa trong dự án |
|---|---|---|
| FastAPI | Công cụ xây dựng dịch vụ web bằng Python. | Nhận yêu cầu từ React, gọi phần xử lý phù hợp và trả kết quả như ID khách hoặc nhãn cụm. |
| Pydantic | Đối chiếu dữ liệu nhận được với cấu trúc và kiểu đã khai báo. | Nếu người dùng gửi `milk: -5`, yêu cầu bị từ chối trước khi hệ thống tạo hồ sơ. |
| Uvicorn | Chương trình chạy ứng dụng web Python và lắng nghe yêu cầu đến. | Khi khởi động backend, Uvicorn tiếp nhận kết nối rồi chuyển yêu cầu đến ứng dụng FastAPI. |
| ASGI | Quy ước để máy chủ web và ứng dụng Python trao đổi yêu cầu và phản hồi. | Uvicorn và FastAPI dùng chung quy ước này; frontend không cần biết chi tiết đó để gọi API. |
| Hợp đồng API | Thỏa thuận về dữ liệu được gửi, kết quả nhận và cách báo lỗi. | Chẳng hạn, khi chỉ lưu hồ sơ, React biết sẽ nhận ID mới và `assignment` có giá trị `null`. |
| REST | Cách thiết kế giao tiếp web quanh tài nguyên và các phương thức HTTP. | Giao diện đọc danh sách bằng GET và gửi hồ sơ mới bằng POST, thay vì kết nối trực tiếp vào PostgreSQL. |
| JSON | Định dạng văn bản biểu diễn dữ liệu bằng trường có tên, giá trị và danh sách. | Khi gán lại khách đã có, React gửi nội dung như `{"customer_id":441}` thay vì gửi lại cả sáu khoản chi. |
| Endpoint | Một điểm truy cập xác định bằng phương thức và đường dẫn. | `GET /customers` và `POST /customers` cùng đường dẫn nhưng thực hiện hai việc khác nhau. |
| `GET /health` | Kiểm tra dịch vụ web có trả lời không. | Theo hợp đồng, phản hồi bình thường là `{"status":"ok"}`; riêng phản hồi này chưa xác nhận mô hình gán cụm hoạt động. |
| `GET /customers` | Đọc một trang danh sách khách. | Người dùng vẫn thấy khách chưa được gán; dòng đó hiển thị “Chưa gán”. |
| `POST /customers` | Tạo hồ sơ từ sáu khoản chi người dùng nhập. | Form có thể yêu cầu chỉ lưu hoặc tạo và gán cụm ngay trong một giao dịch. |
| `assign_segment` | Trường đúng/sai điều khiển lựa chọn gán ngay khi tạo. | Nếu là `false`, hệ thống bỏ qua bước chạy mô hình; nếu là `true`, tạo hồ sơ chỉ thành công khi gán cũng thành công. |
| `POST /cluster` | Gán cụm cho một hồ sơ đã lưu. | Backend nhận ID, tự đọc sáu khoản chi từ DB, rồi ghi thêm lượt gán bằng phiên bản hoạt động. |
| `Idempotency-Key` | Mã nhận diện một thao tác để phân biệt thử lại với yêu cầu mới. | Khi mất mạng sau khi bấm Lưu, React gửi lại cùng khóa và nội dung. Nếu đã commit, backend trả kết quả cũ thay vì tạo thêm khách. |
| HTTP 200 | Mã phản hồi cho biết yêu cầu thành công. | Khi đọc danh sách khách, giao diện có thể nhận 200 với danh sách rỗng: truy vấn thành công nhưng chưa có khách. |
| HTTP 201 | Mã phản hồi cho biết một tài nguyên mới đã được tạo. | Sau khi gán thành công, tài nguyên mới có thể là một lượt gán cho khách đã có, không nhất thiết là khách mới. |
| HTTP 404 | Không tìm thấy tài nguyên được yêu cầu. | Gửi ID khách không tồn tại để gán cụm thì không có lượt gán nào được tạo; cần kiểm tra lại ID. |
| HTTP 409 | Yêu cầu xung đột với thông tin hệ thống đã ghi. | Nếu cùng khóa yêu cầu nhưng đổi khoản chi, backend không coi đây là lần thử lại. Một thao tác mới cần khóa mới. |
| HTTP 422 | Dữ liệu gửi lên không thỏa quy tắc của endpoint. | Ví dụ thiếu trường `frozen`; giao diện chỉ rõ ô cần sửa và giữ các khoản chi còn lại. |
| HTTP 503 | Dịch vụ tạm thời không thể hoàn thành yêu cầu. | Nếu gói mô hình chưa sẵn sàng, người dùng có thể giữ hồ sơ trên form và thử lại sau khi dịch vụ phục hồi. |

## 5. Đọc kết quả và kiểm thử

| Thuật ngữ | Vai trò | Ý nghĩa trong dự án |
|---|---|---|
| Dashboard | Màn hình tổng hợp số liệu để người dùng so sánh nhanh. | Đếm mỗi khách một lần trong phiên bản đã chọn, dù khách có nhiều lượt gán. |
| `GET /segments/summary` | Trả số lượng, tỷ trọng và đặc điểm chi tiêu của từng cụm. | Nếu 20 trong 100 khách đã gán thuộc một cụm, tỷ trọng API trả là 0,2 và giao diện hiển thị 20%. |
| Scatter plot (biểu đồ phân tán) | Dùng vị trí của từng điểm trên hai trục để thể hiện phân bố. | Mỗi điểm là một khách, màu là nhãn cụm. Hai điểm cùng màu không nhất thiết có cùng khoản chi. |
| `GET /segments/visualization` | Trả tọa độ và nhãn để giao diện vẽ từng điểm. | React gửi cùng phiên bản nhận từ bảng tổng hợp để số điểm và màu khớp với số khách theo cụm. |
| Lịch sử gán | Danh sách các sự kiện gán cụm theo thời gian. | Nếu một khách được gán hai lần bằng hai thao tác riêng, lịch sử giữ hai dòng để tra cứu. |
| `GET /cluster-history` | Đọc các lượt gán, có thể lọc theo phiên bản. | Mở màn hình lịch sử sau khi gửi form để đối chiếu ID, thời điểm và phiên bản vừa dùng. |
| Phân trang | Chia danh sách kết quả thành nhiều phần nhỏ. | Người dùng có thể xem tiếp lịch sử mà trình duyệt không phải tải toàn bộ bản ghi ngay từ đầu. |
| `page` | Số thứ tự trang cần lấy. | Trang đầu là 1; khi bấm “Trang sau”, giao diện yêu cầu trang 2 với cùng bộ lọc. |
| `page_size` | Số bản ghi tối đa yêu cầu trên mỗi trang. | Mặc định 20, tối đa 100. Trang cuối có thể trả ít hơn số này. |
| React | Thư viện xây dựng giao diện từ các thành phần có thể cập nhật theo dữ liệu. | Form hiển thị ID và nhãn khi API trả thành công, hoặc giữ nội dung để người dùng sửa nếu có lỗi. |
| Vite | Công cụ chạy môi trường phát triển và đóng gói frontend. | Nhóm dùng Vite để chạy giao diện React khi làm việc và tạo các tệp giao diện để triển khai. |
| Fetch API | Công cụ sẵn có của trình duyệt để gửi yêu cầu HTTP. | Khi người dùng bấm Lưu, frontend dùng Fetch gửi JSON và đọc mã phản hồi trước khi hiện thông báo. |
| Chart.js | Thư viện vẽ biểu đồ từ dữ liệu giao diện cung cấp. | Vẽ cột quy mô cụm hoặc các điểm PCA; việc học tâm và tính tọa độ do phần ML đảm nhiệm. |
| pytest | Công cụ chạy các ca kiểm thử Python và đối chiếu kết quả mong đợi. | Có thể kiểm tra rằng gửi lại cùng thao tác không làm số hồ sơ trong DB tăng lần thứ hai. |
| HTTPX | Thư viện Python gửi yêu cầu HTTP. | Trong kiểm thử API, gửi body và header giống trình duyệt rồi đọc mã trạng thái và nội dung JSON trả về. |
| Kiểm thử đầu cuối | Kiểm tra trọn một hành trình người dùng qua các thành phần thật của hệ thống. | Nhập khách trên form, chọn gán, mở lại lịch sử và kiểm tra đúng ID cùng phiên bản vừa thấy trên form. |

## 6. Tài liệu và bàn giao

| Thuật ngữ | Vai trò | Ý nghĩa trong dự án |
|---|---|---|
| Implementation Pipeline | Tài liệu diễn giải quy trình triển khai theo thứ tự thực hiện. | Người đọc có thể lần từ một dòng CSV đến hồ sơ trong DB và từ hồ sơ đến kết quả trên màn hình. |
| Input (đầu vào) | Thông tin phải có để một bước bắt đầu. | Để gán lại khách đã có, đầu vào từ giao diện chỉ cần ID khách và khóa yêu cầu. |
| Process (xử lý) | Các phép kiểm tra hoặc biến đổi thực hiện trên đầu vào. | Ở bước gán, backend lấy khoản chi, sắp đúng thứ tự, chuẩn hóa rồi tìm tâm gần nhất. |
| Output (đầu ra) | Kết quả của một bước để người dùng hoặc bước sau sử dụng. | Sau khi lưu lượt gán thành công, API trả ID khách, nhãn, phiên bản và thời điểm. |
| Mermaid | Cách viết sơ đồ bằng văn bản trong Markdown. | Tài liệu kiến trúc dùng Mermaid để mô tả kết nối giữa React, backend và DB. |
| draw.io | Công cụ chỉnh sửa các khối, chữ và mũi tên của sơ đồ. | Muốn thay đổi các bước trong sơ đồ gán cụm, có thể sửa bản nguồn `.drawio` rồi xuất hình mới. |
| SVG | Định dạng ảnh vector lưu hình bằng đường nét và chữ. | Markdown nhúng ảnh SVG đã xuất để người đọc phóng to sơ đồ mà chữ và đường nối vẫn rõ. |
| A1–A9 | Ký hiệu nhóm nhiệm vụ về dữ liệu và ML của Nguyễn Tuấn Vỹ. | Tra mã để biết phần cần bàn giao; chẳng hạn A6 là kế hoạch đánh giá các giá trị K. |
| B1–B9 | Ký hiệu nhóm nhiệm vụ về hệ thống của Nguyễn Hoàng Trọng Phúc. | Ví dụ B5 phụ trách tích hợp mô hình đã lưu để API có thể gán cụm cho hồ sơ thật. |
| Bàn giao | Chuyển sản phẩm cùng hướng dẫn và tiêu chí để người nhận kiểm tra. | Vỹ giao gói và thứ tự cột; Phúc nạp lại và so nhãn trên cùng đầu vào trước khi kích hoạt. |
| AI Prompt Log | Nhật ký ghi yêu cầu đã gửi cho AI, phần sử dụng và việc phải kiểm chứng. | Bản nháp do AI hỗ trợ được ghi riêng với kết quả thực nghiệm; chỉ công bố chỉ số sau khi nhóm tự chạy và xác nhận. |