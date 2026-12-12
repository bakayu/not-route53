from typing import ClassVar

from sqlalchemy import Column, ForeignKey, Index, String
from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    __tablename__: ClassVar[str] = "users"  # pyright: ignore[reportIncompatibleVariableOverride]

    id: str = Field(primary_key=True)
    username: str = Field(max_length=32, unique=True)
    password_hash: str
    created_at: int


class Workspace(SQLModel, table=True):
    __tablename__: ClassVar[str] = "workspaces"  # pyright: ignore[reportIncompatibleVariableOverride]

    id: str = Field(primary_key=True)
    display_name: str = Field(max_length=64)
    created_at: int = Field(index=True)
    last_reset_at: int | None = None
    user_id: str = Field(
        sa_column=Column(
            String,
            ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
            unique=True,
        ),
    )


class DemoSession(SQLModel, table=True):
    __tablename__: ClassVar[str] = "sessions"  # pyright: ignore[reportIncompatibleVariableOverride]
    __table_args__: ClassVar[tuple[Index]] = (
        Index("ix_sessions_expires_at", "expires_at"),
    )

    token_hash: str = Field(primary_key=True, max_length=64)
    workspace_id: str = Field(
        sa_column=Column(
            String,
            ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        )
    )
    created_at: int
    expires_at: int
