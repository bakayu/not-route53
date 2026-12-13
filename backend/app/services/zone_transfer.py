import json
from collections import defaultdict
from time import time
from typing import Literal, get_args

import dns.name
import dns.rdataset
import dns.transaction
import dns.zone
from dns.exception import DNSException
from pydantic import ValidationError
from sqlmodel import Session

from app.database import read_transaction
from app.dns_types import RecordType
from app.repositories import dns_records as repo
from app.schemas.dns_records import RecordCreate, RecordDetail
from app.schemas.zone_transfer import ImportPreview, ImportResult
from app.services.dns_records import (
    RECORD_LIMIT,
    RecordConflict,
    RecordLimitReached,
    check_record_types,
    create_records,
)
from app.services.dns_validation import InvalidRecord, record_name, record_values
from app.services.hosted_zones import require_owned_zone
from app.services.session_access import require_session


def parse_bind(text: str, apex: str) -> ImportPreview:
    origin = dns.name.from_text(apex)
    seen: dict[str, set[str]] = defaultdict(set)

    def check(
        txn: dns.transaction.Transaction,
        name: dns.name.Name,
        dataset: dns.rdataset.Rdataset,
    ) -> None:
        if not name.is_subdomain(origin):
            raise InvalidRecord(
                ["text"],
                f"{name.to_text()} is outside {apex}. Check the file's $ORIGIN and absolute owner names.",
            )
        owner = record_name(name.to_text(), origin)
        kind = dataset.rdtype.name
        types = seen[owner]
        # dnspython can replace incompatible RRsets when adding a CNAME.
        check_record_types(apex, owner, kind, types - {kind})
        if kind not in get_args(RecordType.__value__) and (owner, kind) != (
            apex,
            "SOA",
        ):
            raise InvalidRecord(["text"], f"Unsupported record type: {kind}.")
        if kind in {"CNAME", "SOA"}:
            previous = txn.get(name, dataset.rdtype)
            if previous is not None and set(previous) != set(dataset):
                raise InvalidRecord(
                    ["text"], f"{owner} {kind} requires exactly one value."
                )
        types.add(kind)
        if len(dataset) > 50:
            raise InvalidRecord(["text"], "A record set can contain at most 50 values.")

    class ImportZone(dns.zone.Zone):
        def origin_information(self) -> tuple[dns.name.Name, bool, dns.name.Name]:
            # Keep the parser's containment boundary at root but validate SOA at the apex.
            return dns.name.root, False, origin

    try:
        # A root container keeps dnspython from silently dropping foreign owners.
        parsed = dns.zone.from_text(
            f"$ORIGIN {apex}\n{text}",
            origin=dns.name.root,
            relativize=False,
            zone_factory=ImportZone,
            allow_include=False,
            allow_directives={"$ORIGIN", "$TTL"},
            check_origin=False,
            transaction_setup=lambda txn: txn.check_put_rdataset(check),
        )
    except (DNSException, ValueError, OverflowError) as error:
        raise InvalidRecord(["text"], f"Invalid BIND zone file: {error}") from None

    records = []
    skipped = []
    for name, dataset in parsed.iterate_rdatasets():
        owner, kind = name.to_text().lower(), dataset.rdtype.name
        if owner == apex and kind in {"NS", "SOA"}:
            skipped.append(kind)
            continue
        try:
            draft = RecordCreate.model_validate(
                dict(
                    name=owner,
                    record_type=kind,
                    ttl=dataset.ttl,
                    values=sorted(value.to_text() for value in dataset),
                )
            )
        except ValidationError:
            raise InvalidRecord(
                ["text"], f"Record {owner} {kind} exceeds supported limits."
            ) from None
        draft.values = record_values(draft.record_type, draft.values, origin)
        records.append(draft)
        if len(records) > RECORD_LIMIT:
            raise RecordLimitReached
    if not records and not skipped:
        raise InvalidRecord(["text"], "The zone file contains no record sets.")
    return ImportPreview(records=records, skipped_defaults=sorted(skipped))


def zone_snapshot(
    db: Session, token: str | None, zone_id: str
) -> tuple[str, list[RecordDetail]]:
    with read_transaction(db):
        _, workspace, _ = require_session(db, token, int(time()))
        zone = require_owned_zone(db, workspace.id, zone_id)
        return zone.name, [
            RecordDetail.model_validate(record)
            for record in repo.list_records(db, workspace.id, zone_id)
        ]


def preview_import(
    db: Session, token: str | None, zone_id: str, text: str
) -> ImportPreview:
    apex, existing = zone_snapshot(db, token, zone_id)
    preview = parse_bind(text, apex)
    if len(existing) + len(preview.records) > RECORD_LIMIT:
        raise RecordLimitReached
    by_name: dict[str, set[str]] = defaultdict(set)
    for record in existing:
        by_name[record.name].add(record.record_type)
    for draft in preview.records:
        try:
            check_record_types(apex, draft.name, draft.record_type, by_name[draft.name])
        except RecordConflict as error:
            raise RecordConflict(
                f"{draft.name} {draft.record_type}: {error}"
            ) from error
    return preview


def import_records(
    db: Session, token: str | None, zone_id: str, text: str
) -> ImportResult:
    preview = preview_import(db, token, zone_id, text)
    created = (
        create_records(db, token, zone_id, preview.records, bulk=True)
        if preview.records
        else []
    )
    return ImportResult(records=created, skipped_defaults=preview.skipped_defaults)


def export_zone(
    db: Session, token: str | None, zone_id: str, format: Literal["json", "bind"]
) -> tuple[str, str]:
    apex, records = zone_snapshot(db, token, zone_id)
    basename = apex.rstrip(".")
    if format == "json":
        return f"{basename}.json", json.dumps(
            {
                "origin": apex,
                "records": [
                    record.model_dump(include={"name", "record_type", "ttl", "values"})
                    for record in records
                ],
            },
            indent=2,
        ) + "\n"
    lines = [f"$ORIGIN {apex}"]
    for record in records:
        lines.extend(
            f"{record.name} {record.ttl} IN {record.record_type} {value}"
            for value in record.values
        )
    return f"{basename}.zone", "\n".join(lines) + "\n"
