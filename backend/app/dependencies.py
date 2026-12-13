from typing import Annotated

from fastapi import Depends
from fastapi.security import APIKeyCookie
from sqlmodel import Session

from app.database import get_session

COOKIE_NAME = "route53_session"
cookie = APIKeyCookie(name=COOKIE_NAME, auto_error=False)
SessionToken = Annotated[str | None, Depends(cookie)]
Database = Annotated[Session, Depends(get_session)]
