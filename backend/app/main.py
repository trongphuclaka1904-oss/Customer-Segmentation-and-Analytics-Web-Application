"""Khởi tạo ứng dụng FastAPI."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api import cluster, customers, health, history, models, segments
from backend.app.config import get_settings
from backend.app.errors import register_error_handlers


def create_app() -> FastAPI:
    app = FastAPI(title="Customer Segmentation and Analytics")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=get_settings().cors_origin_list,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type", "Idempotency-Key"],
    )
    register_error_handlers(app)
    for module in (health, customers, cluster, segments, history, models):
        app.include_router(module.router)
    return app


app = create_app()
