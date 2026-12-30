"""Đưa mọi lỗi về cùng một dạng JSON: code, message, fields."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

from backend.app.schemas import ErrorResponse

logger = logging.getLogger(__name__)


class ApiError(Exception):
    """Lỗi nghiệp vụ có thể hiển thị cho người dùng."""

    def __init__(self, status: int, code: str, message: str, **fields: str) -> None:
        super().__init__(message)
        self.status = status
        self.body = ErrorResponse(code=code, message=message, fields=fields)


def customer_not_found(customer_id: int) -> ApiError:
    message = f"Không có khách hàng mã {customer_id}."
    return ApiError(404, "customer_not_found", message, customer_id="Không tồn tại.")


def _response(status: int, body: ErrorResponse) -> JSONResponse:
    return JSONResponse(status_code=status, content=body.model_dump())


# Khóa là loại lỗi của Pydantic. Giá trị trong ngoặc nhọn lấy từ ngữ cảnh của lỗi.
MESSAGES = {
    "missing": "Bắt buộc phải có.",
    "int_parsing": "Phải là số nguyên.",
    "int_type": "Phải là số nguyên.",
    "int_from_float": "Phải là số nguyên.",
    "greater_than_equal": "Phải từ {ge} trở lên.",
    "less_than_equal": "Không được vượt quá {le}.",
    "literal_error": "Chỉ nhận một trong các giá trị: {expected}.",
    "string_pattern_mismatch": "Chỉ gồm chữ không dấu, số, dấu chấm, gạch ngang và gạch dưới.",
    "extra_forbidden": "Tham số không được hỗ trợ.",
    "bool_type": "Phải là true hoặc false.",
    "string_too_long": "Không được dài quá {max_length} ký tự.",
    "json_invalid": "Nội dung không phải JSON hợp lệ.",
}


def _describe(error: dict) -> tuple[str, str]:
    # Phần tử đầu của loc là nơi chứa tham số (query, path, body), không phải tên trường.
    if error["type"] == "json_invalid":
        return "body", MESSAGES["json_invalid"]
    name = ".".join(str(part) for part in error["loc"][1:]) or str(error["loc"][0])
    message = MESSAGES.get(error["type"], "Giá trị không hợp lệ.")
    return name, message.format_map(error.get("ctx", {}))


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    def handle_api_error(request: Request, error: ApiError) -> JSONResponse:
        return _response(error.status, error.body)

    @app.exception_handler(RequestValidationError)
    def handle_validation(request: Request, error: RequestValidationError) -> JSONResponse:
        fields = dict(_describe(item) for item in error.errors())
        body = ErrorResponse(code="invalid_input", message="Dữ liệu chưa hợp lệ.", fields=fields)
        return _response(422, body)

    @app.exception_handler(HTTPException)
    def handle_http(request: Request, error: HTTPException) -> JSONResponse:
        messages = {404: "Không tìm thấy đường dẫn.", 405: "Phương thức không được hỗ trợ."}
        message = messages.get(error.status_code, "Yêu cầu không thực hiện được.")
        return _response(error.status_code, ErrorResponse(code="http_error", message=message))

    @app.exception_handler(OperationalError)
    def handle_database(request: Request, error: OperationalError) -> JSONResponse:
        logger.error("Không kết nối được database", exc_info=error)
        body = ErrorResponse(
            code="database_unavailable", message="Không kết nối được database. Hãy thử lại sau."
        )
        return _response(503, body)

    @app.exception_handler(Exception)
    def handle_unexpected(request: Request, error: Exception) -> JSONResponse:
        # Starlette vẫn ghi đầy đủ lỗi ở máy chủ, phản hồi không lộ chi tiết.
        body = ErrorResponse(code="internal_error", message="Máy chủ gặp lỗi ngoài dự kiến.")
        return _response(500, body)
