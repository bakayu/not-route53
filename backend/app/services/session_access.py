from hashlib import sha256

from sqlalchemy import text
from sqlmodel import Session

from app.models.workspace import DemoSession, User, Workspace
from app.repositories.workspaces import find_session


class SessionRequired(Exception):
    pass


def find_current_session(
    db: Session, token: str | None, now: int
) -> tuple[User, Workspace, DemoSession] | None:
    if token is None or len(token) != 43 or not token.isascii():
        return None
    return find_session(db, sha256(token.encode()).hexdigest(), now)


def require_session(
    db: Session, token: str | None, now: int
) -> tuple[User, Workspace, DemoSession]:
    current = find_current_session(db, token, now)
    if current is None:
        raise SessionRequired
    return current


def begin_write(db: Session) -> None:
    db.connection().execute(text("BEGIN IMMEDIATE"))
