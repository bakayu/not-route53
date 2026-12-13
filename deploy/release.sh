#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
cd /opt/route53
exec 9>/opt/route53/release.lock
flock -n 9

tag=${1:?Release tag required}
backend_digest=${2:?Backend digest required}
frontend_digest=${3:?Frontend digest required}
expected_head=${4:?Alembic head required}
config_hash=${5:?Deployment configuration hash required}
[[ $tag =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]
[[ $backend_digest =~ ^sha256:[0-9a-f]{64}$ && $frontend_digest =~ ^sha256:[0-9a-f]{64}$ ]]
[[ $expected_head =~ ^[A-Za-z0-9_]+$ && $config_hash =~ ^[0-9a-f]{64}$ ]]
actual_hash=$(sha256sum compose.yaml Caddyfile deploy/release.sh | sha256sum | cut -d ' ' -f 1)
[[ $actual_hash == "$config_hash" ]]
source /etc/route53/production.env
[[ $DATA_DIR == /* && -d $DATA_DIR && -f $DATA_DIR/.route53-storage ]]
[[ $(findmnt -no SOURCE -T "$DATA_DIR") == "$DATA_DEVICE" ]]
[[ $APP_HOST =~ ^[a-zA-Z0-9.-]+$ && $ACR_NAME =~ ^[a-z0-9]+$ ]]
[[ $ACR_HOST == "$ACR_NAME.azurecr.io" ]]

database="$DATA_DIR/route53.sqlite3"
active="$PWD/active.env"
candidate=$(mktemp "$PWD/.candidate.XXXXXX")
old_head=
interrupted=0

compose() {
    local images=$1
    shift
    docker compose --env-file /etc/route53/production.env --env-file "$images" "$@"
}

read_revision() {
    python3 - "$database" <<'PY'
import sqlite3
import sys
from pathlib import Path

with sqlite3.connect(Path(sys.argv[1]).as_uri() + "?mode=ro", uri=True) as db:
    (head,), = db.execute("SELECT version_num FROM alembic_version").fetchall()
    print(head)
PY
}

cleanup() {
    local status=$?
    trap - EXIT
    if (( status != 0 && interrupted )); then
        compose "$candidate" stop backend frontend || true
        if [[ -f $active && -n $old_head && $old_head == "$expected_head" ]] &&
            [[ $(read_revision) == "$old_head" ]]; then
            compose "$active" up -d --wait --wait-timeout 90 || true
        else
            printf '%s\n' "Review the release error and database revision before restarting services." >&2
        fi
    fi
    rm -f -- "$candidate"
    exit "$status"
}
trap cleanup EXIT

if [[ -f $active ]]; then
    previous_tag=$(sed -n 's/^RELEASE_TAG=//p' "$active")
    [[ $(printf '%s\n' "$tag" "$previous_tag" | sort -V | tail -1) == "$tag" ]]
    [[ -s $database ]]
else
    [[ -s $database || -f $DATA_DIR/.allow-first-install ]]
fi

printf 'RELEASE_TAG=%s\nBACKEND_IMAGE=%s/backend@%s\nFRONTEND_IMAGE=%s/frontend@%s\n' \
    "$tag" "$ACR_HOST" "$backend_digest" "$ACR_HOST" "$frontend_digest" > "$candidate"
if [[ -f $active && $tag == "$previous_tag" ]]; then
    cmp -s "$active" "$candidate"
fi
compose "$candidate" config --quiet
az login --identity --allow-no-subscriptions --output none
az acr login --name "$ACR_NAME" --output none
compose "$candidate" pull
compose "$candidate" run --rm --no-deps caddy caddy validate --config /etc/caddy/Caddyfile

interrupted=1
compose "$candidate" stop backend frontend
if [[ -s $database ]]; then
    old_head=$(read_revision)
    mkdir -p backups
    backup=$(mktemp "$PWD/backups/$tag.XXXXXX.sqlite3")
    python3 - "$database" "$backup" <<'PY'
import sqlite3
import sys
from pathlib import Path

with sqlite3.connect(Path(sys.argv[1]).as_uri() + "?mode=ro", uri=True) as source:
    with sqlite3.connect(sys.argv[2]) as backup:
        source.backup(backup)
        if backup.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise SystemExit("SQLite backup failed its integrity check")
        if backup.execute("PRAGMA foreign_key_check").fetchone() is not None:
            raise SystemExit("SQLite backup failed its foreign key check")
PY
fi

compose "$candidate" run --rm --no-deps backend alembic upgrade head
[[ $(read_revision) == "$expected_head" ]]
compose "$candidate" run --rm --no-deps backend alembic check
compose "$candidate" up -d --wait --wait-timeout 90
curl --resolve "$APP_HOST:443:127.0.0.1" --fail --silent --show-error --retry 12 --retry-all-errors --retry-delay 5 --max-time 5 "https://$APP_HOST/health"
curl --resolve "$APP_HOST:443:127.0.0.1" --fail --silent --show-error --max-time 15 "https://$APP_HOST/login" -o /dev/null
curl --resolve "$APP_HOST:443:127.0.0.1" --fail --silent --show-error --max-time 15 "https://$APP_HOST/api/openapi.json" -o /dev/null
if [[ -f $active ]] && ! cmp -s "$active" "$candidate"; then
    cp "$active" previous.env
fi
mv "$candidate" "$active"
rm -f "$DATA_DIR/.allow-first-install"
interrupted=0
printf '\nROUTE53_RELEASE_OK %s %s %s\n' "$tag" "$backend_digest" "$frontend_digest"
