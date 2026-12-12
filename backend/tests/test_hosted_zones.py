from hashlib import sha256
from pathlib import Path
from secrets import token_urlsafe
from time import time

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from httpx2 import Response
from pytest import MonkeyPatch
from sqlalchemy import text
from sqlmodel import Session, select

from app.database import create_database_engine
from app.main import create_app
from app.models.dns_record import DnsRecordSet
from app.models.hosted_zone import HostedZone, ZoneVpcAssociation
from app.models.workspace import DemoSession, User, Workspace
from app.routers.auth import COOKIE_NAME
from app.services import hosted_zones

ORIGIN = {"Origin": "http://localhost:3000"}
PASSWORD = "synthetic-test-password"
ZONES = "/api/hosted-zones"
CONFIG = Path(__file__).resolve().parents[1] / "alembic.ini"


def _migrate(tmp_path: Path, monkeypatch: MonkeyPatch, revision: str = "head") -> Path:
    path = tmp_path / "zones.sqlite3"
    monkeypatch.setenv("ROUTE53_DB_PATH", str(path))
    monkeypatch.setenv("ROUTE53_ENV", "development")
    monkeypatch.setenv("ROUTE53_ALLOWED_ORIGINS", ORIGIN["Origin"])
    command.upgrade(Config(str(CONFIG)), revision)
    return path


def _register(client: TestClient, username: str) -> None:
    assert (
        client.post(
            "/api/auth/register",
            headers=ORIGIN,
            json={"username": username, "password": PASSWORD},
        ).status_code
        == 201
    )


def _create(client: TestClient, name: str, private: bool = False) -> Response:
    return client.post(
        ZONES,
        headers=ORIGIN,
        json={
            "name": name,
            "zone_type": "private" if private else "public",
            "vpc_ids": ["vpc-demo-east"] if private else [],
        },
    )


def test_crud_and_private_association_validation(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as client:
        assert client.get(ZONES).status_code == 401
        assert client.get("/api/mock/vpcs").status_code == 401
        _register(client, "owner")
        assert len(client.get("/api/mock/vpcs").json()["items"]) == 4
        assert client.get(ZONES).json()["total"] == 4
        public = _create(client, " Public.Example.NET. ")
        assert public.status_code == 201
        assert public.json()["name"] == "public.example.net."
        assert public.json()["record_count"] == 2
        assert _create(client, "public.example.net").json()["id"] != public.json()["id"]

        for name, zone_type, ids in [
            ("bad..example.net", "public", []),
            ("bad-.example.net", "public", []),
            ("exámple.net", "public", []),
            ("private.example.net", "private", []),
            ("private.example.net", "private", ["unknown"]),
            ("private.example.net", "private", ["vpc-demo-east", "vpc-demo-east"]),
            ("public.example.net", "public", ["vpc-demo-east"]),
        ]:
            assert (
                client.post(
                    ZONES,
                    headers=ORIGIN,
                    json={
                        "name": name,
                        "zone_type": zone_type,
                        "vpc_ids": ids,
                    },
                ).status_code
                == 422
            )

        private = _create(client, "private.example.net", private=True).json()
        endpoint = f"{ZONES}/{private['id']}"
        for body in (
            {"name": "changed.example.net"},
            {"zone_type": "public"},
            {"vpc_ids": []},
            {"description": None},
        ):
            assert client.patch(endpoint, headers=ORIGIN, json=body).status_code == 422
        assert client.get(endpoint).json() == private
        changed = client.patch(
            endpoint,
            headers=ORIGIN,
            json={
                "description": "Updated",
                "vpc_ids": ["vpc-demo-europe", "vpc-demo-mumbai"],
            },
        )
        assert changed.status_code == 200
        assert changed.json()["vpc_ids"] == ["vpc-demo-europe", "vpc-demo-mumbai"]
        assert changed.json()["description"] == "Updated"
        assert client.get(endpoint).json() == changed.json()
        assert client.delete(endpoint, headers=ORIGIN).status_code == 204
        assert client.get(endpoint).status_code == 404


def test_isolation_reset_and_account_cascades(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as owner, TestClient(create_app(path)) as other:
        _register(owner, "owner")
        _register(other, "other")
        original = owner.get(ZONES).json()["items"]
        extra = _create(owner, "another.example.net", private=True).json()
        foreign = f"{ZONES}/{extra['id']}"
        assert other.get(foreign).status_code == 404
        assert (
            other.patch(
                foreign, headers=ORIGIN, json={"description": "Foreign"}
            ).status_code
            == 404
        )
        assert other.delete(foreign, headers=ORIGIN).status_code == 404
        assert {row["id"] for row in original}.isdisjoint(
            row["id"] for row in other.get(ZONES).json()["items"]
        )
        other_zones = other.get(ZONES).json()
        reset = owner.post("/api/workspace/reset", headers=ORIGIN)
        assert reset.json() == {"resources_reset": 5}
        reseeded = owner.get(ZONES).json()["items"]
        assert [row["name"] for row in reseeded] == [row["name"] for row in original]
        assert {row["id"] for row in reseeded}.isdisjoint(row["id"] for row in original)
        assert owner.get(foreign).status_code == 404
        assert other.get(ZONES).json() == other_zones
        assert (
            owner.request(
                "DELETE",
                "/api/auth/account",
                headers=ORIGIN,
                json={
                    "confirmation": "DELETE",
                    "password": PASSWORD,
                },
            ).status_code
            == 204
        )
        assert other.get(ZONES).json() == other_zones

    engine = create_database_engine(path)
    try:
        with Session(engine) as db:
            assert len(db.exec(select(HostedZone)).all()) == 4
            assert len(db.exec(select(ZoneVpcAssociation)).all()) == 1
            assert len(db.exec(select(DnsRecordSet)).all()) == 17
    finally:
        engine.dispose()


def test_zone_cap_and_failed_update_leave_existing_state(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch)
    monkeypatch.setattr(hosted_zones, "ZONE_LIMIT", 5)
    with TestClient(create_app(path)) as client:
        _register(client, "owner")
        zone = _create(client, "private.example.net", private=True).json()
        assert _create(client, "another.example.net").status_code == 429
        endpoint = f"{ZONES}/{zone['id']}"
        assert (
            client.patch(
                endpoint,
                headers=ORIGIN,
                json={
                    "description": "Must roll back",
                    "vpc_ids": ["bad-id"],
                },
            ).status_code
            == 422
        )
        assert client.get(endpoint).json() == zone


def test_upgrade_preserves_existing_workspace_without_seeding(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch, "0001")
    token = token_urlsafe(32)
    now = int(time())
    engine = create_database_engine(path)
    try:
        with Session(engine) as db, db.begin():
            db.add(
                User(
                    id="prior-user",
                    username="prior",
                    password_hash="unused-fixture",
                    created_at=now,
                )
            )
            db.flush()
            db.add(
                Workspace(
                    id="prior-workspace",
                    user_id="prior-user",
                    display_name="prior",
                    created_at=now,
                )
            )
            db.flush()
            db.add(
                DemoSession(
                    token_hash=sha256(token.encode()).hexdigest(),
                    workspace_id="prior-workspace",
                    created_at=now,
                    expires_at=now + 3600,
                )
            )
    finally:
        engine.dispose()
    command.upgrade(Config(str(CONFIG)), "head")
    with TestClient(create_app(path)) as client:
        client.cookies.set(COOKIE_NAME, token)
        assert client.get("/api/auth/me").json()["workspace_id"] == "prior-workspace"
        assert client.get(ZONES).json() == {"items": [], "total": 0}
        assert client.post("/api/workspace/reset", headers=ORIGIN).status_code == 200
        assert client.get(ZONES).json()["total"] == 4


def test_failed_association_write_rolls_back_zone_edit(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch)
    with TestClient(create_app(path), raise_server_exceptions=False) as client:
        _register(client, "owner")
        zone = _create(client, "private.example.net", private=True).json()
        engine = create_database_engine(path)
        try:
            with engine.begin() as connection:
                connection.exec_driver_sql(
                    """
                    CREATE TRIGGER block_test_vpc
                    BEFORE INSERT ON zone_vpc_associations
                    WHEN NEW.vpc_id = 'vpc-demo-europe'
                    BEGIN SELECT RAISE(ABORT, 'test write failure'); END
                    """
                )
        finally:
            engine.dispose()
        endpoint = f"{ZONES}/{zone['id']}"
        response = client.patch(
            endpoint,
            headers=ORIGIN,
            json={"description": "Rollback", "vpc_ids": ["vpc-demo-europe"]},
        )
        assert response.status_code == 500
        assert client.get(endpoint).json() == zone


def test_zone_metadata_and_record_counts(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch)
    with TestClient(create_app(path)) as client:
        _register(client, "owner")
        created = client.post(
            ZONES,
            headers=ORIGIN,
            json={
                "name": "metadata.example.net",
                "zone_type": "public",
                "tier": "advanced",
                "tags": {"environment": "preview", "purpose": ""},
            },
        )
        assert created.status_code == 201
        zone = created.json()
        endpoint = f"{ZONES}/{zone['id']}"
        assert zone["tier"] == "advanced"
        assert zone["tags"] == {"environment": "preview", "purpose": ""}
        assert zone["record_count"] == 2
        assert any(item == zone for item in client.get(ZONES).json()["items"])
        for invalid in (
            {"tier": "premium"},
            {"tags": {" ": "invalid"}},
            {"tags": {"key": "x" * 129}},
            {"tags": {str(index): "" for index in range(11)}},
        ):
            assert (
                client.patch(endpoint, headers=ORIGIN, json=invalid).status_code == 422
            )
        patched = client.patch(
            endpoint, headers=ORIGIN, json={"description": "Still tagged"}
        )
        assert patched.json()["tags"] == zone["tags"]
        assert patched.json()["tier"] == "advanced"
        assert (
            client.patch(endpoint, headers=ORIGIN, json={"tags": {}}).json()["tags"]
            == {}
        )

        engine = create_database_engine(path)
        try:
            with Session(engine) as db, db.begin():
                defaults = db.exec(
                    select(DnsRecordSet).where(DnsRecordSet.zone_id == zone["id"])
                ).all()
                assert {item.record_type for item in defaults} == {"NS", "SOA"}
                assert all(
                    item.is_default and item.name == zone["name"] for item in defaults
                )
                db.add(
                    DnsRecordSet(
                        id="test-user-record",
                        zone_id=zone["id"],
                        name="www.metadata.example.net.",
                        record_type="A",
                        ttl=300,
                        values=["192.0.2.1"],
                        is_default=False,
                        created_at=1,
                        updated_at=1,
                    )
                )
            assert client.get(endpoint).json()["record_count"] == 3
            assert client.delete(endpoint, headers=ORIGIN).status_code == 409
            assert client.get(endpoint).json()["record_count"] == 3
            assert (
                client.post("/api/workspace/reset", headers=ORIGIN).status_code == 200
            )
            assert client.get(endpoint).status_code == 404
            assert sorted(
                item["record_count"] for item in client.get(ZONES).json()["items"]
            ) == [2, 2, 2, 11]
            with Session(engine) as db:
                assert len(db.exec(select(DnsRecordSet)).all()) == 17
        finally:
            engine.dispose()


def test_record_backfill_preserves_existing_zone_and_vpc(
    tmp_path: Path, monkeypatch: MonkeyPatch
) -> None:
    path = _migrate(tmp_path, monkeypatch, "0002")
    token = token_urlsafe(32)
    now = int(time())
    engine = create_database_engine(path)
    try:
        with Session(engine) as db, db.begin():
            db.add(
                User(
                    id="prior-user",
                    username="prior",
                    password_hash="unused-fixture",
                    created_at=now,
                )
            )
            db.flush()
            db.add(
                Workspace(
                    id="prior-workspace",
                    user_id="prior-user",
                    display_name="prior",
                    created_at=now,
                )
            )
            db.flush()
            db.add(
                DemoSession(
                    token_hash=sha256(token.encode()).hexdigest(),
                    workspace_id="prior-workspace",
                    created_at=now,
                    expires_at=now + 3600,
                )
            )
            db.connection().execute(
                text(
                    """
                INSERT INTO hosted_zones (id, workspace_id, name, description, zone_type, created_at, updated_at)
                VALUES ('existing-zone', 'prior-workspace', 'existing.example.net.', 'Preserved', 'private', :now, :now)
                """
                ),
                {"now": now},
            )
            db.add(ZoneVpcAssociation(zone_id="existing-zone", vpc_id="vpc-demo-east"))
        command.upgrade(Config(str(CONFIG)), "head")
        with TestClient(create_app(path)) as client:
            client.cookies.set(COOKIE_NAME, token)
            assert client.get(f"{ZONES}/existing-zone").json() == {
                "id": "existing-zone",
                "name": "existing.example.net.",
                "description": "Preserved",
                "zone_type": "private",
                "vpc_ids": ["vpc-demo-east"],
                "tier": "standard",
                "tags": {},
                "record_count": 2,
            }
            assert (
                client.delete(f"{ZONES}/existing-zone", headers=ORIGIN).status_code
                == 204
            )
        with Session(engine) as db:
            assert not db.exec(select(DnsRecordSet)).all()
            assert not db.exec(select(ZoneVpcAssociation)).all()
    finally:
        engine.dispose()
