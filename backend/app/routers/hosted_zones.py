from fastapi import APIRouter, FastAPI, Request, Response
from fastapi.responses import JSONResponse

from app.dependencies import Database, SessionToken
from app.errors import (
    LIMIT_ERROR,
    UNAUTHORIZED,
    VALIDATION_ERROR,
    WRITE_ERRORS,
    ErrorResponse,
    ErrorResponses,
    FieldError,
    error_response,
)
from app.schemas.hosted_zones import (
    VpcCatalog,
    ZoneCreate,
    ZoneDetail,
    ZoneList,
    ZoneUpdate,
)
from app.services import hosted_zones as zones

router = APIRouter(prefix="/api", tags=["hosted zones"])
NOT_FOUND: ErrorResponses = {
    404: {"model": ErrorResponse, "description": "Hosted zone not found"}
}


def register_zone_errors(app: FastAPI) -> None:
    @app.exception_handler(zones.ZoneNotFound)
    async def zone_missing(
        _request: Request, _error: zones.ZoneNotFound
    ) -> JSONResponse:
        return error_response(404, "ZONE_NOT_FOUND", "Hosted zone not found.")

    @app.exception_handler(zones.ZoneNotEmpty)
    async def zone_not_empty(
        _request: Request, _error: zones.ZoneNotEmpty
    ) -> JSONResponse:
        return error_response(
            409, "ZONE_NOT_EMPTY", "Delete the zone's non-default record sets first."
        )

    @app.exception_handler(zones.ZoneLimitReached)
    async def zone_limit(
        _request: Request, _error: zones.ZoneLimitReached
    ) -> JSONResponse:
        return error_response(429, "ZONE_LIMIT_REACHED", "Hosted zone limit reached.")

    @app.exception_handler(zones.InvalidZone)
    async def invalid_zone(_request: Request, error: zones.InvalidZone) -> JSONResponse:
        return error_response(
            422,
            "VALIDATION_ERROR",
            str(error),
            details=[
                FieldError(
                    field=["body", error.field], code="invalid", message=str(error)
                )
            ],
        )


@router.get("/mock/vpcs", response_model=VpcCatalog, responses=UNAUTHORIZED)
def list_vpcs(db: Database, token: SessionToken) -> VpcCatalog:
    return VpcCatalog(items=zones.list_vpcs(db, token))


@router.get("/hosted-zones", response_model=ZoneList, responses=UNAUTHORIZED)
def list_zones(db: Database, token: SessionToken) -> ZoneList:
    return zones.list_zones(db, token)


@router.post(
    "/hosted-zones",
    status_code=201,
    response_model=ZoneDetail,
    responses={**UNAUTHORIZED, **WRITE_ERRORS, **VALIDATION_ERROR, **LIMIT_ERROR},
)
def create_zone(db: Database, token: SessionToken, body: ZoneCreate) -> ZoneDetail:
    return zones.create_zone(db, token, body)


@router.get(
    "/hosted-zones/{zone_id}",
    response_model=ZoneDetail,
    responses={**UNAUTHORIZED, **NOT_FOUND},
)
def get_zone(db: Database, token: SessionToken, zone_id: str) -> ZoneDetail:
    return zones.get_zone(db, token, zone_id)


@router.patch(
    "/hosted-zones/{zone_id}",
    response_model=ZoneDetail,
    responses={**UNAUTHORIZED, **NOT_FOUND, **WRITE_ERRORS, **VALIDATION_ERROR},
)
def update_zone(
    db: Database, token: SessionToken, zone_id: str, body: ZoneUpdate
) -> ZoneDetail:
    return zones.update_zone(db, token, zone_id, body)


@router.delete(
    "/hosted-zones/{zone_id}",
    status_code=204,
    responses={
        **UNAUTHORIZED,
        **NOT_FOUND,
        **WRITE_ERRORS,
        409: {
            "model": ErrorResponse,
            "description": "Hosted zone contains user records",
        },
    },
)
def delete_zone(db: Database, token: SessionToken, zone_id: str) -> Response:
    zones.delete_zone(db, token, zone_id)
    return Response(status_code=204)
