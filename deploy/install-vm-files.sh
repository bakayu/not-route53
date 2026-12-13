#!/usr/bin/env bash
set -euo pipefail
resource_group=${1:?Azure resource group required}
vm=${2:?Azure VM name required}
cd "$(dirname "$0")/.."

payload=$(mktemp)
trap 'rm -f -- "$payload"' EXIT
{
    printf '%s\n' '#!/bin/bash' 'set -euo pipefail' 'umask 027'
    printf '%s\n' 'install -d -m 0755 /opt/route53 /opt/route53/deploy'
    printf '%s\n' 'exec 9>/opt/route53/release.lock' 'flock -n 9'
    for file in compose.yaml Caddyfile deploy/release.sh; do
        printf 'printf "%%s" "%s" | base64 -d > "/opt/route53/%s.tmp"\n' "$(base64 -w0 "$file")" "$file"
        printf 'mv -f "/opt/route53/%s.tmp" "/opt/route53/%s"\n' "$file" "$file"
    done
    printf '%s\n' 'chmod 0755 /opt/route53/deploy/release.sh' 'echo ROUTE53_VM_FILES_OK'
} > "$payload"

result=$(az vm run-command invoke --resource-group "$resource_group" --name "$vm" \
    --command-id RunShellScript --scripts "$(cat "$payload")" --query 'value[].message' --output tsv)
printf '%s\n' "$result"
grep -Fxq ROUTE53_VM_FILES_OK <<< "$result"
