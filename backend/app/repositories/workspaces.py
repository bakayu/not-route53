from sqlalchemy import func
from sqlmodel import Session, col, delete, select

from app.models.workspace import DemoSession, User, Workspace


def find_session(
    db: Session, token_hash: str, now: int
) -> tuple[User, Workspace, DemoSession] | None:
    return db.exec(
        select(User, Workspace, DemoSession)
        .join(Workspace, col(User.id) == col(Workspace.user_id))
        .join(DemoSession, col(Workspace.id) == col(DemoSession.workspace_id))
        .where(DemoSession.token_hash == token_hash, DemoSession.expires_at > now)
    ).first()


def find_account(db: Session, username: str) -> tuple[User, Workspace] | None:
    return db.exec(
        select(User, Workspace)
        .join(Workspace, col(User.id) == col(Workspace.user_id))
        .where(User.username == username)
    ).first()


def account_count(db: Session) -> int:
    return db.exec(select(func.count()).select_from(User)).one()


def prune_sessions(db: Session, now: int) -> None:
    db.exec(delete(DemoSession).where(col(DemoSession.expires_at) <= now))


def session_count(db: Session, workspace_id: str) -> int:
    return db.exec(
        select(func.count())
        .select_from(DemoSession)
        .where(DemoSession.workspace_id == workspace_id)
    ).one()
