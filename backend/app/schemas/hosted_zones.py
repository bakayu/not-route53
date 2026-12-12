from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

type ZoneType = Literal["public", "private"]
type VpcId = Annotated[str, StringConstraints(min_length=1, max_length=64)]


class ZoneMutableFields(BaseModel):
    model_config = ConfigDict(extra="forbid")
    description: str = Field(default="", max_length=256)
    vpc_ids: list[VpcId] = Field(default_factory=list, max_length=10)


class ZoneCreate(ZoneMutableFields):
    name: str = Field(min_length=1, max_length=254)
    zone_type: ZoneType


class ZoneUpdate(ZoneMutableFields):
    pass


class ZoneDetail(BaseModel):
    id: str
    name: str
    description: str
    zone_type: ZoneType
    vpc_ids: list[str]
    record_count: int


class ZoneList(BaseModel):
    items: list[ZoneDetail]
    total: int


class Vpc(BaseModel):
    model_config = ConfigDict(frozen=True)
    id: str
    region: str
    name: str


class VpcCatalog(BaseModel):
    items: tuple[Vpc, ...]
