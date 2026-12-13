# Quick Start

Open the [live console](https://route53.ayuch.dev/) and [create a demo account](./demo-account.md#register). Choose a new username and a password you use nowhere else. Each account owns a separate workspace. You can return to it from another browser with the same credentials.

## Try a change

1. Open **Hosted zones** and choose `example.org`. It starts with only two default record sets.
2. Choose **Create record**. [Create an A record](./demo-records.md#create-records) named `www` with the value `192.0.2.10` and a TTL of 300 seconds.
3. Select `www.example.org`, choose **Edit record**, change the TTL to 600, and save.
4. Sign out and sign back in. Filter the records by `www` and verify that the TTL is still 600.
5. Delete the record to return the zone to its original two sets.

To start over, open the account menu and choose **Reset workspace**. This removes your custom zones and records and restores the sample data. Your account and active sessions stay in place.

## What comes with your workspace

Registration and reset create **4 Standard zones and 17 record sets**. All four start without tags. Signing in again preserves your edits.

| Hosted zone | Type | Record sets | Starting configuration |
| --- | --- | ---: | --- |
| `example.com` | Public | 11 | Description “Primary site” and nine extra records |
| `example.org` | Public | 2 | Default records only |
| `preview.example.net` | Public | 2 | Default records only |
| `internal.example.com` | Private | 2 | Associated with East network in `us-east-1` |

Every zone, including a new one you create, gets two fictional records at its root. The NS set contains two values and counts as one record set.

| Type | TTL in seconds | Values |
| --- | ---: | --- |
| NS | 172800 | `ns1.example.net.` and `ns2.example.net.` |
| SOA | 900 | `ns1.example.net. hostmaster.example.net. 1 7200 900 1209600 86400` |

### Extra records in example.com

These nine sets each have a TTL of 300 seconds. Names in the first column are relative to `example.com`. The `@` symbol means the zone root.

| Name | Type | Value |
| --- | --- | --- |
| `www` | A | `192.0.2.10` |
| `www` | AAAA | `2001:db8::10` |
| `preview` | CNAME | `www.example.com.` |
| `@` | MX | `10 mail.example.com.` |
| `dev` | NS | `ns1.example.net.` |
| `reverse-demo` | PTR | `www.example.com.` |
| `_sip._tcp` | SRV | `10 5 5060 sip.example.com.` |
| `@` | CAA | `0 issue "example.net"` |
| `@` | TXT | `"Example workspace"` |

### Mock VPC catalog

Private zones use four fixed choices. East network and East applications are in `us-east-1`, Europe network is in `eu-west-1`, and Mumbai network is in `ap-south-1`. The selected associations persist in SQLite. They have no effect on real networks.

## What else to try

- [Hosted zones](./demo-zones.md) covers public and private zones, search, editing, and deletion. Try saving a description, tier, or tag and reloading the page.
- [DNS records](./demo-records.md) covers Simple routing, filtering, Quick create, the wizard, and bulk changes. Try submitting a duplicate in a batch to see the entire batch rejected.
- [Zone import and export](./demo-transfer.md) covers BIND preview and import, plus JSON and BIND downloads.
- [Console settings](./demo-console.md#console-settings) covers dark mode, keyboard shortcuts, and panel placement.

The assignment covers console workflows. The app never calls AWS or serves DNS. Tier selection saves metadata without enabling AWS services or billing. Aliases, additional routing policies, and record protection controls are disabled. Health checks, Resolver, Profiles, traffic policies, and domain registration are placeholder pages.
