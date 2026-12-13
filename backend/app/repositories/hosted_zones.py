from collections import defaultdict

from sqlalchemy import func
from sqlalchemy.sql.elements import ColumnElement
from sqlmodel import Session, col, delete, select

from app.models.dns_record import DnsRecordSet
from app.models.hosted_zone import HostedZone, ZoneVpcAssociation


def list_zones(
    db: Session, workspace_id: str
) -> list[tuple[HostedZone, list[str], int]]:
    record_count = (
        select(func.count())
        .select_from(DnsRecordSet)
        .where(DnsRecordSet.zone_id == col(HostedZone.id))
        .correlate(HostedZone)
        .scalar_subquery()
    )
    zones = db.exec(
        select(HostedZone, record_count)
        .where(HostedZone.workspace_id == workspace_id)
        .order_by(col(HostedZone.name), col(HostedZone.id))
    ).all()
    associations = db.exec(
        select(ZoneVpcAssociation.zone_id, ZoneVpcAssociation.vpc_id)
        .join(HostedZone, col(HostedZone.id) == col(ZoneVpcAssociation.zone_id))
        .where(HostedZone.workspace_id == workspace_id)
        .order_by(col(ZoneVpcAssociation.vpc_id))
    ).all()
    by_zone: dict[str, list[str]] = defaultdict(list)
    for zone_id, vpc_id in associations:
        by_zone[zone_id].append(vpc_id)
    return [(zone, by_zone[zone.id], count) for zone, count in zones]


def find_zone(db: Session, workspace_id: str, zone_id: str) -> HostedZone | None:
    return db.exec(
        select(HostedZone).where(
            HostedZone.workspace_id == workspace_id, HostedZone.id == zone_id
        )
    ).one_or_none()


def zone_count(db: Session, workspace_id: str) -> int:
    return db.exec(
        select(func.count())
        .select_from(HostedZone)
        .where(HostedZone.workspace_id == workspace_id)
    ).one()


def _owned_associations(workspace_id: str, zone_id: str) -> ColumnElement[bool]:
    owned_zone = select(HostedZone.id).where(
        HostedZone.workspace_id == workspace_id, HostedZone.id == zone_id
    )
    return col(ZoneVpcAssociation.zone_id).in_(owned_zone)


def vpc_ids(db: Session, workspace_id: str, zone_id: str) -> list[str]:
    return list(
        db.exec(
            select(ZoneVpcAssociation.vpc_id)
            .where(_owned_associations(workspace_id, zone_id))
            .order_by(col(ZoneVpcAssociation.vpc_id))
        ).all()
    )


def set_vpcs(db: Session, zone: HostedZone, ids: list[str]) -> None:
    db.exec(
        delete(ZoneVpcAssociation).where(
            _owned_associations(zone.workspace_id, zone.id)
        )
    )
    db.add_all([ZoneVpcAssociation(zone_id=zone.id, vpc_id=vpc_id) for vpc_id in ids])


def clear_zones(db: Session, workspace_id: str) -> int:
    return db.exec(
        delete(HostedZone).where(col(HostedZone.workspace_id) == workspace_id)
    ).rowcount
