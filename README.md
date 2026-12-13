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
