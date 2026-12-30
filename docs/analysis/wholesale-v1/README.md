# Phân tích lô UCI · wholesale-v1

440 khách, 0 ô chi tiêu trống, 0 dòng trùng cả sáu khoản chi. Giữ các giá trị lớn hợp lệ.

## Phân bố chi tiêu theo đơn vị tiền tệ của nguồn

| Nhóm hàng | Min | Q1 | Trung vị | Q3 | Max | Ngoài 1,5 IQR |
|---|---:|---:|---:|---:|---:|---:|
| fresh | 3 | 3127.75 | 8504 | 16933.8 | 112151 | 20 |
| milk | 55 | 1533 | 3627 | 7190.25 | 73498 | 28 |
| grocery | 3 | 2153 | 4755.5 | 10655.8 | 92780 | 24 |
| frozen | 25 | 742.25 | 1526 | 3554.25 | 60869 | 43 |
| detergents_paper | 3 | 256.75 | 816.5 | 3922 | 40827 | 30 |
| delicassen | 3 | 408.25 | 965.5 | 1820.25 | 47943 | 27 |

![Phân bố gốc](boxplot.png)

Tương quan Pearson giữa grocery và detergents_paper là 0.925. Hai khoản này thường tăng cùng nhau trong mẫu. [Ma trận tương quan](pearson.csv).

## So sánh K

Seed 42, k-means++, 20 lần khởi tạo. Mỗi phương án lấy mẫu có hoàn lại 100 lần, mỗi lần 440 dòng và 10 lần khởi tạo, seed từ 43 đến 142. Fit lại tiền xử lý trên từng mẫu. ARI so sánh nhãn dự đoán trên 440 dòng với nhãn gốc của phương án đó. P10 là phân vị 10% của ARI.

| Tiền xử lý | K | Silhouette | Inertia | ARI | P10 | Số khách theo mã cụm |
|---|---:|---:|---:|---:|---:|---|
| StandardScaler | 2 | 0.614 | 1954.6 | 0.667 | 0.423 | [36, 404] |
| StandardScaler | 3 | 0.548 | 1608.4 | 0.549 | 0.292 | [2, 45, 393] |
| StandardScaler | 4 | 0.348 | 1317.8 | 0.568 | 0.127 | [5, 10, 110, 315] |
| StandardScaler | 5 | 0.369 | 1058.8 | 0.748 | 0.602 | [1, 10, 63, 96, 270] |
| StandardScaler | 6 | 0.378 | 915.7 | 0.692 | 0.527 | [1, 10, 2, 49, 98, 280] |
| StandardScaler | 7 | 0.303 | 822.7 | 0.595 | 0.386 | [1, 5, 2, 31, 50, 112, 239] |
| StandardScaler | 8 | 0.320 | 737.4 | 0.693 | 0.535 | [1, 5, 2, 28, 44, 99, 42, 219] |
| log1p + StandardScaler | 2 | 0.290 | 1844.1 | 0.901 | 0.745 | [188, 252] |
| log1p + StandardScaler | 3 | 0.258 | 1553.4 | 0.759 | 0.349 | [145, 83, 212] |
| log1p + StandardScaler | 4 | 0.188 | 1386.9 | 0.634 | 0.401 | [118, 129, 61, 132] |
| log1p + StandardScaler | 5 | 0.192 | 1266.1 | 0.578 | 0.394 | [100, 100, 54, 96, 90] |
| log1p + StandardScaler | 6 | 0.195 | 1174.5 | 0.589 | 0.418 | [91, 83, 56, 85, 110, 15] |
| log1p + StandardScaler | 7 | 0.196 | 1086.4 | 0.599 | 0.451 | [48, 89, 40, 20, 118, 84, 41] |
| log1p + StandardScaler | 8 | 0.191 | 1024.0 | 0.568 | 0.444 | [78, 68, 21, 46, 107, 80, 12, 28] |

Khi chỉ chuẩn hóa, K = 3 tạo một cụm hai khách. Sau log1p, K = 2 ổn định hơn, nhưng K = 3 phân biệt được nhóm chi lớn trên nhiều mặt hàng với nhóm thiên về tạp hóa. K = 4 giảm cả Silhouette và ARI so với K = 3. Chỉ đối chiếu khoảng cách trong cùng cách biến đổi.

## Hồ sơ trên thang gốc

| Cụm | Số khách | Tỷ trọng chi | Trung vị tổng chi | fresh | milk | grocery | frozen | detergents_paper | delicassen |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0 · Chi lớn, đa ngành hàng | 145 | 52.8% | 46100 | 12205 | 7209 | 9965 | 2033 | 3378 | 2005 |
| 1 · Tạp hóa, sữa và tẩy rửa | 83 | 16.6% | 27251 | 1531 | 6154 | 10487 | 398 | 4196 | 490 |
| 2 · Đồ tươi và đông lạnh | 212 | 30.6% | 18498 | 9635 | 1598.5 | 2151 | 2151 | 274.5 | 686 |

5 khách vượt ngưỡng khoảng cách P99 (4.2077). Đây là tín hiệu rà soát hồ sơ, không phải bằng chứng khách nhập sai.

Đánh giá nội bộ trên một nguồn dữ liệu. Không có nhãn đúng để tính Accuracy hay dữ liệu theo thời gian để suy ra xu hướng.
