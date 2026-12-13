#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

backend_image=${1:?Backend image required}
frontend_image=${2:?Frontend image required}
platform=${3:-}
platform_args=()
if [[ -n $platform ]]; then platform_args=(--platform "$platform"); fi
scratch=$(mktemp -d)
name="route53-smoke-${scratch##*.}"

cleanup() {
    local status=$?
    if (( status != 0 )); then
        for service in backend frontend caddy; do
            docker logs --tail 20 "$name-$service" >&2 || true
        done
    fi
    docker rm -f "$name-backend" "$name-frontend" "$name-caddy" >/dev/null 2>&1 || true
    docker network rm "$name" >/dev/null 2>&1 || true
    docker volume rm "$name" >/dev/null 2>&1 || true
    rm -rf -- "$scratch"
}
trap cleanup EXIT

docker network create "$name" >/dev/null
docker volume create "$name" >/dev/null
storage=(--mount "type=volume,source=$name,target=/data")
docker run --rm "${platform_args[@]}" "${storage[@]}" "$backend_image" alembic upgrade head
docker run --rm "${platform_args[@]}" "${storage[@]}" "$backend_image" alembic check
docker run -d --rm "${platform_args[@]}" "${storage[@]}" --network "$name" \
    --name "$name-backend" --network-alias backend \
    -e ROUTE53_ENV=production -e ROUTE53_ALLOWED_ORIGINS=https://localhost "$backend_image" >/dev/null
docker run -d --rm "${platform_args[@]}" --network "$name" \
    --name "$name-frontend" --network-alias frontend "$frontend_image" >/dev/null
docker run -d --rm --network "$name" --name "$name-caddy" -e APP_HOST=localhost \
    --publish 127.0.0.1::443 --volume "$PWD/Caddyfile:/etc/caddy/Caddyfile:ro" caddy:2-alpine@sha256:003a97808e781aa9f7e75cc2f43d34d461099031faf5e20faefb9f61126836f0 >/dev/null
port=$(docker port "$name-caddy" 443/tcp | cut -d : -f 2)
base="https://localhost:$port"
# The disposable localhost proxy uses Caddy's local CA.
request=(curl --insecure --silent --show-error --max-time 10)
"${request[@]}" --fail --retry 12 --retry-delay 2 --retry-all-errors "$base/health" | jq -e '.status == "ok"'
for endpoint in /login /api/docs /api/openapi.json; do
    "${request[@]}" --fail "$base$endpoint" -o /dev/null
done
register='{"username":"smoketest","password":"local-smoke-test-only"}'
status=$("${request[@]}" -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' \
    -H 'Origin: https://example.invalid' -d "$register" "$base/api/auth/register")
[[ $status == 403 ]]
"${request[@]}" --fail -c "$scratch/cookies" -D "$scratch/headers" -H 'Content-Type: application/json' \
    -H 'Origin: https://localhost' -d "$register" "$base/api/auth/register" -o /dev/null
grep -Ei '^set-cookie:.*httponly' "$scratch/headers" | grep -Eiq 'secure'
"${request[@]}" --fail -b "$scratch/cookies" "$base/api/hosted-zones" | jq -e '.items | length > 0'
docker restart "$name-backend" >/dev/null
"${request[@]}" --fail --retry 6 --retry-all-errors -b "$scratch/cookies" \
    "$base/api/hosted-zones" | jq -e '.items | length > 0'
