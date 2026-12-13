from typing import Annotated

from fastapi import APIRouter, Depends, FastAPI, Request, Response
from fastapi.responses import JSONResponse
from fastapi.security import APIKeyCookie
from sqlmodel import Session

from app.core_auth import production
from app.database import get_session
from app.errors import ErrorResponse, error_response
from app.schemas.auth import (
    Credentials,
    DeleteAccountRequest,
    Identity,
    ResetRequest,
    ResetResult,
)
from app.services import auth
from app.services.session_access import SessionRequired

COOKIE_NAME = "route53_session"
cookie = APIKeyCookie(name=COOKIE_NAME, auto_error=False)
SessionToken = Annotated[str | None, Depends(cookie)]
Database = Annotated[Session, Depends(get_session)]
type ErrorResponses = dict[int | str, dict[str, str | type[ErrorResponse]]]

router = APIRouter(prefix="/api")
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


def register_auth_errors(app: FastAPI) -> None:
    @app.exception_handler(SessionRequired)
    async def missing_session(_request: Request, _exc: SessionRequired) -> JSONResponse:
        return error_response(401, "SESSION_REQUIRED", "Sign in to continue.")

    @app.exception_handler(auth.DemoLimitReached)
    async def demo_limit(
        _request: Request, _exc: auth.DemoLimitReached
    ) -> JSONResponse:
        return error_response(
            429, "DEMO_LIMIT_REACHED", "Demo limit reached. Try again later."
        )

    @app.exception_handler(auth.UsernameTaken)
    async def username_taken(
        _request: Request, _exc: auth.UsernameTaken
    ) -> JSONResponse:
        return error_response(409, "USERNAME_TAKEN", "That username is already in use.")

    @app.exception_handler(auth.InvalidCredentials)
    async def invalid_credentials(
        _request: Request, _exc: auth.InvalidCredentials
    ) -> JSONResponse:
        return error_response(
            401, "INVALID_CREDENTIALS", "Incorrect username or password."
        )

    @app.exception_handler(auth.IncorrectCurrentPassword)
    async def incorrect_password(
        _request: Request, _exc: auth.IncorrectCurrentPassword
    ) -> JSONResponse:
        return error_response(
            403, "INCORRECT_PASSWORD", "The current password is incorrect."
        )


def _set_session_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=auth.SESSION_TTL,
        httponly=True,
        secure=production(),
        samesite="lax",
        path="/",
    )


def _clear_session_cookie() -> Response:
    response = Response(status_code=204)
    response.delete_cookie(
        COOKIE_NAME, httponly=True, secure=production(), samesite="lax", path="/"
    )
    return response


@router.post(
    "/auth/register",
    status_code=201,
    response_model=Identity,
    responses={
        **WRITE_ERRORS,
        **VALIDATION_ERROR,
        **LIMIT_ERROR,
        409: {"model": ErrorResponse, "description": "Username unavailable"},
    },
)
def register(
    response: Response, db: Database, token: SessionToken, body: Credentials
) -> Identity:
    identity, new_token = auth.register(
        db, token, body.username, body.password.get_secret_value()
    )
    _set_session_cookie(response, new_token)
    return identity


@router.post(
    "/auth/login",
    response_model=Identity,
    responses={
        **WRITE_ERRORS,
        **VALIDATION_ERROR,
        **LIMIT_ERROR,
        401: {"model": ErrorResponse, "description": "Invalid credentials"},
    },
)
def login(
    response: Response, db: Database, token: SessionToken, body: Credentials
) -> Identity:
    identity, new_token = auth.login(
        db, token, body.username, body.password.get_secret_value()
    )
    _set_session_cookie(response, new_token)
    return identity


@router.get("/auth/me", response_model=Identity, responses=UNAUTHORIZED)
def me(db: Database, token: SessionToken) -> Identity:
    return auth.current_identity(db, token)


@router.post("/auth/logout", status_code=204, responses=WRITE_ERRORS)
def logout(db: Database, token: SessionToken) -> Response:
    auth.logout(db, token)
    return _clear_session_cookie()


@router.delete(
    "/auth/account",
    status_code=204,
    responses={
        **WRITE_ERRORS,
        **UNAUTHORIZED,
        **VALIDATION_ERROR,
        **LIMIT_ERROR,
        403: {
            "model": ErrorResponse,
            "description": "Origin forbidden or incorrect current password",
        },
    },
)
def delete_account(
    db: Database, token: SessionToken, body: DeleteAccountRequest
) -> Response:
    auth.delete_account(db, token, body.password.get_secret_value())
    return _clear_session_cookie()


@router.post(
    "/workspace/reset",
    response_model=ResetResult,
    responses={**WRITE_ERRORS, **UNAUTHORIZED, **VALIDATION_ERROR, **LIMIT_ERROR},
)
def reset(
    db: Database, token: SessionToken, body: ResetRequest | None = None
) -> ResetResult:
    return auth.reset_workspace(db, token)
