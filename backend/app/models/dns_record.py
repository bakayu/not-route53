from typing import ClassVar, Literal

from sqlalchemy import (
    JSON,
    CheckConstraint,
    Column,
    ForeignKey,
    String,
    UniqueConstraint,
)
from sqlmodel import Field, SQLModel

from app.dns_types import RecordType


class DnsRecordSet(SQLModel, table=True):
    __tablename__: ClassVar[str] = "dns_record_sets"  # pyright: ignore[reportIncompatibleVariableOverride]
    __table_args__: ClassVar[
        tuple[UniqueConstraint, CheckConstraint, CheckConstraint, CheckConstraint]
    ] = (
        UniqueConstraint(
            "zone_id", "name", "record_type", name="uq_dns_record_sets_rrset"
        ),
        CheckConstraint("ttl BETWEEN 0 AND 2147483647", name="ck_dns_record_sets_ttl"),
        CheckConstraint(
            "record_type IN ('A', 'AAAA', 'CAA', 'CNAME', 'MX', 'NS', 'PTR', 'SOA', 'SRV', 'TXT', 'SPF', 'NAPTR', 'HTTPS', 'SVCB')",
            name="ck_dns_record_sets_type",
        ),
        CheckConstraint(
            "(is_default = 1 AND record_type IN ('NS', 'SOA')) OR "
            "(is_default = 0 AND record_type <> 'SOA')",
            name="ck_dns_record_sets_default",
        ),
    )

    id: str = Field(primary_key=True)
    zone_id: str = Field(
        sa_column=Column(
            String, ForeignKey("hosted_zones.id", ondelete="CASCADE"), nullable=False
        )
    )
    name: str = Field(max_length=254)
    record_type: RecordType | Literal["SOA"] = Field(sa_type=String)
    ttl: int
    values: list[str] = Field(sa_column=Column(JSON, nullable=False))
    is_default: bool
    created_at: int
    updated_at: int
