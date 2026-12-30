# Hướng dẫn dự án: Customer Segmentation and Analytics

**Topic 7 · Nguyễn Tuấn Vỹ · Nguyễn Hoàng Trọng Phúc**
Cập nhật: 2026-12-30 · Đã tích hợp `wholesale-v1` trên máy cá nhân

[Hướng dẫn thực hành](README.md) · [Kết quả trên 440 khách](docs/analysis/wholesale-v1/README.md). Mục 8 lưu cả kế hoạch phân công ban đầu.

Đây là nơi bắt đầu khi làm việc với dự án. File ghi định hướng, cấu trúc, quy tắc và thứ tự triển khai cho giai đoạn cuối kỳ.

**Khi tài liệu mâu thuẫn, làm theo file này.** Tài liệu [02](Midterm-Submission/02-Implementation-Pipeline-Topic-7.md) và [03](Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md) là bản đã nộp giữa kỳ, giữ nguyên và vẫn dùng để tra chi tiết. Các điểm đã thay đổi so với hai bản đó nằm ở [mục 10](#10-thay-đổi-so-với-bản-giữa-kỳ).

## 1. Sản phẩm

Công cụ giúp nhân viên và quản lý kinh doanh bán sỉ biết **có những nhóm khách nào, ai thuộc nhóm nào và vì sao**.

Luồng chính: Tổng quan → chọn cụm → danh sách khách của cụm → chi tiết khách → xuất CSV.

**Bắt buộc theo đề tài:** FastAPI, PostgreSQL, SQLAlchemy, mô hình do nhóm tự huấn luyện. React là lựa chọn của nhóm.

**Ngoài phạm vi:**

- Dự báo doanh thu, gợi ý sản phẩm, chatbot. Dữ liệu không có thời gian hay lợi nhuận để hỗ trợ.
- Đăng nhập và phân quyền. Vì vậy ứng dụng chỉ chạy ở máy cá nhân (`127.0.0.1`), không mở ra Internet.
- Sửa khoản chi của khách đã lưu. Nếu sửa được, các lượt gán cũ sẽ không còn khớp với dữ liệu đã tạo ra chúng.

## 2. Các quyết định chính

| # | Quyết định | Lý do | Trạng thái |
|---|---|---|---|
| 1 | Tiền xử lý bằng `log1p` rồi `StandardScaler` | Chi tiêu lệch mạnh, chỉ chuẩn hóa thì vài khách rất lớn chi phối các cụm | Đã dùng trong `wholesale-v1` |
| 2 | K = 3 | Cân bằng giữa độ ổn định và thông tin thu được | Đã dùng trong `wholesale-v1` |
| 3 | `ml/` không truy cập database | Tránh `ml` và `backend` phụ thuộc vòng vào nhau | Áp dụng |
| 4 | Kích hoạt phiên bản mới thì gán lại toàn bộ khách | Khách nhập từ form không bị mất nhãn | Áp dụng |
| 5 | Giữ React, Alembic, `api/` và `services/` | Đã thống nhất ở giữa kỳ, phù hợp quy mô | Áp dụng |
| 6 | Mỗi file chỉ có một chủ, hai phần làm độc lập và chỉ merge ở bước cuối | Không ai phải chờ hoặc sửa file của người kia | Áp dụng |
| 7 | Thêm màn hình Galaxy và What-If vào ứng dụng hiện có, không xây lại | Người xem tự khám phá dữ liệu, phần đã kiểm thử giữ nguyên | Phúc tự phát triển, kế hoạch ở [mục 8](#customer-galaxy) |

Trong bước 2 không ai sửa file này, kể cả tick tiến độ ở mục 8. Vỹ ghi K đã chốt vào `docs/analysis/`, đến bước 3 mới cập nhật lại bảng. Ngoại lệ: phần Customer Galaxy do Phúc tự thêm ngày 30/12/2026 và tự cập nhật.

## 3. Mô hình

### Kết quả trên PostgreSQL

Kết quả từ `scripts/train_model.py` cho `wholesale-v1`. Số khách xếp theo mã cụm, sau khi sắp tâm theo tổng chi trung vị giảm dần.

| Tiền xử lý | K | Silhouette | Số khách mỗi cụm | Độ ổn định (ARI) |
|---|---:|---:|---|---:|
| Chỉ `StandardScaler` | 2 | 0,614 | 36 / 404 | 0,67 |
| Chỉ `StandardScaler` | 3 | 0,548 | 2 / 45 / 393 | 0,55 |
| `log1p` + `StandardScaler` | 2 | 0,290 | 188 / 252 | 0,90 |
| **`log1p` + `StandardScaler`** | **3** | 0,258 | 145 / 83 / 212 | 0,76 |
| `log1p` + `StandardScaler` | 4 | 0,188 | 118 / 129 / 61 / 132 | 0,63 |

ARI là mức trùng khớp trung bình qua 100 lần lấy mẫu lại, 1 là trùng hoàn toàn. Không so Silhouette giữa hai cách tiền xử lý, vì khoảng cách được đo trên hai thang khác nhau.

### Ba cụm của wholesale-v1

| Mã | Tên cụm | Số khách | Tỷ trọng chi tiêu | Tổng chi trung vị |
|---:|---|---:|---:|---:|
| 0 | Chi lớn, đa ngành hàng | 145 | 52,8% | 46.100 |
| 1 | Tạp hóa, sữa và tẩy rửa | 83 | 16,6% | 27.251 |
| 2 | Đồ tươi và đông lạnh | 212 | 30,6% | 18.498 |

### Hạn chế phải nêu khi trình bày

- K = 3 kém ổn định hơn K = 2. Ở 10% lần lấy mẫu tệ nhất, ARI chỉ từ 0,35 trở xuống.
- Kết quả đổi đáng kể khi thay `log1p` bằng `log(x + 100)`.
- K = 2 ổn định nhất nhưng gần với cách chia theo `Channel` có sẵn.
- Dữ liệu chỉ có 440 khách của một nguồn, nên không suy rộng ra thị trường.

### Quy tắc cho mô hình

1. Thứ tự đặc trưng luôn là `fresh, milk, grocery, frozen, detergents_paper, delicassen`, khai báo **một lần** trong `ml/feature_schema.py`.
2. Một gói joblib chứa đủ `Pipeline(log1p → StandardScaler)`, K-Means và PCA. Không viết lại bước log ở backend.
3. Trước khi đóng gói, đánh số cụm theo tổng chi trung vị giảm dần. Mã cụm nhờ vậy không phụ thuộc thứ tự ngẫu nhiên của K-Means.
4. Không `fit` trong request. Chỉ `transform` và `predict`.
5. Backend đối chiếu mã băm và phiên bản thư viện trước khi tải gói. Không tải gói joblib từ nguồn ngoài, vì tệp joblib có thể chạy mã tùy ý.
6. Đặt tên cụm sau khi đọc thống kê. Tên lưu trong `metadata.json` của gói và không dùng từ như "VIP".
7. Đánh dấu khách bất thường khi khoảng cách tới tâm vượt phân vị 99 của lô huấn luyện. Khách vẫn được gán cụm, kèm cảnh báo.

## 4. Cấu trúc thư mục

```text
main.py                        Chạy backend và frontend ở máy cá nhân
pyproject.toml  uv.lock  .python-version
alembic.ini
.env.example  .gitignore  .gitattributes
README.md                      Cài đặt và chạy
PROJECT_GUIDE.md               File này
data/                          CSV UCI, ghi chú nguồn và giấy phép
backend/
  app/
    main.py                    Tạo ứng dụng FastAPI
    config.py                  Đọc biến môi trường
    db.py                      Engine và session
    models.py                  Bảng SQLAlchemy
    schemas.py                 Hợp đồng Pydantic
    api/                       Nhận request, gọi service, trả response
      health.py  customers.py  cluster.py
      segments.py  history.py  models.py
    services/                  Toàn bộ nghiệp vụ và giao dịch
      assignments.py           Gán cụm
      model_registry.py        Đăng ký, tải, kích hoạt phiên bản
      analytics.py             Thống kê và tọa độ PCA
      operations.py            Xử lý Idempotency-Key
  migrations/                  Alembic
  tests/
frontend/
  src/
    pages/  components/  styles/
    api/                       Nơi duy nhất gọi HTTP
ml/                            Chỉ tính toán, không biết database
  feature_schema.py            Thứ tự sáu đặc trưng, đã khóa
  contract.py                  Kiểm tra gói đúng khớp nối, đã khóa
  dataset.py                   Đọc và kiểm tra CSV
  train.py  profiling.py  inference.py
  galaxy.py                    Tính toán riêng của màn hình Galaxy
  artifacts/<version>/         model.joblib và metadata.json, không commit
  tests/
scripts/                       Lệnh mỏng, gọi backend và ml
  setup_db.py                  Tạo .env, hai database và bảng
  import_customers.py          Nạp CSV vào database
  train_model.py               Đọc database, xuất gói ra ml/artifacts/
  activate_model.py            Đăng ký gói, gán lại khách và kích hoạt
docs/
  analysis/                    EDA và kết quả chọn K
  ai-log-vy.md  ai-log-phuc.md
Midterm-Submission/  work/     Hồ sơ giữa kỳ
```

### Chiều phụ thuộc

```text
frontend ──HTTP──> backend ──> ml
scripts ─────────> backend, ml
```

- `frontend/` chỉ gọi backend qua `src/api/`, không biết thông tin database.
- `ml/` không import `backend/`. Nó nhận ma trận và trả kết quả.
- `api/` không chứa nghiệp vụ. `scripts/` không viết lại logic đã có trong `services/`.
- Mỗi file một trách nhiệm. Tách file khi nó làm hai việc, không tách chỉ vì số dòng.

## 5. Cấu hình và lệnh chạy

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | Database chính |
| `TEST_DATABASE_URL` | Database riêng cho kiểm thử |
| `MODEL_DIR` | Nơi chứa gói mô hình |
| `API_HOST`, `API_PORT` | Mặc định `127.0.0.1` và `8000` |
| `CORS_ORIGINS` | Địa chỉ frontend được phép gọi API |
| `VITE_API_BASE_URL` | Địa chỉ API cho frontend |

`.env` không bao giờ được commit. Biến `VITE_` sẽ lộ ra trình duyệt nên không chứa bí mật.

Trình tự chạy lần đầu trong PowerShell

```powershell
uv sync --frozen
npm.cmd ci --prefix frontend
uv run python -m scripts.setup_db     # hỏi mật khẩu PostgreSQL
uv run python -m scripts.import_customers
uv run python -m scripts.train_model
uv run python -m scripts.activate_model wholesale-v1
uv run python main.py
```

- Dùng Python 3.12, phiên bản đã chạy thử được với scikit-learn.
- `main.py` không tự migration, nhập dữ liệu hay huấn luyện.
- Tệp CSV của UCI dùng ký tự xuống dòng CRLF. Phải có dòng `data/*.csv -text` trong `.gitattributes` **trước khi** commit CSV. Nếu không, Git có thể đổi ký tự này, mã băm sẽ khác giữa các máy và việc chống nhập trùng bị sai.
- SHA-256 của CSV gốc: `c3d018c643565b85cee733c4a2ac76dd76e080e857cb23f0ccfcc2e15a6c17ef`

## 6. Database và API

Giữ bốn bảng `customers`, `model_versions`, `customer_segments`, `api_operations` cùng các ràng buộc ở [tài liệu 03, mục 3](Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md#3-postgresql-quan-hệ-và-giao-dịch).

| Endpoint | Ghi chú |
|---|---|
| `GET /health` | Dịch vụ có trả lời hay không |
| `GET /ready` | **Mới.** 503 nếu database hoặc mô hình chưa sẵn sàng |
| `GET /customers` | **Thêm** lọc `segment_id`, `channel`, `region` và sắp xếp |
| `GET /customers/export` | **Mới.** CSV theo bộ lọc đang chọn |
| `GET /customers/{id}` | **Mới.** Hồ sơ, so sánh với cụm, lịch sử gán |
| `GET /customers/{id}/similar` | **Mới.** Năm khách có sáu khoản chi giống nhất, kèm khoảng cách |
| `POST /customers` | **Thêm** khoảng cách tới tâm và cảnh báo bất thường |
| `POST /cluster` | **Thêm** hai thông tin như trên |
| `POST /cluster/preview` | **Mới.** Thử gán sáu khoản chi giả định, kèm tọa độ để vẽ. Không ghi database |
| `GET /segments/summary` | **Thêm** tỷ trọng chi tiêu của cụm |
| `GET /segments/visualization` | **Thêm** tổng chi và nhóm hàng chi nhiều nhất của từng khách |
| `GET /segments/explore` | **Mới.** Thử chia lại thành K cụm (2 đến 5), kèm số khách từng cụm và Silhouette. Không ghi database |
| `GET /cluster-history` | Giữ nguyên |
| `GET /model-versions` | **Mới.** Danh sách phiên bản và bảng đánh giá K |

Quy tắc:

- Mọi lỗi dùng chung dạng `{"code": "...", "message": "...", "fields": {...}}` để giao diện chỉ cần một cách xử lý.
- Hai API ghi bắt buộc có `Idempotency-Key`. Tạo hồ sơ và gán cụm nằm trong cùng giao dịch.
- Kích hoạt phiên bản gồm gán lại mọi khách và đổi `is_active` trong **một** giao dịch. Lỗi ở đâu thì phiên bản cũ vẫn hoạt động.
- Khoảng cách tới tâm được tính khi đọc từ gói mô hình, nên không cần thêm cột.
- Chỉ đổi cấu trúc bảng bằng migration. Không sửa migration mà người kia đã chạy, hãy tạo migration mới.

## 7. Giao diện

| Màn hình | Câu hỏi cần trả lời |
|---|---|
| Tổng quan | Có những nhóm nào, nhóm nào đóng góp nhiều chi tiêu? |
| Galaxy | Toàn bộ khách hàng trông như thế nào, ai giống ai? |
| What-If | Khách chi như thế này sẽ thuộc cụm nào? |
| Phân tích cụm | Các nhóm khác nhau ở nhóm hàng nào? |
| Khách hàng | Ai thuộc nhóm này? |
| Chi tiết khách | Vì sao khách này thuộc nhóm này? |
| Thêm khách hàng | Khách mới thuộc nhóm nào, có gì bất thường? |
| Lịch sử | Khách được gán khi nào, bằng phiên bản nào? |
| Mô hình | Vì sao chọn K này? |

- Màu cụm cố định trên mọi màn hình: cụm 0 `#0072B2`, cụm 1 `#D55E00`, cụm 2 `#009E73`. Luôn kèm tên cụm, không chỉ dựa vào màu.
- Số liệu mặc định là trung vị, trung bình để ở phần chi tiết.
- Bảng nhiệt thể hiện chênh lệch của từng cụm so với mặt bằng chung.
- Biểu đồ PCA ghi phương sai trên từng trục. Khi chạy thử, hai trục giữ 44,1% và 27,2%.
- Ghi "đơn vị tiền tệ của nguồn", không tự thêm VND hay USD.
- Màn hình nào cũng có đủ trạng thái đang tải, rỗng, lỗi và thử lại.

## 8. Phân công và thứ tự triển khai

### Nguyên tắc

Hai người làm độc lập từ đầu đến cuối và **chỉ merge ở bước 3**. Mỗi file có đúng một chủ, không ai sửa file của người kia.

| | Nguyễn Tuấn Vỹ | Nguyễn Hoàng Trọng Phúc |
|---|---|---|
| Vai trò | Dữ liệu, mô hình, phân tích | Database, API, giao diện |
| Nhánh | `main` | `Phúc` |
| Thư mục | `ml/`, `data/`, `docs/analysis/` | `backend/`, `frontend/`, `main.py`, riêng file `ml/galaxy.py` |
| Script | `import_customers.py`, `train_model.py` | `setup_db.py`, `activate_model.py` |
| Tài liệu | `docs/ai-log-vy.md`, slide phần dữ liệu và mô hình, kịch bản demo | `docs/ai-log-phuc.md`, `README.md`, slide phần hệ thống |

Các file đã khóa, không ai sửa trước bước 3: `ml/feature_schema.py`, `ml/contract.py`, `backend/app/models.py` và migration, `pyproject.toml`, `uv.lock`, file này.

### Khớp nối giữa hai phần

Hai phần chỉ gặp nhau ở hai chỗ. Giữ đúng hai chỗ này thì khi ghép không phải sửa nhiều.

**1. Gói mô hình** Vỹ xuất ra `ml/artifacts/<version>/`:

- `model.joblib`: dict gồm `preprocess` (Pipeline log rồi chuẩn hóa), `kmeans`, `pca`
- `metadata.json`:

| Khóa | Nội dung |
|---|---|
| `version`, `k`, `seed`, `n_samples` | Thông tin lần huấn luyện |
| `features` | Sáu tên theo `FEATURES` |
| `source_hash`, `artifact_sha256` | Mã băm của CSV và của `model.joblib` |
| `library_versions` | Phiên bản `scikit-learn`, `numpy`, `joblib` |
| `explained_variance_ratio` | Hai số cho PC1 và PC2 |
| `distance_threshold` | Vượt ngưỡng này thì cảnh báo khách bất thường |
| `segments` | Mỗi cụm có `segment_id`, `name`, `description` |
| `evaluation` | Mỗi dòng có `preprocessing`, `k`, `silhouette`, `inertia`, `sizes`, `stability_ari` |

**2. Các hàm backend gọi**, chữ ký đã có sẵn trong `ml/inference.py` và `ml/profiling.py`:

- `assign(package, X)` trả mã cụm và khoảng cách tới tâm
- `project(package, X)` trả tọa độ PC1, PC2
- `summarize(X, segment_ids, k)` trả thống kê từng cụm
- `explain(package, x)` là phần mở rộng, không bắt buộc

**Tự kiểm tra, không cần người kia.** Cả hai dùng chung một bộ kiểm tra trong `ml/contract.py`:

- Vỹ chạy trên gói thật: `uv run python -m ml.contract ml/artifacts/wholesale-v1`
- Phúc chạy trên gói giả ở `backend/tests/fake_model.py`, đã có sẵn trong `uv run pytest`

Hai bên cùng đạt thì định dạng và kiểu dữ liệu sẽ khớp khi ghép. Vỹ không cần chạy backend hay frontend, Phúc không cần mô hình thật. Số liệu từ gói giả không được đưa vào báo cáo.

### Các bước

**Bước 1. Nền móng** (đã xong phần mã)

- [x] Khung thư mục, thư viện, cấu hình
- [x] Bảng SQLAlchemy, migration và lệnh thiết lập database
- [x] Chữ ký hàm khớp nối
- [x] Bộ kiểm tra khớp nối và gói giả
- [x] Đưa khung này vào `main` để Vỹ có sẵn `ml/` và bộ kiểm tra

**Bước 2. Làm song song, độc lập hoàn toàn**

*Vỹ, trên `main`:*

- [x] `ml/dataset.py`, `import_customers.py`: nhập hai lần liên tiếp vẫn đúng 440 khách
- [x] EDA: phân bố, tương quan, ngoại lệ
- [x] Bảng K từ 2 đến 8, có và không có `log1p`, kèm độ ổn định
- [x] `train.py`, `profiling.py`, `inference.py` và `train_model.py`
- [x] Hồ sơ cụm, tên cụm, tự chốt quyết định 1 và 2
- [x] Mở rộng, nếu còn thời gian: hàm `explain`
- [ ] Slide phần dữ liệu và mô hình, nhật ký AI
- [x] Xong khi: bộ kiểm tra khớp nối báo đạt, và gói tải lại cho đúng nhãn cũ của 440 khách

*Phúc, trên nhánh `Phúc`:*

- [x] Các endpoint ở mục 6, gán cụm, idempotency, `activate_model.py`
- [x] Bảy màn hình ở mục 7
- [x] [Customer Galaxy](#customer-galaxy), giai đoạn G1 đến G7
- [ ] Mở rộng, nếu còn thời gian: phần hiển thị của hai ý tưởng ở dưới
- [ ] README, slide phần hệ thống, nhật ký AI
- [ ] Xong khi: các ca API ở [tài liệu 03, mục 9](Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md#9-kiểm-thử-và-kế-hoạch-đến-cuối-kỳ) đạt với gói giả, và giao diện đi trọn từ form đến lịch sử

**Bước 3. Merge, kiểm thử và tinh chỉnh** (cả hai, bước cuối cùng)

- [x] Gộp nhánh `Phúc` vào `main`
- [x] Chạy lần lượt nhập dữ liệu, huấn luyện, kích hoạt, mở ứng dụng
- [x] Nhãn do API trả về khớp nhãn lúc huấn luyện cho cả 440 khách
- [ ] Tổng số khách và số liệu từng cụm khớp giữa báo cáo của Vỹ và mọi màn hình
- [ ] Ghi lỗi vào một danh sách, chủ của file nào sửa file đó
- [ ] Ghép slide, tập demo, mỗi người trình bày lại được phần của người kia
- [ ] Xong khi: cài được từ đầu trên máy khác chỉ bằng README

Chừa thời gian cho bước này trước hạn nộp. Bộ kiểm tra khớp nối bắt được sai định dạng, nhưng không bắt được lỗi như số liệu đúng kiểu mà sai giá trị.

### Customer Galaxy

Bản đồ sao tương tác để khám phá khách hàng, cộng với What-If để thử một khách giả định. "Customer Galaxy" là tên hiển thị của ứng dụng, tên đề tài giữ nguyên.

**Phúc tự phát triển toàn bộ phần này.** Vỹ không phải làm thêm việc gì, và không file nào của Vỹ bị sửa. Làm trên nhánh `test_newimprove`, xong mới gộp.

**Cách làm:** vẽ bằng SVG trong React, phóng to và kéo bằng `d3-zoom`, chuyển động bằng CSS, biểu đồ radar cũng bằng SVG để dùng chung màu với nền tối. Phần tính toán riêng nằm trong `ml/galaxy.py`, chỉ đọc `preprocess` từ gói mô hình đúng như định dạng đã thống nhất. Không thêm bảng, không cần migration.

Làm lần lượt bằng dữ liệu demo, không phải chờ mô hình thật. Mỗi giai đoạn xong là ứng dụng vẫn chạy trọn vẹn, có thể dừng ở bất kỳ chỗ nào.

| Giai đoạn | Kết quả |
|---|---|
| G1. Bản đồ sao | Mỗi khách là một ngôi sao, đúng vị trí và màu |
| G2. Khám phá khách | Phóng to, chọn sao, xem bảng chi tiết |
| G3. Khám phá cụm | Chọn cụm, các cụm khác mờ đi |
| G4. API What-If | Thử sáu khoản chi mà không ghi database |
| G5. Màn hình What-If | Kéo thanh trượt, ngôi sao giả định di chuyển |
| G6. Khách tương tự | Năm khách giống nhất, có đường nối |
| G7. Thử đổi K | Xem khách được chia lại thế nào với K từ 2 đến 5 |

**G1. Bản đồ sao**

- [x] `GET /segments/visualization` trả thêm tổng chi và nhóm hàng chi nhiều nhất của từng khách
- [x] Trang `/galaxy`: vị trí theo PCA, màu và hình dạng theo cụm, kích thước theo tổng chi
- [x] Nền tối chỉ dùng ở Galaxy và What-If, các trang khác giữ nền sáng
- [x] Xong khi: số sao và cụm của từng sao khớp API, có đủ trạng thái đang tải, rỗng, lỗi và thử lại

**G2. Khám phá khách**

- [x] Phóng to, kéo, đặt lại góc nhìn bằng chuột, cảm ứng và nút bấm
- [x] Rê chuột hiện mã khách, cụm, tổng chi và nhóm hàng chi nhiều nhất
- [x] Chọn sao mở bảng bên phải: hồ sơ, Spending DNA, liên kết sang Chi tiết khách
- [x] Spending DNA là radar sáu trục, mỗi trục là tỷ lệ so với mặt bằng chung, kèm số liệu. Thang nhân từ ×1/16 tới ×16, vì trên UCI chỉ 4,3% giá trị vượt ra ngoài khoảng này
- [x] Tìm theo mã khách, và mở đúng ngôi sao từ trang Chi tiết khách
- [x] Xong khi: chọn và xem được một khách bất kỳ chỉ bằng bàn phím

**G3. Khám phá cụm**

- [x] Chọn cụm thì các cụm khác mờ đi, bảng bên phải hiện mô tả, số khách, tỷ trọng chi và Spending DNA của cụm
- [x] Lối vào nổi bật từ Tổng quan, liên kết từ cụm sang danh sách khách
- [x] Ghi chú ngay trên màn hình: PCA chỉ để vẽ, các cụm nằm sát nhau là đúng với dữ liệu
- [x] Xong khi: số liệu của cụm khớp Tổng quan

**G4. API What-If**

- [x] `POST /cluster/preview` nhận sáu khoản chi, trả cụm, khoảng cách, cảnh báo bất thường và tọa độ PCA
- [x] Dùng lại `assign` và `project`, không huấn luyện lại
- [x] Xong khi: kết quả trùng với `POST /customers` cho cùng sáu số, và số dòng trong cả bốn bảng không đổi

**G5. Màn hình What-If**

- [x] Sáu thanh trượt kèm ô nhập số, có thể bắt đầu từ một khách có sẵn
- [x] Ngôi sao giả định di chuyển theo kết quả API, có viền và nhãn "Giả định" để không nhầm với khách thật
- [x] Spending DNA cập nhật theo, so với cụm được dự đoán
- [x] Nút lưu thành khách thật qua `POST /customers`, dùng lại cơ chế chống gửi trùng
- [x] Xong khi: kéo nhanh liên tục vẫn hiện đúng kết quả của giá trị cuối cùng, và luồng What-If → lưu → Lịch sử chạy trọn

**G6. Khách tương tự**

- [x] Gói demo có `preprocess` thật (`log1p` rồi `StandardScaler`) để thử được G6 và G7
- [x] `ml/galaxy.py`: hàm tìm năm khách gần nhất theo sáu khoản chi đã chuẩn hóa, không theo khoảng cách trên màn hình
- [x] `GET /customers/{id}/similar` trả năm khách đó kèm khoảng cách
- [x] Đường nối tới năm khách khi chọn một sao, bật tắt được
- [x] Xong khi: kết quả trùng với `NearestNeighbors` của scikit-learn trên cùng dữ liệu

**G7. Thử đổi K**

- [x] `ml/galaxy.py`: hàm chạy K-Means với K từ 2 đến 5, seed cố định, đánh số cụm theo tổng chi trung vị giảm dần
- [x] `GET /segments/explore?k=` trả nhãn thử của từng khách, số khách từng cụm và Silhouette, **không lưu vào database**
- [x] Bộ chọn K trên Galaxy, có nhãn "Đang thử, không phải kết quả chính thức" và nút quay về bản chính thức
- [x] Ghi chú rằng màu của một khách có thể đổi, vì các cụm được chia lại
- [x] Từ cụm thứ tư, phân biệt bằng cả hình dạng và tên, không chỉ bằng màu
- [x] Xong khi: đổi K thì vị trí sao giữ nguyên, kết quả lặp lại y hệt với cùng K, và số dòng trong cả bốn bảng không đổi

**Quy tắc:**

- Không dời điểm hay tăng khoảng cách giữa các cụm cho đẹp. Khi chạy thử, Silhouette với K = 3 là 0,258 nên các cụm liền nhau.
- Không suy diễn điều dữ liệu không có, ví dụ tần suất mua hay lòng trung thành.
- Khách trong dữ liệu là nhà hàng, khách sạn và cửa hàng, không phải cá nhân.
- Không làm: 3D, trò chơi thử thách, đổi sang TypeScript, Tailwind hoặc Plotly.
- Số liệu chính thức luôn lấy từ phiên bản mô hình đang hoạt động. Kết quả thử ở G5 và G7 không đưa vào báo cáo như kết quả của mô hình.
- `GET /segments/explore` là chỗ duy nhất chạy K-Means trong request. Kết quả không được lưu và không thay mô hình đang dùng.
- Xong giai đoạn nào thì đánh dấu ở đây và cập nhật bảng ở mục 6, 7.

### Phần mở rộng

Chỉ làm khi phần bắt buộc của mình đã xong. Người này không làm thì phần của người kia vẫn chạy.

- **Giải thích lý do gán cụm.** Vỹ viết `explain`: lấy bình phương khoảng cách tới tâm gần thứ hai trừ bình phương khoảng cách tới tâm gần nhất, rồi tách theo sáu nhóm hàng. Phúc hiển thị ở Chi tiết khách, và ẩn phần này nếu `explain` chưa có.
- **Đánh dấu khách ở ranh giới.** Vỹ có thể thêm khóa `borderline_ratio` vào `metadata.json`. Phúc ghi "chưa rõ nhóm" khi tỷ số giữa khoảng cách tới tâm gần nhất và gần thứ hai vượt số này, và bỏ qua nếu không có khóa hoặc chưa có `explain`.

### Lưu ý

Vỹ được thử nghiệm trên CSV, nhưng lần huấn luyện chính thức phải đọc từ PostgreSQL qua SQLAlchemy.

Khi thiếu thời gian, cắt theo thứ tự: G7, G6, phần mở rộng, What-If (G5 và G4), xuất CSV, màn hình Mô hình, bảng nhiệt. Không cắt kiểm thử, lịch sử hoặc rollback.

## 9. Quy tắc làm việc

**Git**

- Nhánh chính là `main` và `Phúc`, riêng Customer Galaxy làm trên `test_newimprove`. Không tạo thêm nhánh khác. Đẩy lên GitHub thường xuyên để không mất bài, gộp `Phúc` vào `main` ở bước 3.
- `main` luôn chạy được.
- Commit nói rõ thay đổi, ví dụ `Thêm kiểm tra khoản chi âm khi nhập`. Tránh commit chỉ có dấu `.`.
- Không commit `.env`, `ml/artifacts/`, `node_modules/`, `.venv/` hoặc các bản sao lưu slide.

**Hợp đồng chung**

- Khớp nối và danh sách file đã khóa nằm ở mục 8. Chỉ đổi ở bước 3, rồi cập nhật file này trong cùng commit.

**Kiểm thử**

- Chạy trên PostgreSQL thật với `TEST_DATABASE_URL`, không dùng SQLite. Dự án phụ thuộc `JSONB` và chỉ mục có điều kiện của PostgreSQL.
- Ưu tiên theo thứ tự: rollback, idempotency, đổi phiên bản, nhập trùng, dữ liệu sai.
- Sửa lỗi nào thì thêm kiểm thử cho lỗi đó.

**Số liệu và AI**

- Chỉ công bố số do script của nhóm tạo ra, kèm `model_version`.
- Mỗi người ghi prompt quan trọng vào nhật ký AI của mình trong `docs/`: đã hỏi gì, dùng phần nào, kiểm tra ra sao.
- Người phụ trách phải giải thích được mọi đoạn mã AI viết trong phần của mình.
- Khi giao việc cho AI, đưa file này trước và yêu cầu làm từng bước ở mục 8.

**Một việc được coi là xong khi** mã chạy được, kiểm thử đạt, không vi phạm chiều phụ thuộc và tài liệu liên quan đã cập nhật.

## 10. Thay đổi so với bản giữa kỳ

| Bản giữa kỳ | Hiện tại |
|---|---|
| Chỉ dùng `StandardScaler` | Thêm `log1p` trước khi chuẩn hóa |
| `ml/train.py` truy vấn qua ORM | `scripts/train_model.py` đọc database rồi gọi `ml/` |
| Huấn luyện chỉ gán nhãn cho lô nguồn | Kích hoạt sẽ gán lại toàn bộ khách |
| 7 endpoint | 14 endpoint |
| 5 màn hình | 9 màn hình, thêm Chi tiết khách, Mô hình, Galaxy và What-If |
| Hai người cùng bàn giao qua lại nhiều lần | Hai phần độc lập, gặp nhau qua gói mô hình và các hàm trong `ml/` |
| Chưa có lệnh chạy chung và khóa phiên bản | `main.py`, `uv.lock`, `.python-version` |

Khi thuyết trình cuối kỳ, nên trình bày thay đổi đầu tiên như một phát hiện: nhóm thử theo kế hoạch, thấy cụm chỉ có 2 khách, tìm ra nguyên nhân và sửa.

## 11. Rủi ro và điểm chưa rõ

| Rủi ro | Cách xử lý |
|---|---|
| Lần chạy chính thức khác lần chạy thử | Dùng số chính thức, cập nhật mục 2 và 3 |
| Ghép ở cuối mới lộ lỗi | Khóa khớp nối từ đầu, mỗi người tự chạy bộ kiểm tra, chừa thời gian cho bước 3 |
| Không đủ thời gian cho phần mở rộng hoặc Galaxy | Dừng ở giai đoạn đã xong, bản lõi vẫn đáp ứng đề tài |
| Lỗi khi demo | Chuẩn bị sẵn database đã nhập, phiên bản đã kích hoạt và video dự phòng |
| Một người không nắm phần người kia | Ở bước 3, người này trình bày lại phần của người kia |

Cần xác nhận với giảng viên:

- [ ] Đề bài gốc và thang điểm. Repo hiện chỉ có bản phân tích của nhóm.
- [ ] Hạn nộp và hình thức demo
- [ ] Có yêu cầu triển khai lên máy chủ hoặc đăng nhập không

### Hướng phát triển sau môn học

Chỉ trình bày ở slide cuối, vì cần dữ liệu mà dự án chưa có:

- Theo dõi khách chuyển nhóm qua thời gian: cần dữ liệu nhiều kỳ.
- Phân tích RFM (độ gần đây, tần suất, giá trị mua): cần dữ liệu từng giao dịch.
- Doanh nghiệp tự tải dữ liệu lên: cần đăng nhập và tách dữ liệu từng đơn vị.

## 12. Tài liệu liên quan

- [Quy trình triển khai (02)](Midterm-Submission/02-Implementation-Pipeline-Topic-7.md)
- [Kiến trúc, bảng và hợp đồng JSON (03)](Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md)
- [Phân tích và phân công](work/BA.md)
- [Bảng thuật ngữ](work/05-Glossary-Topic-7.md)
- [Dữ liệu UCI Wholesale Customers](https://archive.ics.uci.edu/dataset/292/wholesale+customers)
