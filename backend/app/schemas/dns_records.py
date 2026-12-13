from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

type RecordType = Literal[
    "A",
    "AAAA",
    "CAA",
    "CNAME",
    "MX",
    "NS",
    "PTR",
    "SRV",
    "TXT",
    "SPF",
    "NAPTR",
    "HTTPS",
    "SVCB",
]
type Ttl = Annotated[int, Field(strict=True, ge=0, le=2147483647)]
type RecordValues = Annotated[
    list[Annotated[str, StringConstraints(min_length=1, max_length=1024)]],
    Field(min_length=1, max_length=50),
]


class RecordCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default="", max_length=254)
    record_type: RecordType
    ttl: Ttl = 300
    values: RecordValues


class RecordUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default_factory=str, max_length=254)
    record_type: RecordType = Field(default_factory=lambda: "A")
    ttl: Ttl = 300
    values: RecordValues = Field(default_factory=list)


class RecordDetail(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    zone_id: str
    name: str
    record_type: RecordType | Literal["SOA"]
    ttl: int
    values: list[str]
    is_default: bool
    routing_policy: Literal["simple"] = "simple"
    alias: Literal[False] = False


class RecordList(BaseModel):
    items: list[RecordDetail]
    total: int


type RecordBatch = Annotated[list[RecordCreate], Field(min_length=1, max_length=500)]
type RecordIds = Annotated[
    list[Annotated[str, StringConstraints(min_length=1, max_length=64)]],
    Field(min_length=1, max_length=500),
]


class DeletedRecords(BaseModel):
    deleted_count: int
