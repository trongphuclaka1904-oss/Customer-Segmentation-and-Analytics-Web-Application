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
    request_hash = _digest(payload).hex()
    try:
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
        session.flush()
        if assignment is not None:
            session.add(assignment)
        session.commit()
        return response
    except BaseException:
        session.rollback()
        raise
