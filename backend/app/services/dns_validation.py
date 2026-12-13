import re
from typing import Literal

import dns.name
import dns.rdata
from dns.exception import DNSException

from app.schemas.dns_records import RecordType

LABEL = re.compile(rb"[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?")


class InvalidRecord(Exception):
    def __init__(self, path: list[str | int], message: str) -> None:
        super().__init__(message)
        self.path = path


def record_name(value: str, origin: dns.name.Name) -> str:
    raw = value.strip()
    try:
        if not raw.isascii() or "\\" in raw:
            raise ValueError
        name = dns.name.from_text(raw or "@", origin=origin).canonicalize()
    except (DNSException, ValueError):
        raise InvalidRecord(["name"], "Enter a valid DNS record name.") from None
    if not name.is_subdomain(origin):
        raise InvalidRecord(["name"], "The record name must be inside the hosted zone.")
    for index, label in enumerate(name.labels[:-1]):
        if not (index == 0 and label == b"*") and LABEL.fullmatch(label) is None:
            raise InvalidRecord(
                ["name"],
                "Use DNS labels with an optional wildcard as the entire first label.",
            )
    return name.to_text()


def record_values(
    record_type: RecordType | Literal["SOA"], values: list[str], origin: dns.name.Name
) -> list[str]:
    if record_type == "SOA" and len(values) != 1:
        raise InvalidRecord(["values"], "SOA requires exactly one value.")
    if record_type == "CNAME" and len(values) != 1:
        raise InvalidRecord(["values"], "CNAME requires exactly one target.")
    canonical: list[str] = []
    seen: set[bytes] = set()
    for index, value in enumerate(values):
        try:
            if (
                not value.strip()
                or any(char in value for char in "\r\n\x00")
                or value.lstrip().startswith(r"\#")
            ):
                raise ValueError
            data = dns.rdata.from_text(
                "IN", record_type, value, origin=origin, relativize=False
            )
            wire = data.to_digestable(origin)
            presentation = dns.rdata.from_wire(
                data.rdclass, data.rdtype, wire, 0, len(wire)
            ).to_text()
        except (DNSException, ValueError, OverflowError):
            raise InvalidRecord(
                ["values", index], f"Enter a valid {record_type} value."
            ) from None
        if wire in seen:
            raise InvalidRecord(["values", index], "Remove the duplicate record value.")
        seen.add(wire)
        canonical.append(presentation)
    return canonical
