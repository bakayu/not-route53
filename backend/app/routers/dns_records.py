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
from app.schemas.dns_records import (
    DeletedRecords,
    RecordBatch,
    RecordCreate,
    RecordDetail,
    RecordIds,
    RecordList,
    RecordUpdate,
)
from app.services import dns_records as records
from app.services.dns_validation import InvalidRecord

router = APIRouter(prefix="/api/hosted-zones/{zone_id}/records", tags=["DNS records"])
READ_ERRORS: ErrorResponses = {
    **UNAUTHORIZED,
    404: {"model": ErrorResponse, "description": "Hosted zone or record set not found"},
}
MUTATION_ERRORS: ErrorResponses = {
    **READ_ERRORS,
    **WRITE_ERRORS,
    409: {
        "model": ErrorResponse,
        "description": "Protected default or conflicting record set",
    },
}


def register_record_errors(app: FastAPI) -> None:
    @app.exception_handler(records.RecordNotFound)
    async def missing(
        _request: Request, _error: records.RecordNotFound
    ) -> JSONResponse:
        return error_response(404, "RECORD_NOT_FOUND", "Record set not found.")

    @app.exception_handler(records.RecordConflict)
    async def conflict(
        _request: Request, error: records.RecordConflict
    ) -> JSONResponse:
        return error_response(409, "RECORD_CONFLICT", str(error))

    @app.exception_handler(InvalidRecord)
    async def invalid(_request: Request, error: InvalidRecord) -> JSONResponse:
        return error_response(
            422,
            "VALIDATION_ERROR",
            str(error),
            details=[
                FieldError(
                    field=["body", *error.path], code="invalid", message=str(error)
                )
            ],
        )

    @app.exception_handler(records.RecordLimitReached)
    async def limit(
        _request: Request, _error: records.RecordLimitReached
    ) -> JSONResponse:
        return error_response(
            429, "RECORD_LIMIT_REACHED", "Hosted zone record set limit reached."
        )


@router.get("", response_model=RecordList, responses=READ_ERRORS)
def list_records(db: Database, token: SessionToken, zone_id: str) -> RecordList:
    return records.list_records(db, token, zone_id)


@router.post(
    "",
    status_code=201,
    response_model=RecordDetail,
    responses={**MUTATION_ERRORS, **VALIDATION_ERROR, **LIMIT_ERROR},
)
def create_record(
    db: Database, token: SessionToken, zone_id: str, body: RecordCreate
) -> RecordDetail:
    return records.create_records(db, token, zone_id, [body])[0]


@router.post(
    "/bulk-create",
    status_code=201,
    response_model=list[RecordDetail],
    responses={**MUTATION_ERRORS, **VALIDATION_ERROR, **LIMIT_ERROR},
)
def bulk_create(
    db: Database, token: SessionToken, zone_id: str, body: RecordBatch
) -> list[RecordDetail]:
    return records.create_records(db, token, zone_id, body, bulk=True)


@router.post(
    "/bulk-delete",
    response_model=DeletedRecords,
    responses={**MUTATION_ERRORS, **VALIDATION_ERROR},
)
def bulk_delete(
    db: Database, token: SessionToken, zone_id: str, body: RecordIds
) -> DeletedRecords:
    return DeletedRecords(
        deleted_count=records.delete_records(db, token, zone_id, body)
    )


@router.get("/{record_id}", response_model=RecordDetail, responses=READ_ERRORS)
def get_record(
    db: Database, token: SessionToken, zone_id: str, record_id: str
) -> RecordDetail:
    return records.get_record(db, token, zone_id, record_id)


@router.patch(
    "/{record_id}",
    response_model=RecordDetail,
    responses={**MUTATION_ERRORS, **VALIDATION_ERROR},
)
def update_record(
    db: Database, token: SessionToken, zone_id: str, record_id: str, body: RecordUpdate
) -> RecordDetail:
    return records.update_record(db, token, zone_id, record_id, body)


@router.delete("/{record_id}", status_code=204, responses=MUTATION_ERRORS)
def delete_record(
    db: Database, token: SessionToken, zone_id: str, record_id: str
) -> Response:
    records.delete_records(db, token, zone_id, [record_id])
    return Response(status_code=204)
