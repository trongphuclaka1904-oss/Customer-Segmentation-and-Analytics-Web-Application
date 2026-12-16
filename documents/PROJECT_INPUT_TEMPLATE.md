# Mẫu đầu vào triển khai dự án

**Cách dùng:** Sao chép file này sang dự án mới, điền mục **1**, rồi gửi nguyên file cho người triển khai hoặc AI. Ghi `Chưa rõ` cho thông tin cần xác minh và `Không áp dụng` cho mục ngoài phạm vi. Với việc nhỏ, có thể gộp các bước; không bỏ qua đầu ra và cách xác nhận đã xong.

## Quy tắc bắt buộc cho AI

1. **BẮT BUỘC: Khảo sát trước, chưa triển khai.** Đọc phiếu đầu vào và tài liệu, mã nguồn hoặc quy trình hiện có khi được cung cấp. Chỉ thực hiện các bước khảo sát không làm thay đổi dự án. Phân biệt yêu cầu đã chốt, giả định và thông tin còn thiếu; hỏi nếu thiếu dữ kiện ảnh hưởng đến phạm vi, đầu ra hoặc nghiệm thu.
2. **BẮT BUỘC: Trình kế hoạch trước khi hành động.** Trả lại tóm tắt bài toán và phạm vi, luồng xử lý và các ngoại lệ chính, cấu trúc đề xuất, bảng task cho mốc đầu và cách nghiệm thu. Không tự quyết định công nghệ, kiến trúc, người phụ trách hoặc hạn chưa được chốt; trình bày chúng dưới dạng đề xuất.
3. **DỪNG LẠI CHỜ XÁC NHẬN.** Sau khi trình kế hoạch, không viết mã, sửa file, cài đặt hay chạy lệnh làm thay đổi dự án cho đến khi người dùng xác nhận rõ kế hoạch hoặc task được phép thực hiện. Việc gửi file này không phải là xác nhận triển khai.
4. **BẮT BUỘC: Bám phạm vi đã duyệt.** Chỉ mở chi tiết cho task đang làm. Nếu phát sinh thay đổi về phạm vi, công nghệ hoặc đầu ra chung, nêu tác động và dừng chờ xác nhận trước khi thực hiện phần thay đổi. Báo kết quả kiểm tra thực tế, không đánh dấu xong phần chưa kiểm chứng.

## 1. Phiếu đầu vào — điền cho mỗi dự án

| Cần xác định | Nội dung |
|---|---|
| Tên và bối cảnh | `<Tên dự án, lý do thực hiện, hiện trạng>` |
| Vấn đề cần giải quyết | `<Ai đang gặp khó khăn gì, trong tình huống nào? Có ví dụ hoặc bằng chứng gì?>` |
| Kết quả mong muốn | `<Sau dự án, ai có thể làm được gì hoặc điều gì thay đổi?>` |
| Luồng chính | `<Ai hoặc điều gì khởi động công việc → có đầu vào gì → cần tạo ra đầu ra gì?>` |
| Phạm vi | `<Bắt buộc trong đợt này / để sau / không làm>` |
| Nguồn lực và giới hạn | `<Người, thời gian, ngân sách, tài liệu sẵn có, quy định và quyền truy cập>` |
| Ràng buộc kỹ thuật & môi trường | `<Stack, cơ sở dữ liệu, hệ điều hành/môi trường chạy, quy chuẩn code; ghi rõ công nghệ bắt buộc, không được dùng hoặc chưa chốt>` |
| Bên liên quan | `<Ai sử dụng, ai thực hiện, ai quyết định và ai nghiệm thu?>` |
| Tiêu chí thành công | `<Kết quả quan sát được, ngưỡng nếu có, và bằng chứng dùng để xác nhận>` |
| Mốc và sản phẩm bàn giao | `<Hạn hoặc mốc quan trọng, sản phẩm cần giao, người nhận>` |
| Điều chưa rõ hoặc rủi ro | `<Giả định, thông tin thiếu, phụ thuộc bên ngoài và câu hỏi cần chốt>` |

## 2. Cách phân tích và chọn hướng giải quyết

1. **Hiểu hiện trạng trước khi đề xuất.** Đọc tài liệu và xem quy trình đang có. Tách điều đã xác nhận, giả định và câu hỏi mở. Đừng biến một giải pháp được gợi ý thành yêu cầu nếu chưa rõ vấn đề nó giải quyết.
2. **Vẽ luồng chính và các điểm rẽ.** Bắt đầu từ một tình huống thực tế và mô tả theo khung dưới. Với từng bước, ghi ai thực hiện, cần điều kiện gì, bàn giao gì và ai nhận. Nêu cách xử lý khi thiếu đầu vào, bị từ chối, kết quả không đạt hoặc bước sau không thể tiếp tục.

   ```text
   Tác nhân hoặc sự kiện → Đầu vào và điều kiện → Xử lý / Quyết định
                        → Đầu ra → Người hoặc bước nhận → Cách xác nhận
   Nếu không đạt điều kiện → Dừng / Bổ sung / Làm lại / Chuyển người xử lý
   ```

3. **Chọn phương án vừa đủ.** So sánh các phương án thực tế theo giá trị, công sức, rủi ro và khả năng kiểm chứng. Ghi ngắn gọn lý do chọn và điều kiện khiến quyết định cần xem lại. Nếu còn bất định lớn, làm một thử nghiệm nhỏ có tiêu chí rõ trước khi mở rộng.
4. **Chia theo kết quả, không chia theo danh sách thao tác.** Mỗi mốc phải cho thấy một kết quả kiểm tra được. Ưu tiên hoàn thành một lát cắt nhỏ đi hết luồng chính, rồi bổ sung ngoại lệ và mở rộng theo ưu tiên.

## 3. Chia task, phân công và phối hợp

### Bảng tổng hợp task theo mốc

**Mốc:** `<Tên mốc và kết quả cần đạt>`

| Mã | Tên task | Đầu vào | Đầu ra & Cách test | Trạng thái |
|---|---|---|---|---|
| `<T-01>` | `<Động từ + kết quả>` | `<Điều kiện hoặc mã task phụ thuộc>` | `<Sản phẩm + cách xác nhận đạt>` | `<Chưa làm / Đang làm / Bị chặn / Chờ duyệt / Xong>` |

Mỗi task một dòng. Ghi người phụ trách ở thẻ task đang làm hoặc trong công cụ theo dõi chính thức nếu nhóm đã có. Dùng bảng để xem toàn mốc; không bung chi tiết cho mọi task.

### Thẻ chi tiết — chỉ mở cho task đang làm

| Trường | Nội dung cần ghi |
|---|---|
| Mã / Tên / Mốc | `<Tên dạng động từ + kết quả cần tạo>` |
| Mục tiêu và phạm vi | `<Task giải quyết việc gì; việc nào không thuộc task>` |
| Đầu vào và phụ thuộc | `<Cần gì, ai cung cấp, task nào phải xong trước>` |
| Đầu ra và người nhận | `<Sản phẩm cụ thể, nơi lưu, ai dùng tiếp>` |
| Người phụ trách / Người duyệt | `<Một người chịu trách nhiệm chính; người kiểm tra hoặc nghiệm thu nếu cần>` |
| Ưu tiên / Dự kiến / Hạn | `<Thứ tự ưu tiên, công sức ước tính, mốc cam kết nếu có>` |
| Tiêu chí xong | `<Điều kiện quan sát được + cách kiểm tra + bằng chứng>` |
| Trạng thái / Điểm chặn | `<Chưa làm / Đang làm / Bị chặn / Chờ duyệt / Xong; bước tiếp theo nếu bị chặn>` |

- Chia nhỏ nếu một task có nhiều đầu ra độc lập, cần nhiều người cùng chịu trách nhiệm chính, hoặc chưa thể nói rõ cách nghiệm thu. Việc khảo sát cũng cần đầu ra: kết luận, bằng chứng và quyết định đề xuất.
- Xếp trước những task mở đường cho nhiều việc hoặc giảm rủi ro lớn. Chỉ làm song song khi đã chốt đầu vào, đầu ra và trách nhiệm phần dùng chung. Không tự gán tên người hoặc thời hạn khi chưa được xác nhận.
- Khi đổi yêu cầu hoặc đầu ra dùng chung, ghi lý do, task bị ảnh hưởng, người cần thông báo và kế hoạch mới. Với dự án cá nhân, có thể gộp vai trò nhưng vẫn tự kiểm tra theo tiêu chí đã chốt.
- Chỉ đánh dấu **Xong** khi đầu ra đã có, đã được kiểm tra và người dùng tiếp tìm được. Nếu chưa kiểm tra được, ghi rõ phần còn thiếu thay vì báo hoàn thành.

## 4. Cấu trúc thư mục dự án

Đây là cấu trúc tham chiếu, không phải danh sách thư mục bắt buộc. Giữ quy ước dự án hiện có nếu phù hợp. Dự án nhỏ có thể gộp tài liệu; dự án không có mã nguồn hoặc dữ liệu thì bỏ nhóm tương ứng.

```text
<gốc dự án>/
├── README.md          # Tổng quan, cách bắt đầu và liên kết đến tài liệu chính
├── docs/              # Yêu cầu, luồng xử lý, kế hoạch, phân công, quyết định,
│                      # minh chứng nghiệm thu và tài liệu bàn giao
├── src/               # Mã nguồn, tổ chức theo chức năng hoặc trách nhiệm
├── tests/             # Mã kiểm thử và kịch bản kiểm thử tự động
└── data/              # Mẫu dữ liệu được phép lưu hoặc hướng dẫn lấy dữ liệu
```

Chọn một nơi chính thức cho mỗi loại thông tin và liên kết đến nơi đó thay vì tạo nhiều bản sao. Không lưu dữ liệu nhạy cảm, thông tin truy cập hoặc dữ liệu chưa được phép chia sẻ trong repository. Nếu dữ liệu lớn không nằm trong dự án, ghi cách lấy và điều kiện truy cập thay vì sao chép vào `data/`.

## 5. Nhịp triển khai, nghiệm thu và bàn giao

| Bước | Đầu ra cần có trước khi chuyển bước |
|---|---|
| **Chốt yêu cầu** | Bài toán, phạm vi, luồng chính, tiêu chí nghiệm thu và câu hỏi còn mở |
| **Lập kế hoạch** | Các mốc có đầu ra; task có người phụ trách, phụ thuộc và cách kiểm tra |
| **Thực hiện theo lát cắt** | Một phần dùng được đi qua luồng chính; ghi thay đổi, quyết định và điểm chặn |
| **Kiểm tra và điều chỉnh** | Đối chiếu tiêu chí, thử luồng chính và ngoại lệ có ảnh hưởng; ghi kết quả thực tế |
| **Bàn giao** | Sản phẩm, hướng dẫn, minh chứng, giới hạn, việc còn lại và người nhận đã rõ |

**Mẫu cập nhật sau mỗi mốc:** `Đã xong → Chưa xong/điểm chặn → Quyết định hoặc thay đổi → Minh chứng → Việc tiếp theo, người phụ trách và mốc dự kiến`.
