"""Hợp đồng đặc trưng dùng chung cho database, API và mô hình.

Đây là nơi DUY NHẤT khai báo thứ tự sáu đặc trưng. Đổi thứ tự sẽ làm sai mọi gói mô hình đã lưu.
"""

FEATURES = (
    "fresh",
    "milk",
    "grocery",
    "frozen",
    "detergents_paper",
    "delicassen",
)

# Giới hạn trên của kiểu INTEGER trong PostgreSQL.
MAX_SPEND = 2_147_483_647
