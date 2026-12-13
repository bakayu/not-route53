# Deployment

> [!NOTE]
> This guide describes the deployment strategy I used for the Arcfront take-home project. The steps show how to reproduce it in your own Azure and GitHub accounts.

The console and API run in separate containers on one Azure Linux VM. Caddy serves them at one HTTPS address and FastAPI serves Swagger at `/api/docs`. GitHub Pages hosts this guide.

## Before You Start

- An Azure Linux VM with a static public IP and a working VM Agent
- A DNS name that points to the public IP
- Docker Engine, Compose v2, Azure CLI, curl, and Python 3 on the VM
- A persistent managed disk or directory on the managed OS disk for SQLite
- An Azure CLI session for setup and GitHub admin access for Actions and Pages

Use Azure Cloud Shell or an authenticated terminal for setup. Use Azure Run Command to configure the VM and run releases. Your personal SSH key can stay with you.

## 1. Create the Registry

Pick a globally unique registry name. Use the VM's region and resource group.

```sh
resource_group=YOUR_RESOURCE_GROUP
vm=YOUR_VM_NAME
registry=YOUR_REGISTRY_NAME

location=$(az vm show -g "$resource_group" -n "$vm" --query location -o tsv)
az acr create -g "$resource_group" -n "$registry" --location "$location" --sku Basic --role-assignment-mode rbac
registry_id=$(az acr show -g "$resource_group" -n "$registry" --query id -o tsv)
vm_id=$(az vm show -g "$resource_group" -n "$vm" --query id -o tsv)
az vm identity assign -g "$resource_group" -n "$vm" --identities '[system]' -o none
vm_identity=$(az rest --method get \
  --url "https://management.azure.com${vm_id}?api-version=2024-07-01" \
  --query identity.principalId -o tsv)
az role assignment create --assignee-object-id "$vm_identity" --assignee-principal-type ServicePrincipal --role AcrPull --scope "$registry_id"
```

The VM uses this identity to pull both images. Set up a separate identity for GitHub to publish images. [ACR managed identity setup](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-authentication-managed-identity)

## 2. Prepare the VM

Open inbound ports 80 and 443 in the Azure network security group and in the VM firewall. Point a DNS-only A record at the VM's static public IPv4. Verify both ports are free. Install [Docker Engine with the Compose plugin](https://docs.docker.com/engine/install/) and [Azure CLI](https://learn.microsoft.com/en-us/cli/azure/install-azure-cli) for the VM's distribution.

For a fresh Ubuntu 24.04 VM, run the repository's installer from your local checkout.

```sh
az vm run-command invoke -g "$resource_group" -n "$vm" \
  --command-id RunShellScript --scripts "$(cat deploy/install-vm-tools.sh)" \
  --query 'value[].message' -o tsv
```

Check the versions and look for `ROUTE53_VM_TOOLS_OK` at the end of the output.

Check that the VM identity can log in to ACR. Open Run Command on the VM and run the following in its Linux shell. Replace the registry name with yours. If the role assignment is new, allow time for it to propagate.

```sh
az login --identity --allow-no-subscriptions --output none
az acr login --name YOUR_REGISTRY_NAME --output none
```

Use Run Command or your own admin terminal to prepare storage. For a fresh install, run these commands after confirming the directory is on the managed disk you intend to keep.

```sh
sudo install -d -m 0750 /etc/route53
sudo install -d -m 0750 -o 10001 -g 10001 /srv/route53/data
findmnt -no SOURCE -T /srv/route53/data
sudo touch /srv/route53/data/.route53-storage
sudo touch /srv/route53/data/.allow-first-install
```

Write `/etc/route53/production.env` using the values from [the environment example](https://github.com/bakayu/not-route53/blob/master/deploy/production.env.example). Set `DATA_DEVICE` to the output of `findmnt`. Keep the file root-owned. An existing SQLite database needs a backup and schema review before you use it for the first release. Keep the application database directory and Caddy volumes across releases.

From a local checkout of the release files, send the Compose file, Caddy configuration, and release script to the VM.

```sh
bash deploy/install-vm-files.sh "$resource_group" "$vm"
```

Look for `ROUTE53_VM_FILES_OK` in the output. Re-run this when a reviewed release changes those files. The release checks their file hash before switching images.

## 3. Connect GitHub to Azure

Create GitHub environments named `registry` and `production`. Set up an Azure application identity for each environment, then add an OIDC federated credential with the exact subject, issuer, and audience presented by the workflow. If GitHub includes immutable owner and repository IDs in the subject, include them in the credential. Use the `registry` and `production` environment subjects for their respective identities. Restrict both environments and version tag creation to trusted releases. [GitHub OIDC setup](https://learn.microsoft.com/en-us/azure/developer/github/connect-from-azure-openid-connect)

- **Both environments:** Set Actions variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, and `AZURE_SUBSCRIPTION_ID`.
- **registry:** Set `ACR_NAME`, `ACR_HOST`, and `IMAGE_PLATFORM`. Use `linux/amd64` for x86-64 or `linux/arm64` for ARM64. Grant the registry identity `AcrPush` on the registry and Azure Reader on the registry resource if required for registry discovery.
- **production:** Set `AZURE_RESOURCE_GROUP`, `AZURE_VM`, and `APP_ORIGIN`. Give the deployment identity a custom role with `Microsoft.Compute/virtualMachines/read` and `Microsoft.Compute/virtualMachines/runCommand/action`, assigned at the target VM. Keep production deployment approval enabled where supported.

In GitHub, open **Settings > Pages** and choose **GitHub Actions** as the source. The reviewer site publishes when docs changes reach master. You can also run **Reviewer docs** from the Actions tab.

## 4. Ship a Release or Upgrade

Merge the deployment files into master first. Update the VM files from that revision and confirm that DNS resolves to the VM. Create and push a version tag on the reviewed commit.

```sh
git switch master
git pull --ff-only
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin refs/tags/v1.0.0
```

The Release workflow runs CI, builds and publishes both images, and sends their digests to the VM. The VM pulls the images, briefly stops the app, backs up an existing database, applies migrations, and checks the public routes before recording the release as active. Requests can return 502 during the service restart.

Open the console and run through the [reviewer walkthrough](./quick-start.md). Then check the [API reference](./api.md) and the Pages link from a signed-out browser.

## Recovery After a Failed Release

Look at the Release workflow and the VM's Compose logs. Check the active release in `/opt/route53/active.env`, the previous release in `previous.env`, and any backup in `/opt/route53/backups/`. Check the database revision before restarting an older image.

The release script attempts to restart the active images when a failed deployment interrupted service and the old, current, and target schema revisions match. It does not roll back a successful release or downgrade the database. To ship a fix after a successful release, publish a higher version tag with code compatible with the current database. If a migration changed the revision, review the error and restore service with a compatible release. A backup restore can discard reviewer writes, so review and approve it separately. Copy verified backups off the VM and keep them private.
