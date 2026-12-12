# UI/UX Reference Notes

This directory documents the visual structure and interaction patterns of the AWS Route 53 console used as references the clone. Screenshots are design references, not application assets or seed data. The clone does not connect to AWS or provide actual DNS service.

**Reading guide:** “Observed” describes the captured UI or manually observed interactions. “Clone scope” describes intended behavior and deliberate simplifications planned to be implemented in the clone. Where behavior was not captured, the proposed behavior is identified separately. Filenames below refer to the reference collection; privacy-sensitive screenshots have been redacted.

> [!NOTE]
> Screenshots are to be used for component placement, hierarchy and styling, and these notes for observed interactions and intended scope. A screenshot of an AWS feature does not imply that its underlying infrastructure is in scope.

## 1. Global console and visual language

**References:** `00-global/`, `05-dark-theme/`

### Observed

- The console has a global top bar, service navigation, breadcrumbs, main content area and footer. The sidebar groups Route 53 resources and related services; the active destination is highlighted.
- The global bar exposes account, region, settings, notifications and support controls. Route 53 uses a global context for relevant resources; region selection also appears where a resource requires it.
- Light mode uses neutral dark primary buttons, blue selection/focus accents, compact tables, white content surfaces and pale gray surrounding areas. Dark mode changes the entire console, including forms, tables and panels.
- Resource pages use consistent heading/action rows, inline help links, status indicators and contextual panels.

### Clone scope

- Reuse a shared Cloudscape console shell and navigation. Match the captured visual style.
- Provide an explicitly labelled demo login/logout and an independently seeded, resettable workspace. Mock account, IAM, region and VPC information with fictitious data.
- Dashboard, Traffic Policies, Resolver and Profiles may remain placeholders. Health Checks may remain a placeholder until the core and bonus requirements are complete. Other AWS services and CloudShell are not implemented.
- Preserve navigation structure and recognizable visual affordances. Unsupported actions must be disabled or clearly identified, not silently succeed.

## 2. Hosted zones: list and selection

**References:** `01-hosted-zones/00-hz-dashboard.png` through `04-hz-sidebar-at-bottom-and-two-records-selected-with-manage-tier-dropdown-active.png`.

### Observed

- The list includes Hosted zone name, Tier, Type, Created by, Record count, Description and Hosted zone ID. Controls include refresh, search by property or value, pagination, table preferences, View details, Edit, Manage tier, Delete and Create hosted zone.
- Clicking View details navigates to the selected zone's details page; Edit opens a form similar to creation.
- The split panel may be placed at the side (right in captured desktop screenshots) or bottom via its preferences dialog. It can be resized or collapsed.
- Single selection displays resource details, including zone metadata and name servers where present. Zero or multiple selections show a selection count rather than one resource's details.

| Selection | View details / Edit / Delete | Manage tier             | Panel content when open     |
| --------- | ---------------------------- | ----------------------- | --------------------------- |
| None      | Disabled                     | Disabled                | Zero-selection message      |
| One       | Enabled                      | Available when eligible | Hosted zone details         |
| Multiple  | Disabled                     | Available when eligible | `{n} hosted zones selected` |

### Clone scope

- Implement search, filtering, sorting for applicable columns, pagination, selection and refresh; derive counts from actual data.
- Keep selection, enabled actions and split-panel content synchronized. Clear deleted/stale selections. Avoid hidden destructive selections across filters/pages.
- Persist panel placement and table preferences locally where practical. Reuse Cloudscape split-panel and collection primitives.
- Tier configuration is a lightweight fidelity enhancement: if supported, persist tier metadata only, including batch changes for eligible zones. No real tier billing or Advanced-tier infrastructure.

## 3. Hosted zones: create, edit and delete

**References:** `01-hosted-zones/05-hz-creation-page.png`, `06-hz-creation-page-extra-when-private.png`, `07-hz-edit-page-when-private.png`; `02-zone-details/08-zd-manage-tags.png`.

### Observed

- Create page includes domain name, optional description, Public/Private type cards, Standard/Advanced tier cards, tags and Cancel/Create actions.
- Private selection reveals VPC association controls (region and VPC, add/remove rows) and a public DNS fallback option. Public zones do not expose private VPC configuration.
- Edit page displays existing zone name, ID, type and record count as resource information; description and private VPC associations are editable. Tags are available through the management/edit flow.

### Clone scope

- Domain name and zone type remain immutable after creation. Private zones require valid associations from a mock region/VPC catalog; public zones cannot carry private VPC associations.
- Keep tier/tags lightweight if implemented. Validate input both in the form and at the API boundary.
- Generate default NS/SOA records as part of the DNS record feature. Protect the zone's system defaults from deletion; allow removal of ordinary user-managed records, including delegation NS records.
- Require confirmation before zone deletion; reject deletion while non-default records remain. The workspace reset is a separate, workspace-scoped operation.
- Proposed navigation: successful create/edit returns to zone details; successful delete returns to the list. Cancel does not mutate data. Exact create/edit redirect behaviour and zone deletion dialog layout were not fully captured.

## 4. Zone details and DNS record table

**References:** `02-zone-details/01-zd-dnsrecord-selected-side-panel.png`, `11-zd-search-and-filters.png`; `05-dark-theme/03-dark-theme-hz-details.png`.

### Observed

- Zone details have a domain heading, tier/type indicators, resource actions, a collapsible details section and tabs.
- Public-zone tabs captured: Records, Accelerated recovery, DNSSEC signing, Change guardrails, Change history, Record protections and Hosted zone tags. The private-zone reference shows a reduced set; preserve the distinction.
- The Records table includes record name, type, routing policy, differentiator, alias, value/route traffic to, TTL and health/protection-related columns. Search supports property/value filters and separate selectors for Type, Routing policy and Alias.
- Selecting one record opens the Record details panel with resource attributes and an Edit record action. Zero/multiple selections display the corresponding count when the panel is open. Manage tier is a hosted-zone action, not a record-table action.

### Clone scope

- Full CRUD for DNS record sets within an owned zone. A record set may contain multiple values.
- Required types: A, AAAA, CNAME, TXT, MX, NS, PTR, SRV and CAA. SOA is supported internally for zone defaults and compatible import/export.
- Match column ordering and controls from references. Use meaningful values or dashes for unsupported metadata.
- Keep advanced tabs recognizable but clearly unavailable or static; no DNSSEC, guardrails, change-history engine, accelerated recovery or general record-protection subsystem. `02-zone-details/02-*` through `06-*` and `10-*` are appearance references only.
- Query logging (`02-zone-details/09-zd-configure-logging.png`) is optional lightweight mock log-group association; no actual CloudWatch permissions or log generation. Tags are optional lightweight metadata.

## 5. DNS record creation

**References:** `03-record-creation/01-quick-create-record.png` through `06-wizard-configure-record-route-traffic-dropdown.png`.

### Quick create - observed

- Numbered record configuration blocks contain name (with zone suffix), record type, Alias toggle, multiline Value, TTL in seconds and shortcuts, routing policy and record protection option.
- Add another record adds another configuration block; blocks can be removed. Cancel/Create records actions appear below the form.
- The View existing records section expands to display the current records table without leaving creation.
- Fields/help vary according to record type, routing policy and alias configuration.

### Guided wizard - observed

- The wizard has **two steps**: Choose routing policy, then Configure records.
- Policy choices appear as cards. Simple routing configuration opens a Define simple record modal with name, type, Value/Route traffic to, value and TTL controls.
- The route-traffic dropdown includes literal values and AWS alias targets. The wizard can switch to quick create.

### Clone scope

- Simple routing is the only functional policy in both quick create and wizard. Other policy options may be visible but disabled/labelled unsupported. AWS alias targets and record protection are unsupported unless explicitly added later.
- Use one shared record draft, type-specific input help, validation rules and API contract across create, wizard and edit. Blank/apex name handling, multiple values and TTL shortcuts should be consistent.
- Validate IPv4/IPv6, domain targets, TXT, MX, NS, PTR, SRV and CAA according to their record syntax. Preserve meaningful value casing/quoting. Enforce record-set uniqueness and CNAME conflicts on the backend.
- Initial delivery supports one record; bulk create activates multiple numbered blocks and atomic submission. Preserve valid draft input after failure. Existing-records view is read-only.

## 6. Record editing, deletion and operation feedback

**References:** `02-zone-details/01-zd-dnsrecord-selected-side-panel.png`, `03-record-creation/09-record-creation-notification.png`, `10-record-deletion-dialog.png`, `11-record-deleted-notification.png`.

- **Observed:** A single selection exposes Edit record; record editing uses contextual resource information. There is no dedicated edit-form screenshot in this collection, so match the observed interaction and reuse the creation fields. Exact identity-field editability is not established by the screenshots.
- **Proposed:** Keep name/type immutable unless verified otherwise; support editing appropriate mutable fields such as value and TTL. Cancel without saving; preserve form input on error. Use the same backend validation as creation.
- **Observed:** Record deletion opens a confirmation modal containing selected record information, with Cancel/Delete. The captured UI displays operation feedback after creation and deletion.
- **Clone scope:** Confirm every destructive operation (zones, records and health checks if implemented). Support atomic multi-record deletion as a bulk bonus; no partial success when protected or invalid records are selected. Clear stale selection and refresh counts after success.
- A local saved-state notification should be sent.

## 7. Import, export and bulk operations: bonuses

**References:** `03-record-creation/07-import-zone-file.png`, `08-import-zone-file-record-preview-settings.png`, `02-bulk-create-and-record-type-dropdown-active.png`, `10-record-deletion-dialog.png`.

- **Observed:** Import zone file page includes a multiline zone-file input, a record preview table, property search, table preferences and Cancel/Import actions. The preview shows record name, type, value/route traffic to and TTL.
- **Clone scope:** Support BIND input and a read-only preview with actionable validation diagnostics. Validate again when committing; commit atomically or reject the complete import. Preserve system defaults and explain duplicate/conflict handling.
- Provide JSON and BIND zone exports using AWS-style actions. Export and any extra JSON import UI are clone-specific proposals, not a captured AWS workflow. Use only synthetic example files in the repository.
- Bulk create and multi-selection deletion are the main bulk operations.

## 8. Notification manager and shared UI states

**References:** `02-zone-details/12-zone-deletion-notification-and-notification-manager.png`, `06-misc/01-notifications-clubbed.png`, `02-notifications-expanded.png`.

### Observed

- Resource mutations produce visible success notifications above the page content.
- Multiple notifications are grouped into a manager with expand/collapse controls and counts. Notifications can be dismissed; when only one remains, the grouping manager disappears.
- This operation feedback is distinct from the global AWS account-events notification dropdown.

### Clone scope

- Use Cloudscape Flashbar/stacked notifications where supported. Keep operation messages across console navigation, with individual dismiss and appropriate success/error types. Clear workspace-specific messages on logout/reset. Persistence across full browser reload is not required.
- Distinguish initial loading, background refresh, no resources, no matching results, API errors and not-found states. Use native Cloudscape loading indicators or layout-matched skeletons; never add artificial loading delays.
- Disable pending submissions, prevent duplicate requests, keep form drafts on errors, show inline field validation, and use confirmation dialogs for destructive operations.
- Maintain keyboard navigation, accessible labels and focus, including modals and split panels. Handle session expiry, stale selections and workspace reset without exposing previous workspace data.

## 9. Dark mode and keyboard shortcuts: bonuses

**References:** `00-global/08-dashboard-cloud-console-and-settings-bar-active.png`, `05-dark-theme/`.

- Match captured light and dark console themes across navigation, tables, forms, notifications and contextual panels.
- Keyboard shortcuts: A small documented set of useful actions; avoiding conflicts with browser shortcuts, editable fields and modal focus.

## 10. Health checks: deferred stretch goal

**References:** `04-health-checks/`, `05-dark-theme/04-dark-theme-health-check.png`, `05-dark-theme/05-dark-theme-hc-details-chart.png`.

- **Observed:** AWS provides a health-check resource table, preferences, creation form, details/status page, metrics and a deletion modal that requires typing a confirmation word. Advanced configuration and several resource types appear in the reference UI.
- **Current clone scope:** Keep Health Checks accessible as a placeholder until the core application and official bonuses are verified. If implemented, limit creation to public endpoint IP/domain inputs. Drop all advanced configuration, calculated checks, CloudWatch alarm checks, private endpoints and distributed monitoring.
