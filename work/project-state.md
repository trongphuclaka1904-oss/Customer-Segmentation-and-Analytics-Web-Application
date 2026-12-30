# Project change record

## Requirement checklist

- [x] Keep the project name and slide titles in English.
- [x] Keep explanatory body text in Vietnamese where appropriate.
- [x] Cover the BA requirements for problem, dataset, features, preprocessing, K-Means, evaluation and pipeline.
- [x] Add the missing application requirements for database, API, screens, project structure, libraries and testing.
- [x] Preserve a restorable copy of the original deck.
- [x] Validate the saved PPTX package and confirm slide and notes counts.

## Revision log

| Revision | File | Purpose | Verification |
| --- | --- | --- | --- |
| r1 | `Midterm-Submission/01-Presentation-Topic-7.pptx` | Updated all 12 slide titles to English and added the missing BA requirements to the existing layouts. | Extracted slide text, confirmed 12 slides, 12 notes, the UCI hyperlink and a readable ZIP package. |

## Main and backup

- Main deck: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Backup: `work/project-backup/01-Presentation-Topic-7-before-complete-edit.pptx`
- Backup verification: SHA-256 matched before editing.

## Verification limitation

The local PowerPoint renderer was unavailable in this environment. XML content, package structure and preserved notes were checked. A visual PowerPoint render still needs a final manual check for text wrapping and clipping.

## Revision r2

- File: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Purpose: Rewrote the speaker notes for all 12 slides into concise Vietnamese speaking scripts while preserving the presenter names and the existing slide design/content.
- Backup: `work/project-backup/01-Presentation-before-speaker-notes-edit.pptx`
- Verification: Reopened the saved PPTX package, confirmed 12 slides and 12 notes slides, and checked that every notes slide contains the intended presenter name and script.
- Limitation: PowerPoint rendering was unavailable locally, so visual wrapping was not manually checked in PowerPoint.

## Repair note

- The first repackaging omitted `[Content_Types].xml`, which caused the relationship parsing error.
- Repaired deck: `Midterm-Submission/01-Presentation-Topic-7-fixed.pptx`, containing `[Content_Types].xml`, 12 slides and 12 notes slides.
- The original target file is currently locked by another process, so it has not yet been replaced in place.
- After the file lock was released, the repaired deck was copied back to `Midterm-Submission/01-Presentation-Topic-7.pptx` and the temporary fixed copy was removed.
- Final package check: `[Content_Types].xml` present, 12 slide XML files, 12 notes slide XML files, and 12 slide relationship files.
- Repacked the repaired deck with .NET ZipArchive using root-relative entries. Final package check: `[Content_Types].xml` present at ZIP root, 12 slides and 12 notes slides.

## Revision r3

- File: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Purpose: Expanded all 12 speaker notes with explicit sections for the current presentation phase, work being performed and expected result, while preserving presenter names.
- Backup: `work/project-backup/01-Presentation-before-detailed-notes-edit.pptx`
- Verification: Standard ZIP package rebuilt with .NET ZipArchive. Confirmed `[Content_Types].xml`, 12 slides, 12 notes slides, and the new labels in the saved notes.

## Revision r4

- Intended file: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Prepared file: `Midterm-Submission/01-Presentation-Topic-7-investor.pptx`
- Purpose: Rewrote all 12 speaker notes in a persuasive investor-facing voice, emphasizing business pain, product value, technical reliability, scalability and expected outcomes while preserving presenter names.
- Backup: `work/project-backup/01-Presentation-before-investor-notes-edit.pptx`
- Verification: Prepared package contains `[Content_Types].xml`, 12 slides and 12 notes slides. The original target is currently locked by another process and still needs replacement in place.
- The investor-style notes were copied into the original target after the file lock was released. Temporary investor copy was removed.

## Revision r5

- File: `Midterm-Submission/01-Presentation-Topic-7.pptx`
- Purpose: Applied consistency edits from the comparison with documents 02 and 03. Corrected slide counters 7–10 to 07/12–10/12, changed the dataset wording to 8 integer columns, expanded slide 12's primary tool list, and narrowed investor notes to the documented 440-customer annual-spend sample.
- Backup: `work/project-backup/01-Presentation-before-consistency-edit.pptx`
- Verification: Standard ZIP package contains `[Content_Types].xml`, 12 slides and 12 notes slides. Text replacements were found in the saved package.

## Revision r6

- Files: `Midterm-Submission/02-Implementation-Pipeline-Topic-7.md`, `Midterm-Submission/03-Project-Architecture-and-File-Structure-Topic-7.md`
- Purpose: Fixed the feature-order contradiction by making inference use the explicit schema order, replaced the vague "Người A" handoff with Nguyễn Tuấn Vỹ, and clarified that `docs/` is planned while the current documents are in `Midterm-Submission/`.
- Backups: `work/project-backup/02-Implementation-Pipeline-before-doc-fix.md`, `work/project-backup/03-Project-Architecture-before-doc-fix.md`
- Verification: Confirmed the explicit feature order appears consistently in both documents and all five referenced local diagram/document paths exist.

## 2026-12-30 · Tích hợp wholesale-v1

- Đối chiếu 12 slide, tài liệu 02 và 03. Hoàn thiện ứng dụng, cải thiện UI/UX và viết README theo mẫu bài thực hành.
- Bản chính tại thư mục gốc. Git 1aaf75b trước cập nhật, b9866e0 sau fast-forward origin/main. Bản sao tệp khóa cục bộ trước cập nhật ở work/project-backup/dec30-1aaf75b/package-lock.json. Chưa push. Giữ nguyên bản nộp giữa kỳ.
- SHA-256 khớp tệp UCI 292. Đã thêm 440 hồ sơ vào database chính trống, kích hoạt wholesale-v1 và ghi 440 lượt gán. Khôi phục mã nguồn không hoàn tác PostgreSQL. Gói joblib nằm ngoài Git.
- Thêm nhập, huấn luyện, suy luận, giải thích và phân tích trong ml/ và scripts/. Cập nhật API, giao diện, README, PROJECT_GUIDE và docs/analysis. Sửa lệnh test Node trên Windows.
- Đã kiểm tra 170 ca Python, 5 ca Node, build, ml.contract, Alembic 0001, 440 nhãn API trùng lúc huấn luyện, CSV theo cụm 145/83/212. Đã xem 7 màn hình và thử lỗi nhập liệu. Chưa thử cài trên máy thứ hai.

## 2026-12-30 · Đối chiếu Topic 7 và dọn chú thích

- Đối chiếu Topics-Final.pdf trang 1–3, 7, 9–10 và 13–17. Cần xem lại CSV, tập test độc lập và gói nộp. Các đề xuất chưa thay đổi nghiệp vụ.
- Bản chính ở gốc dự án. Đã xác minh bản sao trước chỉnh sửa tại work/project-backup/topic7-before-clean.zip cho 69 tệp và nhật ký. Dọn 63 chú thích Python, 82 docstring nội bộ và 65 chú thích frontend. Giữ mô tả OpenAPI, thông tin migration và chỉ dẫn định dạng.
- Đã đối chiếu cây cú pháp Python, nội dung frontend ngoài chú thích và khoảng trắng, OpenAPI và 440 điểm PCA. 170 kiểm thử Python, 5 kiểm thử Node và bản build đạt. Có cảnh báo tương thích TestClient/httpx.
