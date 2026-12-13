from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.dns_records import RecordCreate, RecordDetail

IMPORT_TEXT_LIMIT = 32_768


class BindImport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    format: Literal["bind"] = "bind"
    text: str = Field(min_length=1, max_length=IMPORT_TEXT_LIMIT)


class ImportPreview(BaseModel):
    records: list[RecordCreate]
    skipped_defaults: list[str]


class ImportResult(BaseModel):
    records: list[RecordDetail]
    skipped_defaults: list[str]
