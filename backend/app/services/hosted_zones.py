import re
from time import time
from uuid import uuid4

from sqlmodel import Session

from app.models.hosted_zone import HostedZone
from app.repositories import dns_records as records
from app.repositories import hosted_zones as repo
from app.schemas.hosted_zones import Vpc, ZoneCreate, ZoneDetail, ZoneList, ZoneUpdate
from app.services.dns_seeds import seed_example_records
from app.services.session_access import begin_write, require_session

ZONE_LIMIT = 30
DNS_LABEL = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", re.ASCII)
VPCS = (
    Vpc(id="vpc-demo-east", region="us-east-1", name="East network"),
    Vpc(id="vpc-demo-east-app", region="us-east-1", name="East applications"),
    Vpc(id="vpc-demo-europe", region="eu-west-1", name="Europe network"),
    Vpc(id="vpc-demo-mumbai", region="ap-south-1", name="Mumbai network"),
)
VPC_IDS = frozenset(vpc.id for vpc in VPCS)
SEED_ZONES = (
    ZoneCreate(name="example.com", zone_type="public", description="Primary site"),
    ZoneCreate(name="example.org", zone_type="public"),
    ZoneCreate(name="preview.example.net", zone_type="public"),
    ZoneCreate(
        name="internal.example.com", zone_type="private", vpc_ids=["vpc-demo-east"]
    ),
)


class ZoneNotFound(Exception):
    pass


class ZoneNotEmpty(Exception):
    pass


class ZoneLimitReached(Exception):
    pass


class InvalidZone(Exception):
    def __init__(self, field: str, message: str) -> None:
        super().__init__(message)
        self.field = field


def _canonical_name(name: str) -> str:
    domain = name.strip().removesuffix(".")
    if not domain.isascii() or len(domain) > 253:
        raise InvalidZone("name", "Enter a valid DNS name using ASCII labels.")
    domain = domain.lower()
    if not all(DNS_LABEL.fullmatch(label) for label in domain.split(".")):
        raise InvalidZone(
            "name", "Use letters, digits and hyphens in labels of up to 63 characters."
        )
    return domain + "."


def _validate_vpcs(zone_type: str, ids: list[str]) -> None:
    if zone_type == "public" and ids:
        raise InvalidZone(
            "vpc_ids", "Public hosted zones cannot have VPC associations."
        )
    if zone_type == "private" and not ids:
        raise InvalidZone(
            "vpc_ids", "Associate at least one VPC with a private hosted zone."
        )
    if len(set(ids)) != len(ids) or not VPC_IDS.issuperset(ids):
        raise InvalidZone("vpc_ids", "Choose distinct VPCs from the available list.")


def _summary(zone: HostedZone, ids: list[str], count: int) -> ZoneDetail:
    return ZoneDetail(
        id=zone.id,
        name=zone.name,
        description=zone.description,
        zone_type="private" if zone.zone_type == "private" else "public",
        vpc_ids=ids,
        tier=zone.tier,
        tags=zone.tags,
        record_count=count,
    )


def _create(db: Session, workspace_id: str, data: ZoneCreate, now: int) -> ZoneDetail:
    name = _canonical_name(data.name)
    _validate_vpcs(data.zone_type, data.vpc_ids)
    zone = HostedZone(
        id=str(uuid4()),
        workspace_id=workspace_id,
        name=name,
        description=data.description,
        zone_type=data.zone_type,
        tier=data.tier,
        tags=data.tags,
        created_at=now,
        updated_at=now,
    )
    db.add(zone)
    db.flush()
    ids = sorted(data.vpc_ids)
    repo.set_vpcs(db, zone, ids)
    records.add_defaults(db, zone, now)
    return _summary(zone, ids, records.count_records(db, workspace_id, zone.id))


def seed_zones(db: Session, workspace_id: str, now: int) -> None:
    for seed in SEED_ZONES:
        zone = _create(db, workspace_id, seed, now)
        if seed.name == "example.com":
            seed_example_records(db, zone.id, zone.name, now)


def reset_zones(db: Session, workspace_id: str, now: int) -> int:
    removed = repo.clear_zones(db, workspace_id)
    seed_zones(db, workspace_id, now)
    return removed


def list_zones(db: Session, token: str | None) -> ZoneList:
    with db.begin():
        db.connection().exec_driver_sql("BEGIN")
        _, workspace, _ = require_session(db, token, int(time()))
        items = [
            _summary(zone, ids, count)
            for zone, ids, count in repo.list_zones(db, workspace.id)
        ]
        return ZoneList(items=items, total=len(items))


def list_vpcs(db: Session, token: str | None) -> tuple[Vpc, ...]:
    require_session(db, token, int(time()))
    return VPCS


def require_owned_zone(db: Session, workspace_id: str, zone_id: str) -> HostedZone:
    zone = repo.find_zone(db, workspace_id, zone_id)
    if zone is None:
        raise ZoneNotFound
    return zone


def get_zone(db: Session, token: str | None, zone_id: str) -> ZoneDetail:
    with db.begin():
        db.connection().exec_driver_sql("BEGIN")
        _, workspace, _ = require_session(db, token, int(time()))
        zone = require_owned_zone(db, workspace.id, zone_id)
        return _summary(
            zone,
            repo.vpc_ids(db, workspace.id, zone_id),
            records.count_records(db, workspace.id, zone_id),
        )


def create_zone(db: Session, token: str | None, data: ZoneCreate) -> ZoneDetail:
    with db.begin():
        begin_write(db)
        now = int(time())
        _, workspace, _ = require_session(db, token, now)
        if repo.zone_count(db, workspace.id) >= ZONE_LIMIT:
            raise ZoneLimitReached
        return _create(db, workspace.id, data, now)


def update_zone(
    db: Session, token: str | None, zone_id: str, data: ZoneUpdate
) -> ZoneDetail:
    with db.begin():
        begin_write(db)
        now = int(time())
        _, workspace, _ = require_session(db, token, now)
        zone = require_owned_zone(db, workspace.id, zone_id)
        fields = data.model_fields_set
        ids = repo.vpc_ids(db, workspace.id, zone_id)
        if "vpc_ids" in fields:
            _validate_vpcs(zone.zone_type, data.vpc_ids)
            ids = sorted(data.vpc_ids)
            repo.set_vpcs(db, zone, ids)
        if "description" in fields:
            zone.description = data.description
        if "tier" in fields:
            zone.tier = data.tier
        if "tags" in fields:
            zone.tags = data.tags
        if fields:
            zone.updated_at = now
        return _summary(zone, ids, records.count_records(db, workspace.id, zone_id))


def delete_zone(db: Session, token: str | None, zone_id: str) -> None:
    with db.begin():
        begin_write(db)
        _, workspace, _ = require_session(db, token, int(time()))
        zone = require_owned_zone(db, workspace.id, zone_id)
        if records.has_user_records(db, workspace.id, zone_id):
            raise ZoneNotEmpty
        db.delete(zone)
