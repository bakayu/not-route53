import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal

from fastapi import Depends, FastAPI
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import column, table
from sqlalchemy.exc import SQLAlchemyError
from sqlmodel import Session, select

from app.core_auth import ApiRequestLimits
from app.database import create_database_engine, get_session
from app.errors import ErrorResponse, error_response, register_error_handlers
from app.routers.auth import register_auth_errors
from app.routers.auth import router as auth_router
from app.routers.dns_records import register_record_errors
from app.routers.dns_records import router as record_router
from app.routers.hosted_zones import register_zone_errors
from app.routers.hosted_zones import router as zone_router
from app.routers.zone_transfer import router as transfer_router

logger = logging.getLogger(__name__)


class HealthResponse(BaseModel):
    status: Literal["ok"]


def create_app(database_path: Path | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(application: FastAPI) -> AsyncGenerator[None, None]:
        engine = create_database_engine(database_path)
        application.state.engine = engine
        try:
            yield
        finally:
            engine.dispose()

    application = FastAPI(
        title="Route 53 Demo API",
        lifespan=lifespan,
        openapi_url="/api/openapi.json",
        docs_url="/api/docs",
        redoc_url=None,
    )
    register_error_handlers(application)
    register_auth_errors(application)
    application.add_middleware(ApiRequestLimits)
    application.include_router(auth_router)
    register_zone_errors(application)
    application.include_router(zone_router)
    register_record_errors(application)
    application.include_router(record_router)
    application.include_router(transfer_router)

    @application.get(
        "/health",
        operation_id="get_health",
        response_model=HealthResponse,
        responses={
            500: {"model": ErrorResponse, "description": "Unexpected server error"},
            503: {"model": ErrorResponse, "description": "Database unavailable"},
        },
    )
    def health(
        session: Annotated[Session, Depends(get_session)],
    ) -> HealthResponse | JSONResponse:
        try:
            statement = (
                select(column("name")).select_from(table("sqlite_schema")).limit(1)
            )
            session.exec(statement).first()
        except SQLAlchemyError as exc:
            logger.warning(
                "SQLite readiness check failed",
                extra={"exception_type": type(exc).__name__},
            )
            return error_response(
                503, "DATABASE_UNAVAILABLE", "The database is unavailable."
            )
        return HealthResponse(status="ok")

    return application


app = create_app()
