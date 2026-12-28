"""Đọc cấu hình từ biến môi trường và tệp .env ở thư mục gốc."""

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        # Không in giá trị đầu vào khi báo lỗi, vì DATABASE_URL chứa mật khẩu.
        hide_input_in_errors=True,
    )

    database_url: str
    test_database_url: str | None = None
    model_dir: Path = Path("ml/artifacts")
    api_host: str = "127.0.0.1"
    api_port: int = 8000
    cors_origins: str = "http://127.0.0.1:5173,http://localhost:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def model_path(self) -> Path:
        """Đường dẫn tương đối được tính từ thư mục gốc của dự án."""
        return ROOT_DIR / self.model_dir


@lru_cache
def get_settings() -> Settings:
    return Settings()
