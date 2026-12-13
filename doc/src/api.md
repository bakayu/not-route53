# API

Open the [Swagger UI](https://route53.ayuch.dev/api/docs) to see all endpoints, parameters, and response shapes. The raw [OpenAPI schema](https://route53.ayuch.dev/api/openapi.json) is available for client generation.

## Try It from Your Browser

Sign into the console first, then open Swagger on the same hostname. Your browser sends the session cookie to the API. This lets you try the hosted-zones list without copying a token.

- `GET /health` checks database access and works without signing in.
- `GET /api/hosted-zones` lists zones in your workspace.
- Record operations are grouped under `/api/hosted-zones/{zone_id}/records`.

Write requests must send the configured console origin. For your own CLI tests, use a disposable account, a cookie jar, and an explicit Origin header. Keep the cookie jar private.

## Zone Import and Export

- `POST /api/hosted-zones/{zone_id}/import/preview` accepts `{"format":"bind","text":"..."}` and returns normalized record sets and skipped defaults. It makes no changes.
- `POST /api/hosted-zones/{zone_id}/import` accepts the original text, checks it against the current zone and creates the records in a single transaction.
- `GET /api/hosted-zones/{zone_id}/export?format=json` downloads a JSON object with the zone origin and records. Set `format=bind` to download a BIND zone file.
