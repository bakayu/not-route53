"use client";

import { apiReferencePath, useDocumentation } from "@/lib/documentation";
import { disclaimer } from "@/components/branding";
import { readPreference, savePreference } from "@/lib/preferences";
import { useQuery } from "@tanstack/react-query";
import HelpPanel from "@cloudscape-design/components/help-panel";
import { useConsoleSettings } from "./console-settings";
import { ConsoleHeader, type AccountActions } from "./console-header";
import { recordsQuery } from "@/features/dns-records/records";
import BreadcrumbGroup from "@cloudscape-design/components/breadcrumb-group";
import { ConsoleNavigation } from "./console-navigation";

import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import type { FlashbarProps } from "@cloudscape-design/components/flashbar";
import { RecordPanel } from "@/features/dns-records/record-panel";
import { ZoneSplitPanel } from "@/features/hosted-zones/zone-split-panel";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import {
  zoneName,
  zoneQuery,
  zonePath,
  zonesPath,
} from "@/features/hosted-zones/zones";
import { ConsoleFlashbar } from "./console-flashbar";
import styles from "./console-shell.module.css";
import { consoleHome, sections } from "./sections";

// AppLayout prerenders a desktop layout but selects a different tree on mobile.
const AppLayout = dynamic(
  () => import("@cloudscape-design/components/app-layout-toolbar"),
  {
    ssr: false,
    loading: () => (
      <main className={styles.loading}>
        <div role="status">Loading console</div>
      </main>
    ),
  },
);

function panelSize(position: string, fallback: number) {
  const size = Number(readPreference("panel-" + position));
  return Number.isFinite(size) && size > 0 ? size : fallback;
}

export function ConsoleShell({
  children,
  notifications,
  ...account
}: AccountActions & {
  children: ReactNode;
  notifications?: FlashbarProps["items"];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { reviewerGuideUrl, demoUrl } = useDocumentation();
  const zonePage =
    pathname === zonesPath || pathname.startsWith(`${zonesPath}/`);
  const zoneList = pathname === zonesPath;
  const importPage = zonePage && pathname.endsWith("/records/import");
  const formPage =
    zonePage &&
    (pathname.endsWith("/create") || pathname.endsWith("/edit") || importPage);
  const zoneForm =
    formPage && !importPage && !pathname.endsWith("/records/create");
  const recordZoneId = pathname.startsWith(`${zonesPath}/`)
    ? pathname.slice(zonesPath.length + 1).split("/")
    : [];
  const recordZone =
    recordZoneId.length === 1 && recordZoneId[0] !== "create"
      ? recordZoneId[0]
      : undefined;
  const {
    panelOpen,
    setPanelOpen,
    notices,
    dismissNotice,
    helpOpen,
    setHelpOpen,
    recordIds,
    editingRecord,
    setRecordIds,
    setEditingRecord,
  } = useZoneUi();
  const zoneId =
    recordZoneId[0] && recordZoneId[0] !== "create"
      ? recordZoneId[0]
      : undefined;
  const zone = useQuery({
    ...zoneQuery(zoneId ?? ""),
    enabled: false,
    retry: false,
  });
  const records = useQuery({
    ...recordsQuery(recordZone ?? ""),
    enabled: false,
  });
  const selected =
    recordZone && recordIds.length === 1
      ? records.data?.items.find((item) => item.id === recordIds[0])
      : undefined;
  const [position, setPosition] = useState<"side" | "bottom">(() =>
    readPreference("hosted-zone-panel") === "bottom" ? "bottom" : "side",
  );
  const [sizes, setSizes] = useState(() => ({
    side: panelSize("side", 380),
    bottom: panelSize("bottom", 320),
  }));
  function changePosition(next: "side" | "bottom") {
    setPosition(next);
    savePreference("hosted-zone-panel", next);
  }
  const settings = useConsoleSettings();
  const messages: FlashbarProps.MessageDefinition[] = notices.map(
    ({ id, content }) => ({
      id,
      content,
      type: "success",
      ariaRole: "status",
      dismissible: true,
      dismissLabel: "Dismiss notification",
      onDismiss: () => dismissNotice(id),
    }),
  );
  if (notifications) messages.push(...notifications);
  const section = sections.find(
    ({ slug }) => pathname === `${consoleHome.href}/${slug}`,
  );
  let demo = demoUrl(section ? "comingSoon" : "dashboard");
  if (zoneList) demo = demoUrl("zones");
  if (recordZone) demo = demoUrl(editingRecord ? "editRecord" : "records");
  if (zoneForm) demo = demoUrl(zoneId ? "editZone" : "createZone");
  if (formPage && !zoneForm)
    demo = demoUrl(importPage ? "importZone" : "createRecords");

  const breadcrumbs = [{ text: "Route 53", href: consoleHome.href }];
  if (zonePage) {
    breadcrumbs.push({ text: "Hosted zones", href: zonesPath });
    if (zoneId)
      breadcrumbs.push({
        text: zone.data ? zoneName(zone.data.name) : "Hosted zone",
        href: zonePath(zoneId),
      });
    if (pathname.endsWith("/create"))
      breadcrumbs.push({
        text: zoneId ? "Create record" : "Create hosted zone",
        href: pathname,
      });
    if (importPage)
      breadcrumbs.push({ text: "Import zone file", href: pathname });
    if (pathname.endsWith("/edit"))
      breadcrumbs.push({ text: "Edit hosted zone", href: pathname });
    if (selected)
      breadcrumbs.push({
        text: zoneName(selected.name) + " (" + selected.record_type + ")",
        href: pathname,
      });
  } else
    breadcrumbs.push({
      text: section?.label ?? consoleHome.label,
      href: pathname,
    });
  const columns = position === "bottom" ? 3 : 2;

  return (
    <div className={styles.console} data-details-position={position}>
      {settings.dialog}
      <ConsoleHeader
        dark={settings.dark}
        toggleTheme={settings.toggleTheme}
        showShortcuts={settings.showShortcuts}
        {...account}
        position={position}
        changePosition={changePosition}
      />
      <AppLayout
        key={formPage ? "form" : "console"}
        headerSelector="#console-header"
        footerSelector="#console-footer"
        contentType={
          formPage ? "form" : zoneList || recordZone ? "table" : "default"
        }
        maxContentWidth={
          formPage
            ? 1620
            : zoneList || recordZone || pathname === consoleHome.href
              ? 2400
              : 1400
        }
        toolsOpen={helpOpen}
        onToolsChange={({ detail }) => setHelpOpen(detail.open)}
        tools={
          <HelpPanel
            footer={
              <>
                <h3>More resources</h3>
                <ul>
                  <li>
                    <a href={demo} target="_blank" rel="noopener noreferrer">
                      {recordZone && editingRecord
                        ? "Edit a record demo"
                        : "Open this page’s demo"}
                    </a>
                  </li>
                  {recordZone && (
                    <li>
                      <a
                        href={demoUrl("exportZone")}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Export a zone demo
                      </a>
                    </li>
                  )}
                  <li>
                    <a
                      href={reviewerGuideUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Reviewer guide
                    </a>
                  </li>
                  <li>
                    <a
                      href={apiReferencePath}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      API reference
                    </a>
                  </li>
                </ul>
              </>
            }
            header={
              <h2>
                {importPage
                  ? "Import zone file"
                  : zoneForm
                    ? "Hosted zones"
                    : zoneId
                      ? "DNS records"
                      : zoneList
                        ? "Hosted zones"
                        : (section?.label ?? "Route 53 Dashboard")}
              </h2>
            }
          >
            {importPage ? (
              <>
                <p>
                  Browse for a BIND file or paste its contents. The preview
                  checks the file as you edit.
                </p>
                <p>
                  Relative names use the selected zone. Default apex NS and SOA
                  records are skipped, and a conflict blocks the entire import.
                </p>
              </>
            ) : zoneForm ? (
              <>
                <p>
                  Enter a domain name without a protocol or path. The name and
                  zone type cannot be changed after creation.
                </p>
                <h3>Zone type</h3>
                <p>
                  Public zones represent internet-facing domains. Private zones
                  require at least one associated VPC.
                </p>
                <h3>Tier and tags</h3>
                <p>
                  Tier is stored as metadata. Tags help you organize zones using
                  unique keys and optional values.
                </p>
              </>
            ) : zoneId ? (
              <>
                <p>
                  Each record set has one name, type and TTL. Enter multiple
                  values on separate lines.
                </p>
                <h3>Record names</h3>
                <p>
                  Leave the name blank for the zone apex. End a fully qualified
                  name with a dot.
                </p>
                <h3>Record type and value</h3>
                <p>
                  Use A for IPv4, AAAA for IPv6, or CNAME for a single domain
                  target. A CNAME cannot share its name with another record
                  type.
                </p>
                <h3>TTL and routing</h3>
                <p>
                  TTL is the time in seconds a resolver may cache an answer.
                  Simple routing returns the same set of values for every query.
                </p>
                <h3>Default records</h3>
                <p>
                  You can edit the values and TTL of default NS and SOA records.
                  Their names and types are fixed, and they cannot be deleted.
                </p>
              </>
            ) : zoneList ? (
              <>
                <p>
                  Select a hosted zone to see its settings and name servers.
                  Open its name to manage records.
                </p>
                <p>
                  Remove all user-created records before deleting a hosted zone.
                </p>
              </>
            ) : section ? (
              <p>This section is coming soon.</p>
            ) : (
              <>
                <p>
                  Open the hosted zone count to manage your domains and DNS
                  records.
                </p>
                <h3>Notifications</h3>
                <p>
                  Recent changes appear here until you dismiss them, reset your
                  workspace or reload the console.
                </p>
              </>
            )}
          </HelpPanel>
        }
        ariaLabels={{
          tools: "Help panel",
          toolsToggle: "Toggle help",
          toolsClose: "Close help",
          navigation: "Service navigation",
          navigationToggle: "Open service navigation",
          navigationClose: "Close service navigation",
        }}
        breadcrumbs={
          <BreadcrumbGroup
            ariaLabel="Breadcrumbs"
            items={breadcrumbs}
            onFollow={(event) => {
              event.preventDefault();
              if (selected && event.detail.href === pathname) {
                setRecordIds([]);
                setEditingRecord(false);
                return;
              }
              router.push(event.detail.href);
            }}
          />
        }
        navigation={
          <ConsoleNavigation
            activeHref={zonePage ? zonesPath : pathname}
            onNavigate={router.push}
          />
        }
        splitPanel={
          zoneList ? (
            <ZoneSplitPanel columns={columns} />
          ) : recordZone ? (
            <RecordPanel columns={columns} zoneId={recordZone} />
          ) : undefined
        }
        splitPanelOpen={(zoneList || Boolean(recordZone)) && panelOpen}
        onSplitPanelToggle={({ detail }) => setPanelOpen(detail.open)}
        splitPanelSize={sizes[position]}
        onSplitPanelResize={({ detail }) => {
          setSizes((previous) => ({ ...previous, [position]: detail.size }));
          savePreference("panel-" + position, String(detail.size));
        }}
        splitPanelPreferences={{ position }}
        onSplitPanelPreferencesChange={({ detail }) => {
          changePosition(detail.position);
        }}
        notifications={
          messages.length ? <ConsoleFlashbar items={messages} /> : undefined
        }
        content={children}
      />
      <footer id="console-footer" className={styles.footer}>
        <span>{disclaimer}</span>
        <Link href={`${consoleHome.href}#service-status`}>Service status</Link>
      </footer>
    </div>
  );
}
