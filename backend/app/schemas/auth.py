from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    SecretStr,
    StringConstraints,
    field_validator,
)

type Password = Annotated[SecretStr, StringConstraints(min_length=8, max_length=128)]
type Username = Annotated[
    str, StringConstraints(min_length=3, max_length=32, pattern=r"^[a-z0-9_.-]+$")
]


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")

    username: Username
    password: Password

    @field_validator("username", mode="before")
    @classmethod
    def normalize_username(cls, value: object) -> object:
        if isinstance(value, str):
            trimmed = value.strip()
            if not trimmed.isascii():
                raise ValueError("Username must use ASCII characters")
            return trimmed.lower()
        return value


class DeleteAccountRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    password: Password
    confirmation: Literal["DELETE"]


class Identity(BaseModel):
    workspace_id: str
    display_name: str
    expires_at: int


class ResetRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ResetResult(BaseModel):
    resources_reset: int
