"""Khởi tạo ứng dụng FastAPI."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api import health
from backend.app.config import get_settings


def create_app() -> FastAPI:
    app = FastAPI(title="Customer Segmentation and Analytics")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origin_list,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "Idempotency-Key"],
    )
    app.include_router(health.router)
    return app


app = create_app()
