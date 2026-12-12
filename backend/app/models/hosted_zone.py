from typing import ClassVar

from sqlalchemy import CheckConstraint, Column, ForeignKey, String
from sqlmodel import Field, SQLModel


class HostedZone(SQLModel, table=True):
    __tablename__: ClassVar[str] = "hosted_zones"  # pyright: ignore[reportIncompatibleVariableOverride]
    __table_args__: ClassVar[tuple[CheckConstraint]] = (
        CheckConstraint(
            "zone_type in ('public', 'private')", name="ck_hosted_zones_type"
        ),
    )

    id: str = Field(primary_key=True)
    workspace_id: str = Field(
        sa_column=Column(
            String,
            ForeignKey("workspaces.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        )
    )
    name: str = Field(max_length=254)
    description: str = Field(max_length=256)
    zone_type: str
    created_at: int
    updated_at: int


class ZoneVpcAssociation(SQLModel, table=True):
    __tablename__: ClassVar[str] = "zone_vpc_associations"  # pyright: ignore[reportIncompatibleVariableOverride]

    zone_id: str = Field(
        sa_column=Column(
            String, ForeignKey("hosted_zones.id", ondelete="CASCADE"), primary_key=True
        )
    )
    vpc_id: str = Field(primary_key=True)
