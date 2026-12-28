"""Bảo đảm một thao tác ghi chỉ có hiệu lực một lần, kể cả khi client gửi lại hoặc gửi đồng thời."""

import hashlib
import json
from collections.abc import Callable
from uuid import UUID, uuid4

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.app.errors import ApiError
from backend.app.models import ApiOperation, CustomerSegment


def _digest(value: object) -> bytes:
    text = json.dumps(value, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(text.encode("utf-8")).digest()


def run_once(
    session: Session,
    *,
    endpoint: str,
    key: str,
    payload: dict,
    action: Callable[[UUID], tuple[dict, CustomerSegment | None]],
    status: int = 201,
) -> dict:
    """Chạy `action` và lưu phản hồi trong cùng một giao dịch.

    `action` trả về phản hồi JSON và lượt gán cần ghi (nếu có). Gửi lại cùng khóa và cùng nội dung
    sẽ nhận phản hồi cũ. Mọi lỗi đều hoàn tác toàn bộ, nên khóa đó vẫn dùng lại được để thử lại.
    """
    request_hash = _digest(payload).hex()
    try:
        # Hai yêu cầu cùng khóa phải xếp hàng: yêu cầu sau chờ đến khi yêu cầu trước commit.
        lock_id = int.from_bytes(_digest([endpoint, key])[:8], signed=True)
        session.execute(select(func.pg_advisory_xact_lock(lock_id)))
        saved = session.scalar(
            select(ApiOperation).where(
                ApiOperation.endpoint == endpoint, ApiOperation.request_key == key
            )
        )
        if saved is not None:
            if saved.request_hash != request_hash:
                message = "Khóa yêu cầu này đã dùng cho một nội dung khác."
                fields = {"Idempotency-Key": "Tạo khóa mới cho thao tác mới."}
                raise ApiError(409, "idempotency_conflict", message, **fields)
            response = saved.response_json
            session.rollback()
            return response

        operation_id = uuid4()
        response, assignment = action(operation_id)
        session.add(
            ApiOperation(
                operation_id=operation_id,
                endpoint=endpoint,
                request_key=key,
                request_hash=request_hash,
                response_json=response,
                response_status=status,
            )
        )
        # Lượt gán tham chiếu tới thao tác, nên thao tác phải được ghi trước.
        session.flush()
        if assignment is not None:
            session.add(assignment)
        session.commit()
        return response
    except BaseException:
        session.rollback()
        raise
