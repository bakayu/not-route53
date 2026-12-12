from uuid import uuid4

import dns.name
from sqlmodel import Session

from app.models.dns_record import DnsRecordSet
from app.schemas.dns_records import RecordType
from app.services.dns_validation import record_name, record_values

EXAMPLE_RECORDS: tuple[tuple[str, RecordType, str], ...] = (
    ("www", "A", "192.0.2.10"),
    ("www", "AAAA", "2001:db8::10"),
    ("preview", "CNAME", "www"),
    ("@", "MX", "10 mail"),
    ("dev", "NS", "ns1.example.net."),
    ("reverse-demo", "PTR", "www"),
    ("_sip._tcp", "SRV", "10 5 5060 sip"),
    ("@", "CAA", '0 issue "example.net"'),
    ("@", "TXT", '"Example workspace"'),
)


def seed_example_records(db: Session, zone_id: str, zone_name: str, now: int) -> None:
    origin = dns.name.from_text(zone_name)
    db.add_all(
        [
            DnsRecordSet(
                id=uuid4().hex,
                zone_id=zone_id,
                name=record_name(name, origin),
                record_type=kind,
                ttl=300,
                values=record_values(kind, [value], origin),
                is_default=False,
                created_at=now,
                updated_at=now,
            )
            for name, kind, value in EXAMPLE_RECORDS
        ]
    )
