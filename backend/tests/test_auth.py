from collections.abc import Iterator
from hashlib import sha256
from pathlib import Path
from secrets import token_urlsafe

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from pytest import MonkeyPatch, fixture
from sqlmodel import Session, select

from app.core_auth import CREDENTIAL_LIMITS
from app.database import create_database_engine
from app.main import create_app
from app.models.workspace import DemoSession, User, Workspace
from app.routers.auth import COOKIE_NAME
from app.services import auth

ORIGIN = {"Origin": "http://localhost:3000"}
BACKEND = Path(__file__).resolve().parents[1]
TEST_PASSWORD = " synthetic test phrase "


@fixture
def database(tmp_path: Path, monkeypatch: MonkeyPatch) -> Path:
    path = tmp_path / "auth.sqlite3"
    monkeypatch.setenv("ROUTE53_DB_PATH", str(path))
    monkeypatch.setenv("ROUTE53_ENV", "development")
    monkeypatch.delenv("ROUTE53_ALLOWED_ORIGINS", raising=False)
    command.upgrade(Config(str(BACKEND / "alembic.ini")), "head")
    return path


@fixture
def client(database: Path) -> Iterator[TestClient]:
    with TestClient(create_app(database)) as client:
        yield client


def credentials(
    username: str = "alice", password: str = TEST_PASSWORD
) -> dict[str, str]:
    return {"username": username, "password": password}


def register(client: TestClient, username: str = "alice") -> dict:
    response = client.post(
        "/api/auth/register", headers=ORIGIN, json=credentials(username)
    )
    assert response.status_code == 201
    return response.json()


def test_registration_normalization_and_hash(
    database: Path, client: TestClient
) -> None:
    response = client.post(
        "/api/auth/register", headers=ORIGIN, json=credentials(" Alice ")
    )
    assert response.status_code == 201
    identity = response.json()
    assert identity["display_name"] == "alice"
    assert set(identity) == {"workspace_id", "display_name", "expires_at"}
    cookie = response.headers["set-cookie"].lower()
    assert all(
        part in cookie
        for part in ("httponly", "samesite=lax", "path=/", "max-age=604800")
    )
    assert "secure" not in cookie
    token = client.cookies[COOKIE_NAME]
    assert token not in response.text and TEST_PASSWORD not in response.text
    assert response.headers["cache-control"] == "no-store"

    engine = create_database_engine(database)
    try:
        with Session(engine) as db:
            user = db.exec(select(User)).one()
            persisted = db.exec(select(DemoSession)).one()
            workspace = db.exec(select(Workspace)).one()
            assert user.username == "alice" and workspace.user_id == user.id
            assert user.password_hash.startswith("$argon2id$")
            assert auth.PASSWORD_HASHER.verify(user.password_hash, TEST_PASSWORD)
            assert user.password_hash not in response.text
            assert persisted.token_hash == sha256(token.encode()).hexdigest()
    finally:
        engine.dispose()

    duplicate = client.post(
        "/api/auth/register", headers=ORIGIN, json=credentials("ALICE")
    )
    assert duplicate.status_code == 409
    assert client.cookies[COOKIE_NAME] == token


def test_login_generic_error_and_extra_fields(client: TestClient) -> None:
    register(client)
    errors = [
        client.post("/api/auth/login", headers=ORIGIN, json=body)
        for body in (
            credentials(password=TEST_PASSWORD.strip()),
            credentials("unknown"),
        )
    ]
    assert [response.status_code for response in errors] == [401, 401]
    assert errors[0].json() == errors[1].json()
    assert client.post("/api/auth/login", headers=ORIGIN, json={}).status_code == 422
    assert (
        client.post(
            "/api/auth/login",
            headers=ORIGIN,
            json={**credentials(), "workspace_id": "invalid"},
        ).status_code
        == 422
    )


def test_restart_logout_expiry_and_multiple_devices(
    database: Path, client: TestClient, monkeypatch: MonkeyPatch
) -> None:
    monkeypatch.setattr(auth, "time", lambda: 100_000)
    identity = register(client)
    token = client.cookies[COOKIE_NAME]
    with TestClient(create_app(database)) as other:
        other.cookies.set(COOKIE_NAME, token)
        assert other.get("/api/auth/me").json() == identity
        other.cookies.clear()
        second = other.post(
            "/api/auth/login", headers=ORIGIN, json=credentials("Alice")
        )
        assert second.status_code == 200
        assert second.json() == identity
        assert other.cookies[COOKIE_NAME] != token
        assert client.post("/api/auth/logout", headers=ORIGIN).status_code == 204
        client.cookies.set(COOKIE_NAME, token)
        assert client.get("/api/auth/me").status_code == 401
        assert other.get("/api/auth/me").json() == identity

        restored = client.post("/api/auth/login", headers=ORIGIN, json=credentials())
        assert restored.json()["workspace_id"] == identity["workspace_id"]
        monkeypatch.setattr(auth, "time", lambda: identity["expires_at"])
        assert other.get("/api/auth/me").status_code == 401
        restored = other.post("/api/auth/login", headers=ORIGIN, json=credentials())
        assert restored.json()["workspace_id"] == identity["workspace_id"]
        assert restored.json()["expires_at"] > identity["expires_at"]


def test_reset_only_touches_owned_workspace_and_keeps_sessions(
    database: Path, client: TestClient
) -> None:
    with (
        TestClient(create_app(database)) as other,
        TestClient(create_app(database)) as device,
    ):
        alice = register(client)
        bob = register(other, "bob")
        assert alice["workspace_id"] != bob["workspace_id"]
        assert (
            device.post(
                "/api/auth/login", headers=ORIGIN, json=credentials()
            ).status_code
            == 200
        )
        forged = client.post(
            "/api/workspace/reset",
            headers=ORIGIN,
            json={"workspace_id": bob["workspace_id"]},
        )
        assert forged.status_code == 422
        reset = client.post("/api/workspace/reset", headers=ORIGIN, json={})
        assert reset.json() == {"resources_reset": 0}
        assert client.post("/api/workspace/reset", headers=ORIGIN).status_code == 429
        assert client.get("/api/auth/me").json() == alice
        assert (
            device.get("/api/auth/me").json()["workspace_id"] == alice["workspace_id"]
        )
        assert other.get("/api/auth/me").json() == bob

    engine = create_database_engine(database)
    try:
        with Session(engine) as db:
            assert (
                db.get_one(Workspace, alice["workspace_id"]).last_reset_at is not None
            )
            assert db.get_one(Workspace, bob["workspace_id"]).last_reset_at is None
    finally:
        engine.dispose()


def test_account_deletion_cascades_and_username_can_be_reused(
    database: Path, client: TestClient
) -> None:
    with (
        TestClient(create_app(database)) as other,
        TestClient(create_app(database)) as device,
    ):
        alice = register(client)
        bob = register(other, "bob")
        assert (
            device.post(
                "/api/auth/login", headers=ORIGIN, json=credentials()
            ).status_code
            == 200
        )
        token = client.cookies[COOKIE_NAME]
        url = "/api/auth/account"
        for body, expected in [
            ({"confirmation": "delete", "password": TEST_PASSWORD}, 422),
            ({"confirmation": "DELETE", "password": "wrong-password"}, 403),
            (
                {
                    "confirmation": "DELETE",
                    "password": TEST_PASSWORD,
                    "workspace_id": bob["workspace_id"],
                },
                422,
            ),
        ]:
            failed = client.request("DELETE", url, headers=ORIGIN, json=body)
            assert failed.status_code == expected
            assert "set-cookie" not in failed.headers
            assert client.get("/api/auth/me").json() == alice
            assert device.get("/api/auth/me").status_code == 200
        deleted = client.request(
            "DELETE",
            url,
            headers=ORIGIN,
            json={"confirmation": "DELETE", "password": TEST_PASSWORD},
        )
        assert deleted.status_code == 204 and deleted.content == b""
        assert "Max-Age=0" in deleted.headers["set-cookie"]
        client.cookies.set(COOKIE_NAME, token)
        assert client.get("/api/auth/me").status_code == 401
        assert device.get("/api/auth/me").status_code == 401
        assert other.get("/api/auth/me").json() == bob

    engine = create_database_engine(database)
    try:
        with Session(engine) as db:
            assert db.get(Workspace, alice["workspace_id"]) is None
            assert db.exec(select(User)).one().username == "bob"
            assert (
                db.exec(select(DemoSession)).one().workspace_id == bob["workspace_id"]
            )
    finally:
        engine.dispose()
    assert (
        client.post("/api/auth/login", headers=ORIGIN, json=credentials()).status_code
        == 401
    )
    assert register(client)["workspace_id"] != alice["workspace_id"]


def test_rotation_revokes_current_cookie_and_unknown_token_is_rejected(
    client: TestClient,
) -> None:
    client.cookies.set(COOKIE_NAME, token_urlsafe(32))
    assert client.get("/api/auth/me").status_code == 401
    client.cookies.clear()
    identity = register(client)
    token = client.cookies[COOKIE_NAME]
    assert (
        client.post("/api/auth/login", headers=ORIGIN, json=credentials()).json()[
            "workspace_id"
        ]
        == identity["workspace_id"]
    )
    assert client.cookies[COOKIE_NAME] != token
    client.cookies.clear()
    client.cookies.set(COOKIE_NAME, token)
    assert client.get("/api/auth/me").status_code == 401


def test_origin_body_validation_and_rate_limit(
    client: TestClient, monkeypatch: MonkeyPatch
) -> None:
    url = "/api/auth/register"
    assert client.post(url, json=credentials()).status_code == 403
    assert (
        client.post(
            url,
            headers={"Origin": "http://localhost:3000.evil.test"},
            json=credentials(),
        ).status_code
        == 403
    )
    assert (
        client.post(
            url, headers=ORIGIN, json=credentials(password="x" * 4096)
        ).status_code
        == 413
    )
    for body in (
        credentials(password="x" * 129),
        credentials(password="tiny"),
        credentials("Kelvin"),
    ):
        response = client.post(url, headers=ORIGIN, json=body)
        assert response.status_code == 422
        assert body["password"] not in response.text
    monkeypatch.setitem(CREDENTIAL_LIMITS, ("POST", "/api/auth/login"), 1)
    assert (
        client.post("/api/auth/login", headers=ORIGIN, json=credentials()).status_code
        == 401
    )
    assert (
        client.post("/api/auth/login", headers=ORIGIN, json=credentials()).status_code
        == 429
    )


def test_production_cookie_and_explicit_origin(
    database: Path, monkeypatch: MonkeyPatch
) -> None:
    monkeypatch.setenv("ROUTE53_ENV", "production")
    with TestClient(create_app(database)) as client:
        assert (
            client.post(
                "/api/auth/register", headers=ORIGIN, json=credentials()
            ).status_code
            == 403
        )
    monkeypatch.setenv("ROUTE53_ALLOWED_ORIGINS", "https://console.example.test")
    with TestClient(
        create_app(database), base_url="https://console.example.test"
    ) as client:
        response = client.post(
            "/api/auth/register",
            headers={"Origin": "https://console.example.test"},
            json=credentials(),
        )
        assert response.status_code == 201
        assert "Secure" in response.headers["set-cookie"]
        assert client.get("/api/auth/me").status_code == 200


def test_registration_rolls_back_if_session_insert_fails(
    database: Path, client: TestClient, monkeypatch: MonkeyPatch
) -> None:
    register(client)
    token = client.cookies[COOKIE_NAME]
    monkeypatch.setattr(auth, "token_urlsafe", lambda _size: token)
    with TestClient(create_app(database), raise_server_exceptions=False) as other:
        response = other.post(
            "/api/auth/register", headers=ORIGIN, json=credentials("bob")
        )
        assert response.status_code == 500
        assert "set-cookie" not in response.headers

    engine = create_database_engine(database)
    try:
        with Session(engine) as db:
            assert db.exec(select(User)).one().username == "alice"
            assert db.exec(select(Workspace)).one().display_name == "alice"
            assert (
                db.exec(select(DemoSession)).one().token_hash
                == sha256(token.encode()).hexdigest()
            )
    finally:
        engine.dispose()
