import os
import re
from collections import deque
from time import monotonic

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import error_response

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
BODY_LIMIT = 4096
IMPORT_BODY_LIMIT = 200_000
IMPORT_PATH = re.compile(r"/api/hosted-zones/[^/]+/import(?:/preview)?/?")
CREDENTIAL_LIMITS = {
    ("POST", "/api/auth/register"): 20,
    ("POST", "/api/auth/login"): 60,
    ("DELETE", "/api/auth/account"): 20,
}
DEFAULT_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000"


def production() -> bool:
    return os.getenv("ROUTE53_ENV") == "production"


class ApiRequestLimits:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self.attempts: dict[tuple[str, str], deque[float]] = {
            route: deque() for route in CREDENTIAL_LIMITS
        }
        defaults = "" if production() else DEFAULT_ORIGINS
        configured = os.getenv("ROUTE53_ALLOWED_ORIGINS", defaults)
        self.origins = {
            origin.strip() for origin in configured.split(",") if origin.strip()
        }

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            await self.app(scope, receive, send)
            return

        async def no_store(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)["Cache-Control"] = "no-store"
            await send(message)

        if scope["method"] in SAFE_METHODS:
            await self.app(scope, receive, no_store)
            return

        origins = Headers(scope=scope).getlist("origin")
        if len(origins) != 1 or origins[0] not in self.origins:
            response = error_response(
                403, "ORIGIN_FORBIDDEN", "Request origin is not allowed."
            )
            await response(scope, receive, no_store)
            return

        route = (scope["method"], scope["path"])
        attempts = self.attempts.get(route)
        if attempts is not None:
            now = monotonic()
            while attempts and attempts[0] <= now - 60:
                attempts.popleft()
            if len(attempts) >= CREDENTIAL_LIMITS[route]:
                response = error_response(
                    429,
                    "CREDENTIAL_RATE_LIMIT",
                    "Too many attempts. Try again in a minute.",
                )
                await response(scope, receive, no_store)
                return
            attempts.append(now)

        body_limit = (
            IMPORT_BODY_LIMIT
            if scope["method"] == "POST" and IMPORT_PATH.fullmatch(scope["path"])
            else BODY_LIMIT
        )
        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            if len(body) + len(chunk) > body_limit:
                response = error_response(
                    413, "BODY_TOO_LARGE", "Request body is too large."
                )
                await response(scope, receive, no_store)
                return
            body.extend(chunk)
            if not message.get("more_body", False):
                break

        delivered = False

        async def bounded_receive() -> Message:
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": bytes(body), "more_body": False}

        await self.app(scope, bounded_receive, no_store)
