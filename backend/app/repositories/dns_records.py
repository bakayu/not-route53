from typing import Literal
from uuid import uuid4

from sqlalchemy import func
from sqlmodel import Session, col, select
from sqlmodel.sql.expression import SelectOfScalar

from app.models.dns_record import DnsRecordSet
from app.models.hosted_zone import HostedZone


def add_defaults(db: Session, zone: HostedZone, now: int) -> None:
    defaults: tuple[tuple[Literal["NS", "SOA"], int, list[str]], ...] = (
        ("NS", 172800, ["ns1.example.net.", "ns2.example.net."]),
        (
            "SOA",
            900,
            ["ns1.example.net. hostmaster.example.net. 1 7200 900 1209600 86400"],
        ),
    )
    db.add_all(
        [
            DnsRecordSet(
                id=uuid4().hex,
                zone_id=zone.id,
                name=zone.name,
                record_type=record_type,
                ttl=ttl,
                values=values,
                is_default=True,
                created_at=now,
                updated_at=now,
            )
            for record_type, ttl, values in defaults
        ]
    )


def count_records(db: Session, workspace_id: str, zone_id: str) -> int:
    return db.exec(
        select(func.count())
        .select_from(DnsRecordSet)
        .join(HostedZone, col(HostedZone.id) == col(DnsRecordSet.zone_id))
        .where(HostedZone.workspace_id == workspace_id, HostedZone.id == zone_id)
    ).one()


def has_user_records(db: Session, workspace_id: str, zone_id: str) -> bool:
    return (
        db.exec(
            select(DnsRecordSet.id)
            .join(HostedZone, col(HostedZone.id) == col(DnsRecordSet.zone_id))
            .where(
                HostedZone.workspace_id == workspace_id,
                HostedZone.id == zone_id,
                col(DnsRecordSet.is_default).is_(False),
            )
            .limit(1)
        ).first()
        is not None
    )


def _owned_records(workspace_id: str, zone_id: str) -> SelectOfScalar[DnsRecordSet]:
    return (
        select(DnsRecordSet)
        .join(HostedZone, col(HostedZone.id) == col(DnsRecordSet.zone_id))
        .where(HostedZone.workspace_id == workspace_id, HostedZone.id == zone_id)
    )


def list_records(db: Session, workspace_id: str, zone_id: str) -> list[DnsRecordSet]:
    return list(
        db.exec(
            _owned_records(workspace_id, zone_id).order_by(
                col(DnsRecordSet.name), col(DnsRecordSet.record_type)
            )
        ).all()
    )


def find_record(
    db: Session, workspace_id: str, zone_id: str, record_id: str
) -> DnsRecordSet | None:
    return db.exec(
        _owned_records(workspace_id, zone_id).where(DnsRecordSet.id == record_id)
    ).one_or_none()


def types_at_owner(db: Session, workspace_id: str, zone_id: str, name: str) -> set[str]:
    return {
        record.record_type
        for record in db.exec(
            _owned_records(workspace_id, zone_id).where(DnsRecordSet.name == name)
        )
    }


def selected_records(
    db: Session, workspace_id: str, zone_id: str, ids: list[str]
) -> list[DnsRecordSet]:
    return list(
        db.exec(
            _owned_records(workspace_id, zone_id).where(col(DnsRecordSet.id).in_(ids))
        ).all()
    )
