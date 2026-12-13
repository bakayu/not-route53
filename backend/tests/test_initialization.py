import json
from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pytest import MonkeyPatch
from sqlalchemy import inspect, text

from app.database import BUSY_TIMEOUT_MS, create_database_engine
from app.main import create_app

BACKEND = Path(__file__).resolve().parents[1]


def test_health_and_openapi_contract(tmp_path: Path) -> None:
    database_path = tmp_path / "test.sqlite3"
    app = create_app(database_path)

    schema = app.openapi()
    assert schema == json.loads(
        (BACKEND.parent / "contracts" / "openapi.json").read_text(encoding="utf-8")
    )
    assert not database_path.exists()

    with TestClient(app) as client:
        assert not database_path.exists()
        response = client.get("/health")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
        assert database_path.is_file()


def test_unavailable_database_returns_safe_envelope(tmp_path: Path) -> None:
    with TestClient(create_app(tmp_path / "missing-parent" / "test.sqlite3")) as client:
        response = client.get("/health")

    assert response.status_code == 503
    assert response.json() == {
        "error": {
            "code": "DATABASE_UNAVAILABLE",
            "message": "The database is unavailable.",
        }
    }


def test_http_errors_preserve_headers(tmp_path: Path) -> None:
    with TestClient(create_app(tmp_path / "test.sqlite3")) as client:
        missing = client.get("/api/missing")
        bad_method = client.post("/health")

    assert missing.status_code == 404
    assert missing.json() == {"error": {"code": "NOT_FOUND", "message": "Not Found"}}
    assert bad_method.status_code == 405
    assert bad_method.headers["allow"] == "GET"
    assert bad_method.json()["error"]["code"] == "METHOD_NOT_ALLOWED"


def test_validation_and_unexpected_errors(tmp_path: Path) -> None:
    app = create_app(tmp_path / "test.sqlite3")

    @app.get("/test/{number}")
    def fake_endpoint(number: int) -> None:
        raise RuntimeError(f"private failure {number}")

    with TestClient(app, raise_server_exceptions=False) as client:
        invalid = client.get("/test/private-value")
        failed = client.get("/test/1")

    assert invalid.status_code == 422
    assert invalid.json()["error"]["details"] == [
        {
            "field": ["path", "number"],
            "code": "int_parsing",
            "message": "Invalid or missing value.",
        }
    ]
    assert "private-value" not in invalid.text
    assert failed.status_code == 500
    assert failed.json()["error"]["code"] == "INTERNAL_SERVER_ERROR"
    assert "private failure" not in failed.text


def test_sqlite_configuration_and_first_migration(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    monkeypatch.setenv("ROUTE53_DB_PATH", str(tmp_path / "test.sqlite3"))
    command.upgrade(Config(str(BACKEND / "alembic.ini")), "head")
    engine = create_database_engine()
    try:
        with engine.connect() as first, engine.connect() as second:
            for connection in (first, second):
                assert connection.scalar(text("PRAGMA foreign_keys")) == 1
                assert connection.scalar(text("PRAGMA journal_mode")) == "wal"
                assert connection.scalar(text("PRAGMA busy_timeout")) == BUSY_TIMEOUT_MS
            assert set(inspect(first).get_table_names()) == {
                "alembic_version",
                "sessions",
                "hosted_zones",
                "dns_record_sets",
                "zone_vpc_associations",
                "users",
                "workspaces",
            }
    finally:
        engine.dispose()
