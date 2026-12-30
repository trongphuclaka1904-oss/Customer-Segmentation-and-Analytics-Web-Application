from fastapi import APIRouter

from backend.app.api.common import SessionDep, error_responses
from backend.app.models import ModelVersion
from backend.app.schemas import ModelVersionInfo, ModelVersionList
from backend.app.services.model_registry import list_versions

router = APIRouter(tags=["models"])


def _to_info(row: ModelVersion) -> ModelVersionInfo:
    keys = ("seed", "n_samples", "explained_variance_ratio", "segments", "evaluation")
    return ModelVersionInfo(
        preprocessing=row.model_metadata.get("preprocessing"),
        version=row.version,
        k=row.k,
        is_active=row.is_active,
        created_at=row.created_at,
        **{key: row.model_metadata[key] for key in keys},
    )


@router.get("/model-versions", responses=error_responses(503))
def get_model_versions(session: SessionDep) -> ModelVersionList:
    """Mới nhất trước."""
    return ModelVersionList(items=[_to_info(row) for row in list_versions(session)])
