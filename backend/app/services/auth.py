from hashlib import sha256
from secrets import token_urlsafe
from threading import BoundedSemaphore
from time import time
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from app.models.workspace import DemoSession, User, Workspace
from app.repositories.workspaces import (
    account_count,
    find_account,
    prune_sessions,
    session_count,
)
from app.schemas.auth import Identity, ResetResult
from app.services.hosted_zones import reset_zones, seed_zones
from app.services.session_access import (
    begin_write,
    find_current_session,
    require_session,
)

SESSION_TTL = 7 * 24 * 60 * 60
ACCOUNT_LIMIT = 1000
SESSION_LIMIT = 16
RESET_COOLDOWN = 5
PASSWORD_HASHER = PasswordHasher()
# Use the same Argon2id parameters for usernames that do not exist.
DUMMY_HASH = "$argon2id$v=19$m=65536,t=3,p=4$MIIRqgvgQbgj220jfp0MPA$YfwJSVjtjSU0zzV/P3S9nnQ/USre2wvJMjfCIjrTQbg"
_password_slots = BoundedSemaphore(2)


class InvalidCredentials(Exception):
    pass


class IncorrectCurrentPassword(Exception):
    pass


class UsernameTaken(Exception):
    pass


class DemoLimitReached(Exception):
    pass


def _hash_password(password: str) -> str:
    if not _password_slots.acquire(blocking=False):
        raise DemoLimitReached
    try:
        return PASSWORD_HASHER.hash(password)
    finally:
        _password_slots.release()


def _password_matches(password_hash: str, password: str) -> bool:
    if not _password_slots.acquire(blocking=False):
        raise DemoLimitReached
    try:
        return PASSWORD_HASHER.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    finally:
        _password_slots.release()


def _identity(workspace: Workspace, session: DemoSession) -> Identity:
    return Identity(
        workspace_id=workspace.id,
        display_name=workspace.display_name,
        expires_at=session.expires_at,
    )


def _issue_session(
    db: Session, workspace: Workspace, browser_token: str | None, now: int
) -> tuple[Identity, str]:
    prune_sessions(db, now)
    replaced = find_current_session(db, browser_token, now)
    if replaced is not None:
        db.delete(replaced[2])
        db.flush()
    if session_count(db, workspace.id) >= SESSION_LIMIT:
        raise DemoLimitReached

    token = token_urlsafe(32)
    session = DemoSession(
        token_hash=sha256(token.encode()).hexdigest(),
        workspace_id=workspace.id,
        created_at=now,
        expires_at=now + SESSION_TTL,
    )
    db.add(session)
    return _identity(workspace, session), token


def register(
    db: Session, browser_token: str | None, username: str, password: str
) -> tuple[Identity, str]:
    password_hash = _hash_password(password)
    with db.begin():
        begin_write(db)
        if account_count(db) >= ACCOUNT_LIMIT:
            raise DemoLimitReached
        now = int(time())
        user = User(
            id=str(uuid4()),
            username=username,
            password_hash=password_hash,
            created_at=now,
        )
        db.add(user)
        try:
            db.flush()
        except IntegrityError as exc:
            if (
                getattr(exc.orig, "sqlite_errorname", None)
                == "SQLITE_CONSTRAINT_UNIQUE"
            ):
                raise UsernameTaken from None
            raise

        workspace = Workspace(
            id=str(uuid4()), display_name=username, user_id=user.id, created_at=now
        )
        db.add(workspace)
        db.flush()
        seed_zones(db, workspace.id, now)
        return _issue_session(db, workspace, browser_token, now)


def login(
    db: Session, browser_token: str | None, username: str, password: str
) -> tuple[Identity, str]:
    account = find_account(db, username)
    user_id = account[0].id if account is not None else None
    password_hash = account[0].password_hash if account is not None else DUMMY_HASH
    db.rollback()
    if not _password_matches(password_hash, password) or user_id is None:
        raise InvalidCredentials

    with db.begin():
        begin_write(db)
        account = find_account(db, username)
        if (
            account is None
            or account[0].id != user_id
            or account[0].password_hash != password_hash
        ):
            raise InvalidCredentials
        return _issue_session(db, account[1], browser_token, int(time()))


def current_identity(db: Session, token: str | None) -> Identity:
    _, workspace, session = require_session(db, token, int(time()))
    return _identity(workspace, session)


def logout(db: Session, token: str | None) -> None:
    with db.begin():
        begin_write(db)
        existing = find_current_session(db, token, int(time()))
        if existing is not None:
            db.delete(existing[2])


def reset_workspace(db: Session, token: str | None) -> ResetResult:
    with db.begin():
        begin_write(db)
        now = int(time())
        _, workspace, _ = require_session(db, token, now)
        if (
            workspace.last_reset_at is not None
            and now - workspace.last_reset_at < RESET_COOLDOWN
        ):
            raise DemoLimitReached
        workspace.last_reset_at = now
        return ResetResult(resources_reset=reset_zones(db, workspace.id, now))


def delete_account(db: Session, token: str | None, password: str) -> None:
    with db.begin():
        begin_write(db)
        user, _, _ = require_session(db, token, int(time()))
        if not _password_matches(user.password_hash, password):
            raise IncorrectCurrentPassword
        db.delete(user)
