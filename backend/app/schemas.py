"""Hợp đồng JSON của API."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str


class ReadyResponse(BaseModel):
    status: str
    model_version: str


class ErrorResponse(BaseModel):
    """Dạng lỗi chung. `fields` chỉ rõ phần nào sai để giao diện hiển thị đúng chỗ."""

    code: str
    message: str
    fields: dict[str, str] = {}
