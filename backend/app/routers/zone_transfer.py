from typing import Literal

from fastapi import APIRouter, Response

from app.dependencies import Database, SessionToken
from app.errors import LIMIT_ERROR, VALIDATION_ERROR
from app.routers.dns_records import MUTATION_ERRORS, READ_ERRORS
from app.schemas.zone_transfer import BindImport, ImportPreview, ImportResult
from app.services import zone_transfer

router = APIRouter(
    prefix="/api/hosted-zones/{zone_id}", tags=["Zone import and export"]
)
IMPORT_ERRORS = {**MUTATION_ERRORS, **VALIDATION_ERROR, **LIMIT_ERROR}
EXPORT_MEDIA = {"json": "application/json", "bind": "text/plain"}


@router.post("/import/preview", response_model=ImportPreview, responses=IMPORT_ERRORS)
def preview_import(
    db: Database, token: SessionToken, zone_id: str, body: BindImport
) -> ImportPreview:
    return zone_transfer.preview_import(db, token, zone_id, body.text)


@router.post(
    "/import", status_code=201, response_model=ImportResult, responses=IMPORT_ERRORS
)
def import_records(
    db: Database, token: SessionToken, zone_id: str, body: BindImport
) -> ImportResult:
    return zone_transfer.import_records(db, token, zone_id, body.text)


@router.get(
    "/export",
    response_class=Response,
    responses={
        **READ_ERRORS,
        200: {"content": {media: {} for media in EXPORT_MEDIA.values()}},
    },
)
def export_zone(
    db: Database, token: SessionToken, zone_id: str, format: Literal["json", "bind"]
) -> Response:
    filename, content = zone_transfer.export_zone(db, token, zone_id, format)
    return Response(
        content,
        media_type=EXPORT_MEDIA[format],
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
