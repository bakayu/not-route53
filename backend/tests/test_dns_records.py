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


def test_bulk_create_is_atomic(tmp_path: Path, monkeypatch: MonkeyPatch) -> None:
    path = database(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as client:
        zone = new_zone(client, "batchowner")
        url = zone + "/records"
        endpoint = url + "/bulk-create"
        first = {"name": "one", "record_type": "A", "values": ["192.0.2.1"]}
        second = {**first, "name": "two"}
        assert client.post(endpoint, headers=ORIGIN, json=[]).status_code == 422
        for invalid, status in [
            ({**second, "ttl": -1}, 422),
            ({**second, "values": ["bad"]}, 422),
            ({**first, "name": "ONE"}, 409),
            ({**first, "record_type": "CNAME", "values": ["target.example."]}, 409),
        ]:
            response = client.post(endpoint, headers=ORIGIN, json=[first, invalid])
            assert response.status_code == status
            assert client.get(url).json()["total"] == 2
        rejected = client.post(
            endpoint, headers=ORIGIN, json=[first, {**second, "values": ["bad"]}]
        )
        assert rejected.json()["error"]["details"][0]["field"] == [
            "body",
            1,
            "values",
            0,
        ]
        monkeypatch.setattr(dns_records, "RECORD_LIMIT", 3)
        assert (
            client.post(endpoint, headers=ORIGIN, json=[first, second]).status_code
            == 429
        )
        assert client.get(zone).json()["record_count"] == 2


def test_bulk_delete_is_scoped_and_atomic(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = database(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as owner, TestClient(create_app(path)) as other:
        zone = new_zone(owner, "bulkowner")
        url = zone + "/records"
        foreign = new_zone(other, "bulkother") + "/records"
        data = [
            {"name": name, "record_type": "A", "values": ["192.0.2.1"]}
            for name in ("one", "two")
        ]
        assert (
            other.post(url + "/bulk-create", headers=ORIGIN, json=data).status_code
            == 404
        )
        response = owner.post(url + "/bulk-create", headers=ORIGIN, json=data)
        assert response.status_code == 201
        ids = [item["id"] for item in response.json()]
        assert len(ids) == 2
        foreign_id = other.post(foreign, headers=ORIGIN, json=data[0]).json()["id"]
        before = owner.get(url).json()
        defaults = [item["id"] for item in before["items"] if item["is_default"]]
        endpoint = url + "/bulk-delete"
        assert other.post(endpoint, headers=ORIGIN, json=ids).status_code == 404
        for batch, status in [
            ([], 422),
            ([ids[0], ids[0]], 422),
            ([*ids, foreign_id], 404),
            ([*ids, "missing"], 404),
            ([*ids, defaults[0]], 409),
            ([*ids, defaults[1]], 409),
        ]:
            assert (
                owner.post(endpoint, headers=ORIGIN, json=batch).status_code == status
            )
            assert owner.get(url).json() == before
        assert owner.get(zone).json()["record_count"] == 4
        deleted = owner.post(endpoint, headers=ORIGIN, json=ids)
        assert deleted.status_code == 200
        assert deleted.json() == {"deleted_count": 2}
        assert owner.get(zone).json()["record_count"] == 2
        assert other.get(foreign).json()["total"] == 3


def test_zone_transfer_round_trip(tmp_path: Path, monkeypatch: MonkeyPatch) -> None:
    path = database(tmp_path, monkeypatch)
    fixture = Path(__file__).resolve().parents[2] / "examples" / "import.example.zone"
    with TestClient(create_app(path)) as client:
        zone = new_zone(client, "transfer-owner", "import.example")
        preview_url = f"{zone}/import/preview"
        commit_url = f"{zone}/import"
        request = {"format": "bind", "text": fixture.read_text()}
        other = client.post(
            ZONES,
            headers=ORIGIN,
            json={"name": "another.example", "zone_type": "public"},
        )
        assert other.status_code == 201
        other_name = f"{ZONES}/{other.json()['id']}"
        portable = client.post(
            f"{other_name}/import/preview", headers=ORIGIN, json=request
        )
        assert portable.status_code == 200, portable.text
        assert any(
            item["name"] == "www.another.example."
            for item in portable.json()["records"]
        )
        before = client.get(f"{zone}/records").json()
        preview = client.post(preview_url, headers=ORIGIN, json=request)
        assert preview.status_code == 200, preview.text
        assert len(preview.json()["records"]) == 10
        assert client.get(f"{zone}/records").json() == before
        imported = client.post(commit_url, headers=ORIGIN, json=request)
        assert imported.status_code == 201, imported.text
        # The previously clean preview cannot authorize a second commit.
        assert client.post(commit_url, headers=ORIGIN, json=request).status_code == 409
        full = client.get(f"{zone}/records").json()
        assert full["total"] == before["total"] + 10

        for invalid in (
            "$INCLUDE /etc/passwd",
            "$GENERATE 1-10000000 host$ 300 A 192.0.2.1",
            "$TTL 300\noutside.example. A 192.0.2.1",
            "$TTL 300\nx DNAME other.example.",
            "$TTL 300\nx A 192.0.2.1\nx CNAME www",
            "$TTL 300\nx CNAME www\nx CNAME mail",
            "$TTL 300\nx A 192.0.2.1\ny A 999.0.0.1",
        ):
            failed = client.post(commit_url, headers=ORIGIN, json={"text": invalid})
            assert failed.status_code in (409, 422), failed.text
            assert client.get(f"{zone}/records").json() == full

        conflict = client.post(
            commit_url,
            headers=ORIGIN,
            json={"text": "$TTL 300\nunwritten A 192.0.2.1\nwww A 192.0.2.2"},
        )
        assert conflict.status_code == 409
        assert client.get(f"{zone}/records").json() == full

        bind = client.get(f"{zone}/export?format=bind")
        exported_json = client.get(f"{zone}/export?format=json")
        assert bind.status_code == exported_json.status_code == 200
        assert (
            bind.headers["content-disposition"]
            == 'attachment; filename="import.example.zone"'
        )
        assert set(exported_json.json()) == {"origin", "records"}
        assert all(
            set(item) == {"name", "record_type", "ttl", "values"}
            for item in exported_json.json()["records"]
        )
        assert client.post("/api/auth/logout", headers=ORIGIN).status_code == 204
        assert client.get(f"{zone}/export?format=bind").status_code == 401
        second = new_zone(client, "transfer-other", "import.example")
        assert client.get(f"{zone}/export?format=json").status_code == 404
        for url in (preview_url, commit_url):
            assert client.post(url, headers=ORIGIN, json=request).status_code == 404
        round_trip = client.post(
            f"{second}/import", headers=ORIGIN, json={"text": bind.text}
        )
        assert round_trip.status_code == 201, round_trip.text
        assert round_trip.json()["skipped_defaults"] == ["NS", "SOA"]
        assert client.get(f"{second}/export?format=json").json() == exported_json.json()
