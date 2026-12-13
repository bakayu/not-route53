# Quick Start

Not AWS Route 53 is a hosted-zone and DNS record manager built for the Arcfront take-home assignment. You get a Route 53-style console where you can create zones, edit record sets, and test bulk changes in your own workspace.

## Try the Console

Open the [live console](https://route53.ayuch.dev/) and register a demo account. Use a throwaway password. The app does not connect to your AWS account.

1. Open **Hosted zones** and select a sample zone or create one for `example.net`.
2. Under **Records**, create an A record called `www` with the value `192.0.2.10`. Leave the TTL at 300 seconds.
3. Select the new record and use **Edit record** to change the TTL. Reload the page to see that the change persists.
4. Use **Add another record** in quick create, or define several records in the wizard. Try submitting two identical record sets to see the batch rejected without a partial write.
5. Sign out and sign back in. Your workspace and changes will still be there.

Use **Reset workspace** in the account menu to restore sample data. Reset keeps your account and removes your custom zones and records. **Delete account** removes your account and workspace and requires confirmation and your password.

## What You Can Try

- **Public and private zones:** Create zones, edit metadata and tags, and select a simulated VPC for a private zone.
- **Record management:** Create, edit, filter, and delete records using Simple routing. Default NS and SOA records have deletion protection.
- **Bulk changes:** Create several records together or delete a selection. The whole operation succeeds or rolls back.

The app stores DNS data for the demo. It does not serve DNS traffic, provision VPCs, or call AWS. Health checks and other unfinished sections are marked Coming soon. Bulk requests also have a 4 KiB body limit, so split large batches into smaller requests.

## Import and Export a Zone

Open a hosted zone, then choose **Import zone file** in its Records tab. Load the [sample BIND file](https://github.com/bakayu/not-route53/blob/master/examples/import.example.zone) or paste its contents. The sample uses relative names and works with any zone that has no conflicting records. The preview validates automatically as you edit. Review the normalized records, then choose **Import**.

Imports accept up to 32,768 characters. The preview reports skipped default apex NS and SOA records. A conflict with any other existing record set rejects the whole import. Use **Export zone** to download the current zone, including the defaults, as JSON or BIND. JSON is available for export only.

## Console Settings

Open **Settings** in the console header to switch between light and dark mode. Your browser remembers the selection.

Press `Alt+S` to focus global search, `/` to focus the current table filter, `?` to view keyboard shortcuts, or `Escape` to close help or the details panel. While editing text, use the field's own keyboard controls.
