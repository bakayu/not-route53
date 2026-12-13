import logging
from collections.abc import Mapping
from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException

logger = logging.getLogger(__name__)


class FieldError(BaseModel):
    field: list[str | int]
    code: str
    message: str


class ErrorBody(BaseModel):
    code: str
    message: str
    details: list[FieldError] | None = None


class ErrorResponse(BaseModel):
    error: ErrorBody


type ErrorResponses = dict[int | str, dict[str, str | type[ErrorResponse]]]

UNAUTHORIZED: ErrorResponses = {
    401: {"model": ErrorResponse, "description": "Session required"}
}
WRITE_ERRORS: ErrorResponses = {
    403: {"model": ErrorResponse, "description": "Origin forbidden"},
    413: {"model": ErrorResponse, "description": "Request too large"},
}
VALIDATION_ERROR: ErrorResponses = {
    422: {"model": ErrorResponse, "description": "Invalid request body"}
}
LIMIT_ERROR: ErrorResponses = {
    429: {"model": ErrorResponse, "description": "Demo limit reached"}
}


def error_response(
    status: int,
    code: str,
    message: str,
    *,
    details: list[FieldError] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    body = ErrorResponse(error=ErrorBody(code=code, message=message, details=details))
    return JSONResponse(
        body.model_dump(mode="json", exclude_none=True),
        status_code=status,
        headers=headers,
    )


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(HTTPException)
    async def handle_http_error(_request: Request, exc: HTTPException) -> JSONResponse:
        try:
            status = HTTPStatus(exc.status_code)
            code, message = status.name, status.phrase
        except ValueError:
            code, message = "HTTP_ERROR", "Request failed."
        return error_response(exc.status_code, code, message, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        details = [
            FieldError(
                field=list(error["loc"]),
                code=error["type"],
                message="Invalid or missing value.",
            )
            for error in exc.errors()
        ]
        return error_response(
            422, "VALIDATION_ERROR", "Check the request fields.", details=details
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(
        _request: Request, exc: Exception
    ) -> JSONResponse:
        logger.error(
            "Unhandled request error",
            extra={"exception_type": type(exc).__name__},
        )
        return error_response(
            500, "INTERNAL_SERVER_ERROR", "An unexpected error occurred."
        )
