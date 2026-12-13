from time import time
from uuid import uuid4

import dns.name
from sqlmodel import Session

from app.models.dns_record import DnsRecordSet
from app.repositories import dns_records as repo
from app.schemas.dns_records import RecordCreate, RecordDetail, RecordList, RecordUpdate
from app.services.dns_validation import InvalidRecord, record_name, record_values
from app.services.hosted_zones import require_owned_zone
from app.services.session_access import begin_write, require_session

RECORD_LIMIT = 500


class RecordNotFound(Exception):
    pass


class RecordConflict(Exception):
    pass


class RecordLimitReached(Exception):
    pass


def _check_owner(
    db: Session,
    workspace_id: str,
    zone_id: str,
    apex: str,
    name: str,
    kind: str,
    current: DnsRecordSet | None = None,
) -> None:
    if kind == "CNAME" and name == apex:
        raise InvalidRecord(["name"], "CNAME records cannot use the hosted zone apex.")
    types = repo.types_at_owner(db, workspace_id, zone_id, name)
    if current and current.name == name:
        types.discard(current.record_type)
    if kind in types:
        raise RecordConflict("A record set with this name and type already exists.")
    if "CNAME" in types or (types and kind == "CNAME"):
        raise RecordConflict("CNAME cannot share a record name with another type.")


def _get_record(
    db: Session, workspace_id: str, zone_id: str, record_id: str
) -> DnsRecordSet:
    record = repo.find_record(db, workspace_id, zone_id, record_id)
    if record is None:
        raise RecordNotFound
    return record


def list_records(db: Session, token: str | None, zone_id: str) -> RecordList:
    with db.begin():
        db.connection().exec_driver_sql("BEGIN")
        _, workspace, _ = require_session(db, token, int(time()))
        require_owned_zone(db, workspace.id, zone_id)
        items = [
            RecordDetail.model_validate(record)
            for record in repo.list_records(db, workspace.id, zone_id)
        ]
        return RecordList(items=items, total=len(items))


def get_record(
    db: Session, token: str | None, zone_id: str, record_id: str
) -> RecordDetail:
    _, workspace, _ = require_session(db, token, int(time()))
    return RecordDetail.model_validate(
        _get_record(db, workspace.id, zone_id, record_id)
    )


def create_records(
    db: Session,
    token: str | None,
    zone_id: str,
    items: list[RecordCreate],
    *,
    bulk: bool = False,
) -> list[RecordDetail]:
    with db.begin():
        begin_write(db)
        now = int(time())
        _, workspace, _ = require_session(db, token, now)
        zone = require_owned_zone(db, workspace.id, zone_id)
        if repo.count_records(db, workspace.id, zone_id) + len(items) > RECORD_LIMIT:
            raise RecordLimitReached
        origin = dns.name.from_text(zone.name)
        created = []
        for index, data in enumerate(items):
            try:
                name = record_name(data.name, origin)
                values = record_values(data.record_type, data.values, origin)
                _check_owner(
                    db, workspace.id, zone_id, zone.name, name, data.record_type
                )
            except InvalidRecord as error:
                if not bulk:
                    raise
                raise InvalidRecord(
                    [index, *error.path], f"Record {index + 1}: {error}"
                ) from error
            except RecordConflict as error:
                if not bulk:
                    raise
                raise RecordConflict(f"Record {index + 1}: {error}") from error
            record = DnsRecordSet(
                id=uuid4().hex,
                zone_id=zone_id,
                name=name,
                record_type=data.record_type,
                ttl=data.ttl,
                values=values,
                is_default=False,
                created_at=now,
                updated_at=now,
            )
            db.add(record)
            # Later members must see earlier names and types before commit.
            db.flush()
            created.append(RecordDetail.model_validate(record))
        return created


def update_record(
    db: Session, token: str | None, zone_id: str, record_id: str, data: RecordUpdate
) -> RecordDetail:
    with db.begin():
        begin_write(db)
        now = int(time())
        _, workspace, _ = require_session(db, token, now)
        zone = require_owned_zone(db, workspace.id, zone_id)
        record = _get_record(db, workspace.id, zone_id, record_id)
        fields = data.model_fields_set
        origin = dns.name.from_text(zone.name)
        if record.is_default and fields.intersection({"name", "record_type"}):
            raise RecordConflict("Default record names and types cannot be changed.")
        kind = (
            data.record_type
            if "record_type" in fields
            else RecordDetail.model_validate(record).record_type
        )
        name = record_name(data.name, origin) if "name" in fields else record.name
        if name != record.name or kind != record.record_type:
            _check_owner(db, workspace.id, zone_id, zone.name, name, kind, record)
        if "values" in fields or kind != record.record_type:
            record.values = record_values(
                kind, data.values if "values" in fields else record.values, origin
            )
        record.name = name
        record.record_type = kind
        if "ttl" in data.model_fields_set:
            record.ttl = data.ttl
        if data.model_fields_set:
            record.updated_at = now
        return RecordDetail.model_validate(record)


def delete_records(
    db: Session, token: str | None, zone_id: str, record_ids: list[str]
) -> int:
    if len(set(record_ids)) != len(record_ids):
        raise InvalidRecord([], "Record IDs must be distinct.")
    with db.begin():
        begin_write(db)
        _, workspace, _ = require_session(db, token, int(time()))
        records = repo.selected_records(db, workspace.id, zone_id, record_ids)
        if len(records) != len(record_ids):
            raise RecordNotFound
        if any(record.is_default for record in records):
            raise RecordConflict("Default NS and SOA records cannot be deleted.")
        for record in records:
            db.delete(record)
        return len(records)
