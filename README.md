# Not AWS Route 53

This is not AWS Route 53, but it looks and feels like it.

> [!NOTE]
> This repository/project is my submission to Arcfront's take-home assignment: AWS Route53 Clone

[Live demo](https://route53.ayuch.dev/) · [Reviewer guide](https://bakayu.github.io/not-route53/) · [Interactive API reference](https://route53.ayuch.dev/api/docs)

## What to expect

**Getting in.** Create a demo account with a unique password (NOTE: Do not use your real AWS credentials). Each account gets a separate workspace. Changes persist across sign-outs and devices.

**Seeded data.** Each new workspace has **4 zones and 17 record sets**. Start with `example.com` for 11 sets, including A, AAAA, CNAME, MX, NS, PTR, SRV, CAA, TXT, and SOA. The other public zones, `example.org` and `preview.example.net`, and the private zone, `internal.example.com`, each have the default NS and SOA sets. **Reset workspace** restores this starting state and removes your changes.

**Working features.** Create, search, filter, edit, and delete zones and records. Try private zone associations, tags, tier changes, Simple routing, Quick create, and the wizard. The five bonuses are bulk operations, BIND import, JSON and BIND export, dark mode, and keyboard shortcuts.

**Mocked and out of scope.** The VPC catalog, name servers, and DNS values are fictional. The app saves associations and tier choices in SQLite. It makes no AWS calls, provisions no infrastructure, and serves no DNS traffic. Health checks, Resolver, Profiles, traffic policies, and domain registration are placeholders. Aliases and routing policies beyond Simple are disabled.

## Where to look

- [Quick Start](https://bakayu.github.io/not-route53/quick-start.html) lists every sample record and walks through a persistent change. Open **Info** in the app for a demo of the current page.
- [How It Works](https://bakayu.github.io/not-route53/architecture.html) covers the architecture, database schema, and transaction boundaries.
- [API overview](https://bakayu.github.io/not-route53/api.html) explains the endpoints and how to try them with your demo session.
- [Development](https://bakayu.github.io/not-route53/development.html) covers local setup, tests, and contract generation.
- [Deployment](https://bakayu.github.io/not-route53/deployment.html) explains the Azure VM and release workflow.

## How It Works

This chapter is also available in the [hosted reviewer guide](https://bakayu.github.io/not-route53/architecture.html).

### TL;DR

Next.js renders the console with React and Cloudscape. TanStack Query manages server data in the browser. FastAPI defines the API contract, validates requests, and resolves each user's workspace from a session cookie. SQLModel maps the data to SQLite, and Alembic manages schema changes.

Each account gets one persistent workspace. Creating a zone adds its default NS and SOA records. A batch of changes either succeeds in full or leaves the zone as it was. The entire workflow runs inside the app. Saving a record has no effect on public DNS.

### Architecture

The browser talks to a single origin. In production, Caddy routes requests by path to two application containers on the same Azure VM.

Next.js serves the pages and JavaScript. Once the console loads, the browser calls FastAPI directly through the same origin. This keeps session cookies and API requests on the same hostname. During development, Next.js forwards the API paths to FastAPI on port 8000.

The reviewer guide runs separately on GitHub Pages or a local mdBook server. Help links point to fixed chapters and headings. The guide receives no workspace or record IDs.

### Where the code lives

| Responsibility | Starting point | What happens there |
| --- | --- | --- |
| Routes and layout | `frontend/src/app/` | Pages select the current workflow. The console shell owns navigation, breadcrumbs, help, and panel placement. |
| Zone and record workflows | `frontend/src/features/` | Feature components handle drafts, selections, filters, and mutations. Shared fields keep create and edit behavior consistent. |
| HTTP client | `frontend/src/lib/api/client.ts` | The typed client sends same-origin requests and turns HTTP and network failures into errors the UI can display. |
| HTTP boundary | `backend/app/routers/` and `backend/app/schemas/` | FastAPI validates the request shape and maps application errors to HTTP responses. |
| Business rules | `backend/app/services/` | Services resolve ownership, validate changes, and decide which operations must commit together. |
| Persistence | `backend/app/repositories/`, `backend/app/models/`, and `backend/app/database.py` | Repositories query workspace data. Models define the tables. Each request gets a database session. |

### Follow a record from the form to SQLite

Suppose you add two A records to `example.net`, one for `www` and another for `api`. Quick create submits the drafts together to `POST /api/hosted-zones/{zone_id}/records/bulk-create`.

The diagram follows that request after Caddy forwards it to FastAPI. Solid arrows show calls and dashed arrows show responses. The loop checks each draft. The two branches show when SQLite commits the batch and when it rolls it back.

[![Sequence diagram showing the console submitting drafts, FastAPI checking access, and SQLite committing or rolling back the batch](doc/src/assets/record-creation.svg)](doc/src/assets/record-creation.svg)

[Open the diagram at full size](doc/src/assets/record-creation.svg)

1. **Prepare the draft.** React keeps unsaved fields in the form. Quick create and the wizard both turn the draft into the request shape defined by FastAPI.
2. **Submit the change.** The browser sends the zone ID in the URL and the record fields in the body. Both the single-record and bulk-create routes call `create_records` in `services/dns_records.py`.
3. **Check ownership.** Inside a write transaction, the service resolves the session and looks up the zone in that workspace. A missing zone and a zone owned by another user both return HTTP 404.
4. **Validate and save.** The service resolves the name to `www.example.net.`, checks the IPv4 value, and looks for conflicts at that name. It writes the new record set and commits after the entire request passes.
5. **Refresh the console.** The `refreshRecords` helper invalidates the record list, zone details, and hosted zone list. TanStack Query refreshes active views, including the record count shown outside the Records tab.

#### How names and values are checked

The API resolves record names relative to the zone. A trailing dot marks an absolute name. In the `example.net` zone, these inputs have different meanings.

| Name sent to the API | Result |
| --- | --- |
| Blank or `@` | The zone root, `example.net.` |
| `WWW` or `www.example.net.` | Both normalize to `www.example.net.` |
| `www.example.net` | A relative name, stored as `www.example.net.example.net.` |
| `www.example.org.` | Rejected because the name falls outside the zone |

The zone boundary applies to the record name. A CNAME target can point outside the zone. A CNAME must have one target, cannot share its name with another record type, and cannot sit at the zone root.

The server uses dnspython to parse values according to their record type. It compares their binary representations to catch duplicates. For example, two different spellings of the same IPv6 address count as one address and trigger a duplicate-value error.

#### What happens if one record fails?

Try creating two A record sets with the same name in one batch. The service flushes the first insert so the second check can see it. A flush sends the change to SQLite while the transaction is still open. The duplicate triggers a conflict, and the transaction rolls back the first insert too. The conflict response identifies the offending draft.

For invalid values, the API also sends a field path. If the first value of the second draft is invalid, the path is `["body", 1, "values", 0]`. The indexes are zero-based. The editor can use that path to point to the input the user needs to fix.

BIND import uses the same write path. The live preview parses the text and checks it against a snapshot of the zone. Import sends the original text again and repeats validation. If another session added a conflicting record after the preview, the final write still checks the current zone before committing.

### Database schema

The workspace is the ownership boundary. A record belongs to a zone, and the zone identifies the workspace. The API follows that relationship when it reads or modifies a record.

| Table | Relationship and constraints |
| --- | --- |
| `users` | One row per account with a unique normalized username, Argon2id password hash, and creation time. |
| `workspaces` | A unique `user_id` links the workspace to its owner. Registration creates both in one transaction. |
| `sessions` | Many sessions can point to one workspace. The token digest is the primary key. Each session has its own expiry. |
| `hosted_zones` | Each zone has a workspace ID, name, description, public or private type, tier, and JSON tags. |
| `zone_vpc_associations` | The pair `(zone_id, vpc_id)` uniquely identifies a simulated VPC association. |
| `dns_record_sets` | The combination `(zone_id, name, record_type)` is unique. A row stores one TTL, a JSON list of values, and a flag for default records. |

For Simple routing, several addresses at the same name and type share one TTL. To add a second address to `www.example.net.`, edit the existing A record set and add another value. A separate AAAA record at that name can have its own TTL.

### Transactions and storage

SQLite fits the single-VM deployment and keeps each batch in one local transaction. WAL mode lets readers use a consistent snapshot while a writer works. SQLite still allows one writer at a time. The backend uses `BEGIN IMMEDIATE` to reserve the writer before checking ownership and conflicts, with a bounded wait when the database is busy.

Each workspace can hold 30 zones. Each zone can hold 500 record sets, including the default NS and SOA sets. Adding another value to an existing set keeps the record count the same.

Every connection enables foreign keys. The service requires users to remove custom records before deleting a zone. Once that check passes, SQLite removes the remaining default record sets and VPC associations with the zone. Alembic applies schema changes during a release. The database stays on the VM's persistent disk across container replacements.

#### Which API operations commit together?

**Atomic write** means SQLite commits all changes in the request together or rolls them all back. A **read snapshot** uses an explicit `BEGIN` so several queries see the same version of the data. **Ordinary reads** use the request's database session without an explicit snapshot across queries.

For brevity, `Z` stands for `/api/hosted-zones/{zone_id}` and `R` for `Z/records`.

| API operation | Database boundary | What it covers |
| --- | --- | --- |
| `POST /api/auth/register` | Atomic write | Create the account, workspace, sample zones and records, and first session. Password hashing happens beforehand. |
| `POST /api/auth/login` | Read, then atomic write | Verify credentials before reserving the writer. Recheck the account, prune expired sessions, replace the browser's current session if present, and issue a new one. |
| `POST /api/auth/logout` | Atomic write | Revoke the current session if it exists. |
| `DELETE /api/auth/account` | Atomic write | Check the current password and delete the account, workspace, sessions, and owned resources. |
| `POST /api/workspace/reset` | Atomic write | Check the cooldown, update the reset time, and replace the workspace's zones and records with sample data. |
| `POST /api/hosted-zones` | Atomic write | Create the zone, its VPC associations, and default NS and SOA sets. |
| `PATCH Z` | Atomic write | Apply the submitted description, tier, tags, and VPC changes together. |
| `DELETE Z` | Atomic write | Check for custom records, then delete the zone and its remaining children. |
| `POST R`, `PATCH R/{record_id}`, `DELETE R/{record_id}` | Atomic write per request | Check ownership and record rules, then create, edit, or remove one set. |
| `POST R/bulk-create`, `POST R/bulk-delete` | Atomic write per batch | One rejected item rolls back the entire batch. |
| `POST Z/import` | Read snapshot, then atomic write | Parse and validate against the snapshot. Recheck conflicts and create all eligible sets together. A file containing only skipped defaults needs no write. |
| `GET /api/hosted-zones`, `GET Z`, `GET R` | Read snapshot | Read the zone list, zone details, or record list consistently within each request. |
| `POST Z/import/preview`, `GET Z/export` | Read snapshot | Read the zone and its records together. Parsing and file formatting happen in memory after the snapshot closes. |
| `GET /api/auth/me`, `GET /api/mock/vpcs`, `GET R/{record_id}`, `GET /health` | Ordinary reads | Look up the session, authorize access to the simulated VPC catalog, fetch one record, or check SQLite availability. |

**The transaction ends at the database.** Cookie updates, browser cache refreshes, and file downloads happen separately. If the connection drops after a save, reload the zone before retrying. The database may already contain the change.

### Sessions and browser state

On sign-in, the server issues a random token in an HttpOnly cookie and stores its SHA-256 digest. Production cookies require HTTPS. The API also checks the origin of write requests. A session expires after seven days.

| Action | Effect |
| --- | --- |
| Sign out or let a session expire | The current session loses access. Signing in again opens the same workspace. |
| Sign in on another device | A separate session accesses the same zones and records. |
| Reset workspace | The app restores the sample data and keeps the account, workspace identity, and active sessions. |
| Delete account | After password and confirmation checks, the app removes the account, workspace, sessions, and owned data together. |

TanStack Query keeps server responses in memory. The console clears protected data when the identity changes. React owns temporary form and selection state. Browser storage holds preferences such as theme, table columns, and panel placement.

### API contract

FastAPI's request and response models generate the OpenAPI schema. The repository stores that schema in `contracts/openapi.json`. The frontend generates `frontend/src/lib/api/generated.d.ts` from it and uses those types with `openapi-fetch` and `openapi-react-query`.

The server validates incoming data at runtime. Errors include a code, a message, and optional field details so the form can point to the affected input.

See the [API guide](https://bakayu.github.io/not-route53/api.html) for requests you can try, [Development](https://bakayu.github.io/not-route53/development.html) for contract generation and tests, and [Deployment](https://bakayu.github.io/not-route53/deployment.html) for releases and recovery.
