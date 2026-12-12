from pathlib import Path

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pytest import MonkeyPatch

from app.main import create_app
from app.services import dns_records

ORIGIN = {"Origin": "http://localhost:3000"}
ZONES = "/api/hosted-zones"


def database(tmp_path: Path, monkeypatch: MonkeyPatch) -> Path:
    path = tmp_path / "records.sqlite3"
    monkeypatch.setenv("ROUTE53_DB_PATH", str(path))
    monkeypatch.setenv("ROUTE53_ENV", "development")
    monkeypatch.setenv("ROUTE53_ALLOWED_ORIGINS", ORIGIN["Origin"])
    command.upgrade(
        Config(str(Path(__file__).resolve().parents[1] / "alembic.ini")), "head"
    )
    return path


def new_zone(client: TestClient, username: str, name: str = "test.example.net") -> str:
    assert (
        client.post(
            "/api/auth/register",
            headers=ORIGIN,
            json={
                "username": username,
                "password": "synthetic-test-password",
            },
        ).status_code
        == 201
    )
    zone = client.post(
        ZONES, headers=ORIGIN, json={"name": name, "zone_type": "public"}
    )
    assert zone.status_code == 201
    return f"{ZONES}/{zone.json()['id']}"


def test_record_crud_and_validation_for_each_type(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = database(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as client:
        zone = new_zone(client, "owner")
        url = f"{zone}/records"
        examples = (
            ("A", "WWW", ["192.0.2.1", "192.0.2.2"], ["256.0.0.1"]),
            ("AAAA", "www", ["2001:0db8::1"], ["192.0.2.1"]),
            ("CAA", "@", ['0 issue "example.net"'], ['256 issue "example.net"']),
            ("CNAME", "alias", ["WWW"], ["a", "b"]),
            ("MX", "@", ["10 mail"], ["-1 mail"]),
            ("NS", "delegated", ["ns.example.net."], ["ns extra"]),
            ("PTR", "ptr", ["www"], ["invalid..example.net."]),
            ("SRV", "_sip._tcp", ["10 5 5060 sip"], ["10 5 65536 sip"]),
            ("SPF", "@", ['"v=spf1 -all"'], ['"unclosed']),
            ("NAPTR", "@", ['10 20 "S" "SIP+D2U" "" _sip._udp'], ["invalid"]),
            ("HTTPS", "@", ['1 . alpn="h2"'], ["1 . port=70000"]),
            ("SVCB", "service", ["1 host port=443"], ["1 host port=invalid"]),
            ("TXT", "@", ['"Mixed CASE" "chunk"'], ['"unclosed']),
        )
        for kind, name, values, invalid in examples:
            body = {"record_type": kind, "name": name, "values": values, "ttl": 0}
            assert (
                client.post(
                    url, headers=ORIGIN, json={**body, "values": invalid}
                ).status_code
                == 422
            )
            response = client.post(url, headers=ORIGIN, json=body)
            assert response.status_code == 201, response.text
            record = response.json()
            endpoint = f"{url}/{record['id']}"
            assert client.get(endpoint).json() == record
            assert record["record_type"] == kind and record["ttl"] == 0
            if kind == "CNAME":
                assert record["values"] == ["www.test.example.net."]
            if kind == "TXT":
                assert record["values"] == ['"Mixed CASE" "chunk"']
            assert (
                client.patch(
                    endpoint, headers=ORIGIN, json={"name": "outside.invalid."}
                ).status_code
                == 422
            )
            updated = client.patch(
                endpoint, headers=ORIGIN, json={"ttl": 2147483647, "values": values}
            )
            assert updated.status_code == 200, updated.text
            assert updated.json()["ttl"] == 2147483647
            assert client.delete(endpoint, headers=ORIGIN).status_code == 204
            assert client.get(endpoint).status_code == 404
        assert client.get(zone).json()["record_count"] == 2


def test_conflicts_default_protection_and_scope(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = database(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as owner, TestClient(create_app(path)) as other:
        assert other.get(f"{ZONES}/missing/records").status_code == 401
        zone = new_zone(owner, "owner")
        foreign = new_zone(other, "other")
        url = f"{zone}/records"
        for record in owner.get(url).json()["items"]:
            assert record["is_default"] is True
            endpoint = f"{url}/{record['id']}"
            value = (
                "ns.test.example.net."
                if record["record_type"] == "NS"
                else "ns.test.example.net. admin.test.example.net. 10 60 60 600 30"
            )
            assert (
                owner.patch(
                    endpoint, headers=ORIGIN, json={"ttl": 60, "values": [value]}
                ).status_code
                == 200
            )
            saved = owner.get(endpoint).json()
            assert saved == {**record, "ttl": 60, "values": [value]}
            for change in ({"name": "changed"}, {"record_type": "A"}):
                assert (
                    owner.patch(endpoint, headers=ORIGIN, json=change).status_code
                    == 409
                )
            if record["record_type"] == "SOA":
                assert (
                    owner.patch(
                        endpoint,
                        headers=ORIGIN,
                        json={"values": [value, "other"], "ttl": 1},
                    ).status_code
                    == 422
                )
            assert owner.get(endpoint).json() == saved
            assert owner.delete(endpoint, headers=ORIGIN).status_code == 409
        body = {"record_type": "CNAME", "name": "alias", "values": ["target"]}
        assert (
            owner.post(url, headers=ORIGIN, json={**body, "name": "@"}).status_code
            == 422
        )
        assert (
            owner.post(
                url, headers=ORIGIN, json={**body, "name": "test.example.net.evil."}
            ).status_code
            == 422
        )
        assert (
            owner.post(url, headers=ORIGIN, json={**body, "name": "bad.*"}).status_code
            == 422
        )
        record = owner.post(url, headers=ORIGIN, json=body).json()
        endpoint = f"{url}/{record['id']}"
        assert owner.post(url, headers=ORIGIN, json=body).status_code == 409
        assert (
            owner.post(
                url,
                headers=ORIGIN,
                json={**body, "record_type": "A", "values": ["192.0.2.1"]},
            ).status_code
            == 409
        )
        assert (
            owner.post(
                url, headers=ORIGIN, json={**body, "name": "*", "ttl": 2147483648}
            ).status_code
            == 422
        )
        assert (
            owner.post(
                url,
                headers=ORIGIN,
                json={
                    **body,
                    "record_type": "A",
                    "name": "*",
                    "values": ["192.0.2.1", "192.0.2.1"],
                },
            ).status_code
            == 422
        )
        assert (
            owner.post(
                url,
                headers=ORIGIN,
                json={**body, "record_type": "A", "name": "*", "values": ["192.0.2.1"]},
            ).status_code
            == 201
        )
        assert (
            owner.post(url, headers=ORIGIN, json={**body, "name": "*"}).status_code
            == 409
        )
        assert owner.delete(zone, headers=ORIGIN).status_code == 409
        assert other.get(url).status_code == 404
        assert other.get(f"{foreign}/records/{record['id']}").status_code == 404
        assert other.get(endpoint).status_code == 404
        assert other.post(url, headers=ORIGIN, json=body).status_code == 404
        assert other.patch(endpoint, headers=ORIGIN, json={"ttl": 1}).status_code == 404
        assert other.delete(endpoint, headers=ORIGIN).status_code == 404
        monkeypatch.setattr(dns_records, "RECORD_LIMIT", 4)
        assert (
            owner.post(
                url, headers=ORIGIN, json={**body, "name": "another"}
            ).status_code
            == 429
        )
        assert owner.post("/api/workspace/reset", headers=ORIGIN).status_code == 200
        assert owner.get(endpoint).status_code == 404
        assert other.get(f"{foreign}/records").json()["total"] == 2


def test_change_record_identity(tmp_path: Path, monkeypatch: MonkeyPatch) -> None:
    path = database(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as client:
        url = new_zone(client, "editor") + "/records"
        body = {"name": "web", "record_type": "A", "values": ["192.0.2.1"]}
        original = client.post(url, headers=ORIGIN, json=body).json()
        endpoint = url + "/" + original["id"]
        client.post(url, headers=ORIGIN, json={**body, "name": "other"})
        for change, status in [
            ({"name": "other"}, 409),
            ({"record_type": "AAAA"}, 422),
            ({"name": "other", "record_type": "CNAME", "values": ["target"]}, 409),
        ]:
            assert (
                client.patch(endpoint, headers=ORIGIN, json=change).status_code
                == status
            )
            assert client.get(endpoint).json() == original
        result = client.patch(
            endpoint,
            headers=ORIGIN,
            json={"name": "new", "record_type": "AAAA", "values": ["2001:db8::1"]},
        )
        assert result.status_code == 200
        assert result.json() == {
            **original,
            "name": "new.test.example.net.",
            "record_type": "AAAA",
            "values": ["2001:db8::1"],
        }
