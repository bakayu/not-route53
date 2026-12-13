# Introduction

Not AWS Route 53 is my AWS Route 53 clone for the Evaratus internship take-home assignment. Register a demo account to get a private workspace with **4 hosted zones and 17 record sets**. You can create, search, edit, and delete zones and records, then sign back in to see your changes. The app stores them in SQLite. It is independent of AWS and never changes live DNS.

## What you can review

- **Sample data.** Open `example.com` for nine examples alongside the default NS and SOA sets. Two other public zones and one private zone start with just the defaults. [Quick Start](./quick-start.md) lists every record and the mock VPC catalog.
- **Working workflows.** Manage zone descriptions, tags, tiers, and VPC associations. Create Simple routing records with Quick create or the wizard. Try bulk creation and deletion, BIND import, JSON and BIND export, dark mode, and keyboard shortcuts.
- **Simulated services.** The app uses its own accounts, fictional VPCs, and sample name servers. It never calls AWS, provisions infrastructure, resolves DNS queries, or routes traffic. Aliases and additional routing policies are disabled. Health checks, Resolver, Profiles, traffic policies, and domain registration open **Coming soon** pages.

## How to read this guide

1. Start with the [Quick Start](./quick-start.md) for a short review of the live app.
2. Pick a walkthrough from the **Demos** section for step-by-step instructions.
3. Read [How It Works](./architecture.md) for the architecture and database schema. Use [API](./api.md) for the generated contract.
4. Use [Development](./development.md) to run the project locally and [Deployment](./deployment.md) to see how the live app was shipped.

## Open a demo from the app

1. In the [live console](https://route53.ayuch.dev/), sign in and open **Hosted zones**.
2. Click **Info** beside the title or the help icon in the breadcrumb toolbar.
3. Under **More resources**, click the demo link.

<figure>
  <img src="./assets/screenshots/01-how-to-use-demo.png" alt="Open the help sidebar and choose the demo for the current page.">
  <figcaption>Open the help sidebar and choose the demo for the current page.</figcaption>
</figure>

