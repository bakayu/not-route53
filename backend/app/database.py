import os
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from sqlite3 import Connection, OperationalError

from fastapi import Request
from sqlalchemy import URL, event
from sqlalchemy.engine import Engine
from sqlmodel import Session, create_engine

DEFAULT_DATABASE_PATH = Path(__file__).resolve().parents[1] / "route53.sqlite3"
BUSY_TIMEOUT_MS = 5_000


def create_database_engine(path: Path | None = None) -> Engine:
    database_path = path or Path(os.getenv("ROUTE53_DB_PATH", DEFAULT_DATABASE_PATH))
    engine = create_engine(
        URL.create("sqlite", database=str(database_path.expanduser().resolve())),
        hide_parameters=True,
    )

    @event.listens_for(engine, "connect")
    def configure_sqlite(connection: Connection, _record: object) -> None:
        cursor = connection.cursor()
        try:
            cursor.execute(f"PRAGMA busy_timeout = {BUSY_TIMEOUT_MS}")
            cursor.execute("PRAGMA foreign_keys = ON")
            cursor.execute("PRAGMA journal_mode = WAL")
            if cursor.fetchone()[0].lower() != "wal":
                raise OperationalError("SQLite WAL mode could not be enabled")
        finally:
            cursor.close()

    return engine


def get_session(request: Request) -> Iterator[Session]:
    with Session(request.app.state.engine) as session:
        yield session


@contextmanager
def read_transaction(db: Session) -> Iterator[None]:
    # SQLite needs an explicit BEGIN to keep multiple SELECTs in one snapshot.
    with db.begin():
        db.connection().exec_driver_sql("BEGIN")
        yield


@contextmanager
def write_transaction(db: Session) -> Iterator[None]:
    # Reserve the writer before checking ownership and read-dependent constraints.
    with db.begin():
        db.connection().exec_driver_sql("BEGIN IMMEDIATE")
        yield
