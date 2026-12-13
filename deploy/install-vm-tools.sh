#!/usr/bin/env bash
set -euo pipefail

# Run as root on Ubuntu 24.04 through Azure Run Command
. /etc/os-release
[[ $ID == ubuntu && $VERSION_CODENAME == noble ]]
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y ca-certificates curl gnupg
install -d -m 0755 /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
curl -fsSL https://packages.microsoft.com/keys/microsoft.asc |
    gpg --batch --yes --dearmor -o /etc/apt/keyrings/route53-microsoft.gpg
chmod 0644 /etc/apt/keyrings/docker.asc /etc/apt/keyrings/route53-microsoft.gpg
architecture=$(dpkg --print-architecture)
cat > /etc/apt/sources.list.d/docker.sources <<SOURCES
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: noble
Components: stable
Architectures: $architecture
Signed-By: /etc/apt/keyrings/docker.asc
SOURCES
cat > /etc/apt/sources.list.d/azure-cli.sources <<SOURCES
Types: deb
URIs: https://packages.microsoft.com/repos/azure-cli/
Suites: noble
Components: main
Architectures: $architecture
Signed-By: /etc/apt/keyrings/route53-microsoft.gpg
SOURCES

apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin azure-cli
systemctl enable --now docker
docker info --format '{{.ServerVersion}}'
docker compose version
az version
printf '%s\n' ROUTE53_VM_TOOLS_OK
