# Bài thực hành phân nhóm khách hàng bán sỉ bằng K-Means

**Topic 7 · Customer Segmentation and Analytics Web Application**

Nguyễn Tuấn Vỹ · Nguyễn Hoàng Trọng Phúc

**Công cụ** · Python 3.12, uv, scikit-learn, PostgreSQL 17, SQLAlchemy, FastAPI, React và Vite

**Dữ liệu** · [UCI Wholesale Customers](https://archive.ics.uci.edu/dataset/292/wholesale+customers), 440 khách hàng

**Đối tượng** · Sinh viên muốn tự chạy một bài toán học không giám sát, từ tệp CSV đến ứng dụng web.

> **Đã cài và kích hoạt mô hình?** Bật PostgreSQL, mở PowerShell ở thư mục chứa `main.py`, chạy `uv run python main.py` rồi mở [trang tổng quan](http://127.0.0.1:5173/). Nếu trang đã chạy, mở thẳng liên kết. Không cần huấn luyện lại mỗi lần mở máy.

![Ứng dụng hiển thị tỷ trọng khách hàng và chi tiêu của ba cụm](docs/analysis/wholesale-v1/overview.png)

[Chuẩn bị môi trường](#phan-a) · [Dữ liệu và mô hình](#phan-b) · [Chạy ứng dụng](#phan-c) · [Kiểm thử và thực hành](#phan-d) · [Xử lý lỗi](#loi)

## 1. Mục tiêu bài thực hành

Sau khi hoàn thành, bạn có thể tự làm và giải thích năm việc sau.

1. Kiểm tra tệp 440 khách, nhập vào PostgreSQL và chứng minh nhập lại không nhân đôi hồ sơ.
2. Tạo ma trận 440 × 6 theo đúng thứ tự cột, giải thích vì sao bỏ hai mã danh mục khỏi phép tính khoảng cách.
3. Huấn luyện K-Means, đọc Silhouette, Inertia và ARI để bảo vệ lựa chọn K.
4. Dùng lại bộ biến đổi và các tâm cụm đã lưu để gán khách mới, đọc cảnh báo và giải thích kết quả.
5. Đối chiếu số liệu giữa PostgreSQL, API, biểu đồ, lịch sử và tệp xuất CSV.

## 2. Bài toán của nhân viên kinh doanh

Hai khách cùng chi 1.000 đơn vị. Khách A dành 800 cho đồ tươi và 200 cho đồ đông lạnh. Khách B mua theo tỷ lệ ngược lại. Nếu chỉ xếp theo tổng chi, hai khách đứng ngang nhau. Muốn thấy sự khác biệt trong cách mua, ta giữ riêng số tiền của từng nhóm hàng.

Ở cuối bài, bạn sẽ trả lời được câu hỏi **vì sao 145 trong 440 khách lại chiếm hơn một nửa tổng chi tiêu?** Hãy bắt đầu bằng cách xem nhóm hàng nào có trung vị cao, sau đó mở một khách cụ thể để so sánh.

### Dữ liệu đi qua hệ thống như thế nào?

```mermaid
flowchart LR
  A[CSV gốc] --> B[Kiểm tra và nhập]
  B --> C[(PostgreSQL)]
  C --> D[Huấn luyện theo lô]
  D --> E[Mô hình và metadata]
  E --> F[Kích hoạt và gán cụm]
  F --> C
  G[React] <-->|HTTP| H[FastAPI]
  H <-->|SQLAlchemy| C
  E -->|Suy luận| H
```

Có hai thời điểm cần phân biệt. Lúc **huấn luyện**, chương trình học cách chuẩn hóa và tìm tâm cụm từ lô nguồn. Lúc **sử dụng**, API chỉ áp dụng các phép biến đổi đã lưu. Thêm một khách có thể làm thay đổi thống kê trên web, còn các tâm cụm giữ nguyên cho đến khi đổi mô hình.

---

<a id="phan-a"></a>
## PHẦN A — Chuẩn bị môi trường

### 3. Bước 1 — Kiểm tra công cụ và thư mục làm việc

Cài [uv](https://docs.astral.sh/uv/getting-started/installation/), [Node.js 24 LTS](https://nodejs.org/) và [PostgreSQL 17](https://www.postgresql.org/download/windows/). Khi cài PostgreSQL, ghi nhớ mật khẩu của tài khoản `postgres` và cổng đã chọn. pgAdmin là công cụ quản lý, dịch vụ PostgreSQL mới là nơi ứng dụng kết nối.

Mở thư mục dự án trong VS Code, chọn **Terminal → New Terminal**. Tất cả lệnh dưới đây chạy từ thư mục gốc trong PowerShell.

```powershell
Get-Location
Test-Path .\main.py
Test-Path .\frontend\package.json
uv --version
node --version
npm.cmd --version
Get-Service *postgres*
```

Hai lệnh `Test-Path` phải trả về `True`. Dịch vụ PostgreSQL cần ở trạng thái `Running`. Nếu dịch vụ đang dừng, vào `services.msc`, tìm PostgreSQL 17 và chọn **Start**.

### 4. Bước 2 — Cài thư viện theo phiên bản đã khóa

```powershell
uv sync --frozen
npm.cmd ci --prefix frontend
uv run python -c "import sys, sklearn, numpy, joblib; print(sys.version); print(sklearn.__version__, numpy.__version__, joblib.__version__)"
```

- `uv sync --frozen` sử dụng `uv.lock` và tạo môi trường `.venv`. Dùng `uv run` để chạy đúng Python của dự án.
- `npm.cmd ci` cài lại các gói trong `frontend/node_modules` theo `package-lock.json`. Dừng Vite trước khi cài lại. Hậu tố `.cmd` giúp chạy trên PowerShell khi Windows chặn `npm.ps1`.
- Bản tạo `wholesale-v1` dùng scikit-learn 1.10.0, NumPy 2.5.5 và joblib 1.6.0. Khi mở gói, backend kiểm tra cả ba phiên bản.

### 5. Bước 3 — Tạo cơ sở dữ liệu

```powershell
uv run python -m scripts.setup_db
uv run alembic current
```

Lần đầu, nhập mật khẩu PostgreSQL khi được hỏi. Con trỏ không di chuyển khi gõ mật khẩu là bình thường. Nếu dùng tên tài khoản hoặc cổng khác, tạo `.env` từ `.env.example` trước khi chạy, điều chỉnh cả hai URL. Giữ nguyên `YOUR_PASSWORD` để chương trình hỏi và mã hóa các ký tự đặc biệt trong mật khẩu. Giữ `.env` trên máy cá nhân.

| Thành phần | Dùng để làm gì? |
|---|---|
| `customer_segmentation` | Lưu dữ liệu ứng dụng và lịch sử gán cụm |
| `customer_segmentation_test` | Chạy pytest trên PostgreSQL riêng, các bảng có thể bị xóa và tạo lại |
| `customers` | Lưu sáu khoản chi, kênh, vùng và định danh dòng nguồn |
| `model_versions` | Lưu phiên bản, metadata và trạng thái kích hoạt |
| `customer_segments` | Mỗi lượt gán là một bản ghi gắn với khách và phiên bản |
| `api_operations` | Ghi kết quả thao tác để xử lý trường hợp gửi lại yêu cầu |

**Tự kiểm tra.** Alembic phải báo migration hiện hành ở `head`. Trong pgAdmin, chọn database chính, mở **Query Tool** và chạy câu lệnh sau.

```sql
SELECT current_database(), COUNT(*) AS so_khach FROM customers;
```

Máy mới cài có 0 khách. Nếu đã có dữ liệu, giữ nguyên và đối chiếu lô nguồn ở bước tiếp theo.

---

<a id="phan-b"></a>
## PHẦN B — Hiểu dữ liệu và huấn luyện mô hình

### 6. Bước 4 — Đọc dòng đầu tiên và nhập dữ liệu

```powershell
Get-Content data/wholesale.csv -TotalCount 2
Get-FileHash data/wholesale.csv -Algorithm SHA256
```

```csv
Channel,Region,Fresh,Milk,Grocery,Frozen,Detergents_Paper,Delicassen
2,3,12669,9656,7561,214,2674,1338
```

| Cột trong API | Dòng đầu tiên | Ý nghĩa |
|---|---:|---|
| `fresh` | 12.669 | Đồ tươi |
| `milk` | 9.656 | Sữa |
| `grocery` | 7.561 | Tạp hóa |
| `frozen` | 214 | Đồ đông lạnh |
| `detergents_paper` | 2.674 | Chất tẩy rửa và giấy |
| `delicassen` | 1.338 | Thực phẩm chế biến, giữ cách viết của UCI |
| `channel` | 2 | Kênh bán lẻ |
| `region` | 3 | Vùng khác ngoài Lisbon và Porto |

Sáu khoản chi cộng lại bằng **34.112 đơn vị tiền tệ của nguồn**. Không có căn cứ để tự gắn VND hoặc USD. Mã vùng 3 không biểu thị mức chi gấp ba vùng 1. Vì vậy, kênh và vùng chỉ dùng để lọc, mô tả.

**Thử nhập hai lần liên tiếp.**

```powershell
uv run python -m scripts.import_customers
uv run python -m scripts.import_customers
```

Kết quả khi bắt đầu từ database trống:

```text
Thêm 440, đã có 0, tổng 440. Dòng trùng nội dung: 0.
Thêm 0, đã có 440, tổng 440. Dòng trùng nội dung: 0.
```

[ml/dataset.py](ml/dataset.py) kiểm tra tiêu đề, số cột, số nguyên, khoảng giá trị và SHA-256. [scripts/import_customers.py](scripts/import_customers.py) dùng cặp `source_hash` và `source_row`. Dòng dữ liệu đầu tiên có `source_row = 1`, nằm ở dòng 2 của CSV. Hai khách mua giống nhau vẫn có thể là hai người khác nhau.

```sql
SELECT source_hash, COUNT(*) AS so_dong, COUNT(DISTINCT source_row) AS so_thu_tu
FROM customers WHERE source_hash IS NOT NULL GROUP BY source_hash;
```

Cả hai cột đếm phải bằng 440 với lô UCI. Khách thêm qua giao diện có hai trường nguồn để trống và không lọt vào lô huấn luyện.

### 7. Bước 5 — Từ ma trận X đến khoảng cách

Thứ tự cột lấy từ [ml/feature_schema.py](ml/feature_schema.py). Mỗi hàng của X chứa sáu khoản chi. Không có cột nhãn đúng `y`.

```python
# Đoạn minh họa để chạy trong Python, không cần tạo file mới
import numpy as np

x = np.array([12669, 9656, 7561, 214, 2674, 1338], dtype=np.float64)
print(x.shape, x.sum())           # (6,) 34112.0
print(x.reshape(1, -1).shape)     # (1, 6)
print(np.log1p([0, 99, 9999]))    # xấp xỉ [0, 4.605, 9.210]
```

Trong mẫu này, trung vị chi đồ tươi là 8.504, còn giá trị lớn nhất lên đến 112.151. Nếu dùng trực tiếp khoảng cách Euclid, vài khách có mức chi rất lớn dễ kéo tâm cụm về phía họ.

![Biểu đồ hộp của sáu khoản chi trên thang gốc](docs/analysis/wholesale-v1/boxplot.png)

1. `log1p(x)` tính log tự nhiên của `1 + x`. Khoản chi bằng 0 vẫn hợp lệ. Khoảng cách giữa các số lớn được thu hẹp.
2. `StandardScaler` trừ trung bình rồi chia cho độ lệch chuẩn từng cột sau biến đổi. Các thống kê này được lưu để dùng cho khách mới.
3. K-Means chọn K tâm ban đầu bằng `k-means++`, gán từng điểm vào tâm gần nhất, rồi cập nhật tâm bằng trung bình các điểm trong cụm. Quá trình lặp đến khi hội tụ hoặc đạt giới hạn.
4. PCA chiếu sáu chiều xuống hai trục để vẽ. Việc gán cụm vẫn dùng đủ sáu chiều.

**Tại sao giữ ngoại lệ?** Một khách mua số lượng lớn có thể là khách hợp lệ. Đồ thị hộp chỉ ra giá trị nên rà soát. Ngưỡng cảnh báo trong ứng dụng lại dựa trên khoảng cách đa chiều đến tâm gần nhất.

### 8. Bước 6 — Huấn luyện, đánh giá và đóng gói

```powershell
uv run python -m scripts.train_model
uv run python -m ml.contract ml/artifacts/wholesale-v1
```

Lệnh đầu đọc đúng lô UCI từ PostgreSQL qua SQLAlchemy, sắp theo ID rồi gọi [ml/train.py](ml/train.py). Với mỗi cách tiền xử lý, chương trình thử K từ 2 đến 8. Seed cơ sở là 42, mỗi K chạy 20 lần khởi tạo. Chương trình có thể im lặng trong lúc đánh giá 1.400 lần lấy mẫu lại.

| Đọc chỉ số | Câu hỏi cần trả lời |
|---|---|
| Silhouette | Khách có gần những người cùng cụm hơn cụm lân cận không? Gần 1 là tách rõ. |
| Inertia | Tổng bình phương khoảng cách tới tâm giảm bao nhiêu khi thêm một cụm? |
| ARI | Lấy mẫu lại rồi huấn luyện lại có giữ được cách chia cũ không? 1 là trùng khớp, kể cả khi tên nhãn bị hoán đổi. |
| Quy mô | Cụm nhỏ nhất có đủ khách để mô tả bằng thống kê không? |

**Kết quả thực nghiệm của `wholesale-v1`**

| Tiền xử lý | K | Silhouette | Inertia | ARI trung bình | Số khách theo mã cụm |
|---|---:|---:|---:|---:|---|
| StandardScaler | 3 | 0,548 | 1.608,4 | 0,549 | 2 / 45 / 393 |
| log1p + StandardScaler | 2 | 0,290 | 1.844,1 | 0,901 | 188 / 252 |
| **log1p + StandardScaler** | **3** | **0,258** | **1.553,4** | **0,759** | **145 / 83 / 212** |
| log1p + StandardScaler | 4 | 0,188 | 1.386,9 | 0,634 | 118 / 129 / 61 / 132 |

Khi chỉ chuẩn hóa, K = 3 tạo ra một cụm có đúng hai khách. Sau khi dùng log1p, K = 2 ổn định nhất trong ba phương án trên. Nhóm chọn **K = 3** để tách nhóm chi lớn ở nhiều ngành hàng khỏi nhóm tập trung vào tạp hóa, sữa và tẩy rửa. K = 4 làm giảm cả Silhouette và ARI. Đây là lựa chọn phục vụ phân tích, được đặt trong mã huấn luyện.

ARI ở phân vị 10% của phương án đã chọn chỉ khoảng 0,349. Ranh giới cụm có thể thay đổi đáng kể khi lấy mẫu lại. Chỉ so sánh Silhouette và Inertia trong cùng không gian biến đổi. Đây là đánh giá nội bộ trên 440 khách của một nguồn, không có nhãn chuẩn để tính Accuracy.

[Bảng đầy đủ 14 phương án, phân vị và tương quan](docs/analysis/wholesale-v1/README.md)

**Kiểm tra đầu ra.** Trong `ml/artifacts/wholesale-v1/`, tệp `model.joblib` chứa bộ tiền xử lý, K-Means và PCA. Tệp `metadata.json` lưu thứ tự đặc trưng, tên cụm, seed, phiên bản thư viện, mã băm, kết quả đánh giá và ngưỡng cảnh báo. Khi huấn luyện xong, chương trình tải lại gói và kiểm tra đủ 440 nhãn. Lệnh kiểm tra thứ hai phải báo `Gói đạt, sẵn sàng để ghép.`

Chỉ tải gói do chính bạn tạo từ mã tin cậy. Joblib có thể thực thi mã khi mở. Gói được tạo cục bộ và không đưa lên Git.

---

<a id="phan-c"></a>
## PHẦN C — Chạy ứng dụng và đọc kết quả

### 9. Bước 7 — Kích hoạt phiên bản

```powershell
uv run python -m scripts.activate_model wholesale-v1
uv run python -m scripts.analyze wholesale-v1
```

Lệnh kích hoạt kiểm tra gói, đăng ký phiên bản, gán cụm cho khách và chuyển phiên bản hoạt động trong cùng giao dịch. Nếu có lỗi, giao dịch được hoàn tác. Kích hoạt lại cùng phiên bản chỉ bổ sung những khách chưa được gán ở phiên bản đó.

Lệnh phân tích tạo lại [báo cáo](docs/analysis/wholesale-v1/README.md), biểu đồ hộp và ma trận tương quan trong `docs/analysis/wholesale-v1/`. Báo cáo dùng riêng lô gốc. Trang tổng quan có thể bao gồm cả khách mới do bạn nhập.

| Mã | Cụm | Khách | Tỷ trọng chi | Trung vị tổng chi |
|---:|---|---:|---:|---:|
| 0 | Chi lớn, đa ngành hàng | 145 | 52,8% | 46.100 |
| 1 | Tạp hóa, sữa và tẩy rửa | 83 | 16,6% | 27.251 |
| 2 | Đồ tươi và đông lạnh | 212 | 30,6% | 18.498 |

Mã cụm được sắp theo trung vị tổng chi giảm dần. Để tính cột cuối, cộng sáu khoản của từng khách trước, rồi lấy trung vị trong cụm. Cộng sáu trung vị theo mặt hàng sẽ cho kết quả khác.

**Trả lời câu hỏi đầu bài.** Cụm 0 chỉ chiếm khoảng 33% khách. Trung vị tổng chi của nhóm này cao gấp khoảng 2,49 lần cụm 2. Tỷ trọng 52,8% được tính bằng tổng chi thực tế của 145 khách chia cho tổng chi của cả 440 khách.

### 10. Bước 8 — Mở web

```powershell
uv run python main.py
```

Giữ cửa sổ PowerShell này mở. Dùng một cửa sổ thứ hai nếu cần chạy thêm lệnh. `main.py` khởi động cả FastAPI và Vite. Dùng `Ctrl+C` trong cửa sổ đã chạy lệnh để dừng cả hai.

| Địa chỉ | Kết quả cần thấy |
|---|---|
| [Web trên cổng 5173](http://127.0.0.1:5173/) | Tổng quan ba cụm |
| [Swagger UI](http://127.0.0.1:8000/docs) | Tài liệu tương tác của 11 thao tác API |
| [GET /health](http://127.0.0.1:8000/health) | API trả về `ok` |
| [GET /ready](http://127.0.0.1:8000/ready) | `ready` và `wholesale-v1` |

Máy mới cần thực hiện các bước cài đặt, nhập, huấn luyện và kích hoạt trước. Từ lần sau chỉ chạy `uv run python main.py`. Ứng dụng dành cho máy cá nhân, chưa có đăng nhập hoặc phân quyền. Giữ địa chỉ lắng nghe ở `127.0.0.1`.

### 11. Bước 9 — Đi từ tổng quan đến một khách cụ thể

1. **Tổng quan.** Chọn phiên bản `wholesale-v1`. So sánh hai thanh số khách và chi tiêu. Nhấn phần màu xanh dương hoặc **Xem 145 khách**.
2. **Khách hàng.** Kiểm tra bộ lọc cụm 0. Chọn thêm kênh hoặc vùng và bấm **Xuất CSV**. Tệp xuất bao gồm các dòng thỏa bộ lọc trên tất cả các trang. Xóa bộ lọc trước khi đối chiếu toàn bộ lô.
3. **Chi tiết khách.** Nhập mã 1 rồi chọn **Mở** trên database mới. Nếu ID được cấp khác, tìm ID theo câu SQL ngay dưới đây. Đối chiếu từng khoản với trung vị cụm và trung vị chung.
4. **Phân tích.** Đọc bảng nhiệt rồi chọn một điểm trên biểu đồ để xem hồ sơ tương ứng. PC1 và PC2 giữ khoảng 44,1% và 27,2% phương sai. Hai điểm gần nhau trên hình vẫn có thể khác nhau ở các chiều còn lại.
5. **Mô hình.** Tìm bảng `log1p + StandardScaler`, đối chiếu dòng K = 3 với bước 6.
6. **Thêm khách hàng.** Thực hành theo bước 10 nếu muốn ghi một hồ sơ mới.
7. **Lịch sử.** Kiểm tra mã khách, phiên bản, cụm và thời điểm gán. Một khách có thể có nhiều lượt gán nhưng chỉ có một điểm trên biểu đồ của mỗi phiên bản.

```sql
SELECT id, fresh, milk, grocery, frozen, detergents_paper, delicassen
FROM customers
WHERE source_row = 1
  AND source_hash = 'c3d018c643565b85cee733c4a2ac76dd76e080e857cb23f0ccfcc2e15a6c17ef';
```

![Hồ sơ khách 1 và hai nhóm hàng đóng góp nhiều nhất vào kết quả](docs/analysis/wholesale-v1/customer.png)

**Vì sao khách đầu tiên thuộc cụm 0?** Khoảng cách tới tâm 0 là 1,87, tới tâm 1 là 2,09. Với từng mặt hàng, lấy bình phương độ lệch tới tâm thứ hai trừ bình phương độ lệch tới tâm gần nhất trên dữ liệu đã biến đổi. Giá trị dương nghiêng về cụm 0. Đồ tươi và thực phẩm chế biến có hai đóng góp dương lớn nhất. Đây là cách giải thích phép tính của mô hình, không suy ra động cơ mua hàng.

[Ảnh toàn màn hình phân tích cụm và biểu đồ PCA](docs/analysis/wholesale-v1/segments.png)

### 12. Bước 10 — Gán cụm cho khách mới

**Cách thử không ghi dữ liệu.** Chạy đoạn dưới ở thư mục gốc, kể cả khi API chưa bật. Đoạn lệnh chỉ đọc gói nội bộ đã tạo ở bước 6.

```powershell
@"
import joblib
from ml.inference import assign, project

package = joblib.load("ml/artifacts/wholesale-v1/model.joblib")
X = [[12669, 9656, 7561, 214, 2674, 1338]]
labels, distances = assign(package, X)
print("Cluster:", labels[0], "Distance:", round(distances[0], 2))
print("PCA:", project(package, X))
"@ | uv run python -
```

Kết quả mong đợi là `Cluster: 0 Distance: 1.87`. Hàm `assign` chỉ biến đổi dữ liệu rồi tìm tâm gần nhất. Nếu khoảng cách vượt 4,2077 ở bản này, ứng dụng vẫn gán nhãn và cảnh báo. Ngưỡng là phân vị 99% trên lô huấn luyện, có 5 khách vượt ngưỡng.

**Cách thử có ghi dữ liệu.** Mở [Thêm khách hàng](http://127.0.0.1:5173/customers/new), nhập sáu số ở trên dưới dạng số nguyên không có dấu phân cách. Có hai lựa chọn.

- **Lưu hồ sơ** lưu khách, chưa phát sinh lượt gán. Sau đó mở hồ sơ để gán.
- **Lưu và gán cụm** tạo hồ sơ và gán trong một giao dịch. Khi thành công, kiểm tra mã khách mới ở **Lịch sử**.

Nếu nhập lại ví dụ này, hệ thống tạo một khách mới có mức chi giống khách đầu tiên. Muốn giữ nguyên 440 hồ sơ cho buổi báo cáo, hãy dùng cách thử chỉ đọc hoặc môi trường demo ở phần D.

### 13. Bước 11 — Kiểm chứng qua API và PostgreSQL

Trong cửa sổ PowerShell thứ hai, chạy:

```powershell
$api = 'http://127.0.0.1:8000'
Invoke-RestMethod "$api/ready"
$summary = Invoke-RestMethod "$api/segments/summary?model_version=wholesale-v1"
$summary.segments | Format-Table segment_id, name, count, spend_share
$chart = Invoke-RestMethod "$api/segments/visualization?model_version=wholesale-v1"
$chart.points.Count
$summary.assigned_customer_count
```

Hai số cuối phải bằng nhau, bằng 440 nếu vừa kích hoạt lần đầu trên lô gốc. Kiểm tra thêm bằng SQL:

```sql
WITH latest AS (
  SELECT DISTINCT ON (customer_id) customer_id, segment_id
  FROM customer_segments
  WHERE model_version = 'wholesale-v1'
  ORDER BY customer_id, assigned_at DESC, id DESC
)
SELECT segment_id, COUNT(*) AS so_khach
FROM latest GROUP BY segment_id ORDER BY segment_id;
```

Nếu một khách được gán lại thì số dòng lịch sử tăng. Truy vấn trên chỉ giữ lượt mới nhất của mỗi khách. Cột `id` giúp phân xử khi hai lượt có cùng thời gian.

| Mục đích | API |
|---|---|
| Kiểm tra dịch vụ và trạng thái sẵn sàng | `GET /health`, `GET /ready` |
| Danh sách, chi tiết và tệp CSV | `GET /customers`, `GET /customers/{customer_id}`, `GET /customers/export` |
| Thêm khách và gán hồ sơ đã có | `POST /customers`, `POST /cluster` |
| Thống kê, tọa độ | `GET /segments/summary`, `GET /segments/visualization` |
| Galaxy: khách tương tự, thử khách giả định, thử đổi K | `GET /customers/{customer_id}/similar`, `POST /cluster/preview`, `GET /segments/explore` |
| Lượt gán và phiên bản | `GET /cluster-history`, `GET /model-versions` |

Khi thử lệnh POST trong Swagger, điền `Idempotency-Key` mới cho mỗi thao tác. Gửi lại cùng nội dung sau lỗi mạng thì giữ nguyên khóa. Dùng lại khóa với nội dung khác sẽ nhận HTTP 409. Giao diện tự quản lý khóa này.

---

<a id="phan-d"></a>
## PHẦN D — Kiểm thử và thực hành mở rộng

### 14. Bước 12 — Chạy bộ kiểm thử

> Pytest xóa và tạo lại các bảng trong database kiểm thử. Trước khi chạy, kiểm tra `TEST_DATABASE_URL` trỏ đến database riêng có tên kết thúc bằng `_test`. Không đặt dữ liệu cần giữ ở đó.

```powershell
uv run pytest -q
npm.cmd test --prefix frontend
npm.cmd run build --prefix frontend
```

- Python kiểm tra nhập trùng, dữ liệu sai, giao dịch, khóa chống ghi lặp, đổi phiên bản, lịch sử và API. [Ca tích hợp thật](backend/tests/test_real_pipeline.py) huấn luyện trong thư mục tạm, kích hoạt hai lần và so sánh từng nhãn với điểm API trả về theo mã khách.
- Node kiểm tra các hàm tính toán và định dạng. Lệnh build xác nhận Vite đóng gói được giao diện.
- Khi cần kiểm tra nhanh một phần, chạy `uv run pytest -q ml/tests` hoặc `uv run pytest -q backend/tests/test_real_pipeline.py`.

### 15. Bước 13 — Thử phiên bản mới và quay lại

```powershell
uv run python -m scripts.train_model wholesale-v2
uv run python -m ml.contract ml/artifacts/wholesale-v2
uv run python -m scripts.activate_model wholesale-v2
uv run python -m scripts.activate_model wholesale-v1
```

Đây là bài tập tùy chọn có ghi lịch sử. Đổi tên phiên bản mà giữ nguyên dữ liệu, thuật toán và seed thì kỳ vọng nhãn giống nhau. Khi thử một cách chia mới, cần xem lại tên và mô tả cụm trước khi sử dụng. Không ghi đè gói đang được lịch sử tham chiếu.

**Chạy demo tách biệt.** Dừng ứng dụng đang sử dụng cổng 5173 và 8000 trước. Lệnh thiết lập sau tạo lại dữ liệu trong database có đuôi `_demo`, xóa các thay đổi cũ trong demo.

```powershell
uv run python -m scripts.setup_demo
uv run python main.py --demo
```

Dữ liệu giả nằm trong một database riêng có đuôi `_demo`, database chính không bị đụng tới. Chạy lại `setup_demo` sẽ tạo lại dữ liệu demo từ đầu, nên chạy lại sau mỗi lần cập nhật mã. Không dùng số liệu demo trong báo cáo.

Demo có 150 khách giả, dùng để tập thao tác. Không dùng số demo làm kết quả học máy. Muốn trở lại dữ liệu thật, dừng bằng `Ctrl+C` và chạy `uv run python main.py`.

### 16. Cấu trúc thư mục sau khi hoàn thành

```text
main.py                      Khởi động hai dịch vụ ở máy cá nhân
data/wholesale.csv           Tệp UCI nguyên bản
ml/
  dataset.py                 Đọc và kiểm tra CSV
  feature_schema.py          Tên cột và giới hạn khoản chi
  train.py                   So sánh các K, sắp tâm cụm, fit PCA
  inference.py               Gán cụm, chiếu PCA, giải thích khoảng cách
  profiling.py               Thống kê cụm trên đơn vị gốc
  galaxy.py                  Khách tương tự và thử đổi K cho màn hình Galaxy
  contract.py                Kiểm tra cấu trúc gói
  artifacts/wholesale-v1/    Gói sinh tại máy, Git bỏ qua
scripts/                     Tạo DB, nhập, huấn luyện, kích hoạt, phân tích
backend/app/api/             Nhận yêu cầu và trả kết quả
backend/app/services/        Nghiệp vụ, phiên bản và giao dịch
backend/migrations/          Quản lý cấu trúc PostgreSQL
backend/tests/ và ml/tests/  Kiểm thử Python
frontend/src/                Trang, thành phần, API, định dạng và CSS
docs/analysis/               Bảng kết quả, biểu đồ và ảnh minh họa
Midterm-Submission/          Bản đã nộp giữa kỳ
```

<a id="loi"></a>
### 17. Các lỗi thường gặp

| Biểu hiện | Cách kiểm tra và khắc phục |
|---|---|
| `npm.ps1 cannot be loaded` | Dùng `npm.cmd ci --prefix frontend`. Không cần hạ chính sách bảo mật PowerShell. |
| Timeout ở `localhost:5432` | Kiểm tra dịch vụ PostgreSQL trong `services.msc`. Chạy `Test-NetConnection 127.0.0.1 -Port 5432`. Đối chiếu cổng trong `.env`. |
| `password authentication failed` | Kiểm tra tài khoản và mật khẩu PostgreSQL. Mật khẩu của pgAdmin có thể khác. Không gửi tệp `.env` cho người khác. |
| Trang web báo không kết nối được API | Mở `/health` trên cổng 8000. Nếu chỉ bật Vite thì dừng nó và chạy `uv run python main.py`. Kiểm tra `VITE_API_BASE_URL` và `CORS_ORIGINS` nếu đã đổi địa chỉ. |
| Cổng đang bận | Mở thử trang đang chạy. Xem PID bằng `Get-NetTCPConnection -State Listen -LocalPort 5173,8000`. Chỉ dừng đúng tiến trình của dự án cần khởi động lại. |
| `/health` trả 200 nhưng `/ready` trả 503 | Xem trường `fields`. Nếu thiếu bảng, chạy bước 3. Nếu thiếu mô hình, hoàn tất bước 4, 6 và 7. |
| SHA-256 của CSV sai | Dùng lại [tệp gốc](data/README.md), giữ CRLF. Tránh mở rồi lưu lại bằng Excel. |
| Gói đã tồn tại | Nếu gói hợp lệ, chuyển đến bước kích hoạt. Muốn huấn luyện lại, dùng tên mới như bước 13. |
| Không đọc được mô hình | Kiểm tra `MODEL_DIR`, chạy `uv sync --frozen`, kiểm tra lại gói bằng `ml.contract`. Không tự sửa mã băm để bỏ qua lỗi. |
| Tổng khách khác 440 | Kiểm tra khách đã thêm từ form, phiên bản và bộ lọc. Dùng truy vấn bước 4 để đếm riêng lô UCI. |

### 18. Câu hỏi tự kiểm tra trước khi bảo vệ

1. **Đầu vào X và nhãn y ở đâu?** X có sáu cột khoản chi. Không có y chuẩn. Nhãn cụm là kết quả thuật toán tạo ra.
2. **Tại sao không chọn Silhouette cao nhất trong cả hai bảng?** Biến đổi log làm thay đổi khoảng cách. Cần xem quy mô, độ ổn định và khả năng giải thích trong từng không gian.
3. **Tại sao không dùng PCA để gán khách?** Hai trục chỉ giữ khoảng 71,3% phương sai. Mô hình đã học trên sáu chiều nên phải so khoảng cách trong cùng không gian đó.
4. **Gán lại khác huấn luyện lại ở đâu?** Gán lại áp dụng tâm đã lưu và ghi thêm lịch sử. Huấn luyện lại tìm tâm từ lô nguồn và tạo một gói mới.
5. **Hai thành viên phụ trách gì?** Theo phân công, Nguyễn Tuấn Vỹ phụ trách dữ liệu, đánh giá và mô hình. Nguyễn Hoàng Trọng Phúc phụ trách database, API và giao diện. Khi tích hợp, cả hai đối chiếu nhãn, số khách và thống kê.

### 19. Tổng kết và tài liệu tham khảo

Từ một hàng CSV, bạn đã theo được đường đi của sáu khoản chi qua PostgreSQL, bước tiền xử lý, K-Means và hồ sơ trên web. Mẫu chỉ mô tả chi tiêu năm của một nguồn. Cần thêm dữ liệu theo kỳ hoặc giao dịch trước khi nghiên cứu thay đổi hành vi hay dự báo doanh thu.

- [Quy trình giữa kỳ](Midterm-Submission/02-Implementation-Pipeline-Topic-7.md) và [kiến trúc, hợp đồng API, ca kiểm thử](Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md).
- [Slide giữa kỳ](Midterm-Submission/01-Presentation-Topic-7.pptx) và [hướng dẫn dự án](PROJECT_GUIDE.md). Bản tích hợp bổ sung log1p, chín màn hình và 14 thao tác API so với kế hoạch giữa kỳ.
- [Nguồn UCI và giấy phép](data/README.md) · [K-Means](https://scikit-learn.org/stable/modules/generated/sklearn.cluster.KMeans.html) · [Đánh giá phân cụm](https://scikit-learn.org/stable/modules/clustering.html#clustering-performance-evaluation) · [PCA](https://scikit-learn.org/stable/modules/generated/sklearn.decomposition.PCA.html).
- [FastAPI](https://fastapi.tiangolo.com/tutorial/) · [SQLAlchemy](https://docs.sqlalchemy.org/en/20/tutorial/) · [PostgreSQL 17](https://www.postgresql.org/docs/17/) · [React](https://react.dev/learn).
