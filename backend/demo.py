"""API demo với mô hình GIẢ, chỉ để làm giao diện. Chạy bằng: uv run python main.py --demo

Ứng dụng thật (backend.app.main) không bao giờ dùng tệp này.
"""

from backend.app.main import app
from backend.tests import fake_model
from ml import inference, profiling

inference.assign = fake_model.assign
inference.project = fake_model.project
profiling.summarize = fake_model.summarize

app.title += " (DEMO, dữ liệu giả)"
