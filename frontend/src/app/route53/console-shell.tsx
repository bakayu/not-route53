"use client";

import BreadcrumbGroup from "@cloudscape-design/components/breadcrumb-group";
import SideNavigation, {
  type SideNavigationProps,
} from "@cloudscape-design/components/side-navigation";
import TopNavigation from "@cloudscape-design/components/top-navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { ZoneSplitPanel } from "@/features/hosted-zones/zone-split-panel";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { zonesPath } from "@/features/hosted-zones/zones";
import { ConsoleFlashbar } from "./console-flashbar";
import styles from "./console-shell.module.css";
import { consoleHome, sections } from "./sections";

// AppLayout prerenders a desktop layout but selects a different tree on mobile.
const AppLayout = dynamic(
  () => import("@cloudscape-design/components/app-layout"),
  {
    ssr: false,
    loading: () => (
      <main className={styles.loading}>
        <div role="status">Loading console</div>
      </main>
    ),
  },
);

const navigation: SideNavigationProps.Item[] = [
  { type: "link", text: consoleHome.label, href: consoleHome.href },
  { type: "link", text: "Hosted zones", href: zonesPath },
];
for (const group of new Set(sections.map((section) => section.group))) {
  navigation.push({
    type: "section",
    text: group,
    items: sections
      .filter((section) => section.group === group)
      .map((section) => ({
        type: "link",
        text: section.label,
        href: `${consoleHome.href}/${section.slug}`,
      })),
  });
}

export function ConsoleShell({
  children,
  displayName,
  accountBusy,
  onSignOut,
  onReset,
  onDeleteAccount,
  notifications,
}: {
  children: ReactNode;
  displayName: string;
  accountBusy: boolean;
  onSignOut: () => void;
  onReset: () => void;
  onDeleteAccount: () => void;
  notifications?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const zonePage =
    pathname === zonesPath || pathname.startsWith(`${zonesPath}/`);
  const zoneList = pathname === zonesPath;
  const { panelOpen, setPanelOpen, notice, setNotice } = useZoneUi();
  const [position, setPosition] = useState<"side" | "bottom">(() =>
    typeof window !== "undefined" &&
    localStorage.getItem("hosted-zone-panel") === "bottom"
      ? "bottom"
      : "side",
  );
  const section = sections.find(
    ({ slug }) => pathname === `${consoleHome.href}/${slug}`,
  );
  const breadcrumbs = [
    { text: "Route 53", href: consoleHome.href },
    ...(zonePage
      ? [
          { text: "Hosted zones", href: zonesPath },
          ...(zoneList
            ? []
            : [
                {
                  text: pathname.endsWith("/create")
                    ? "Create hosted zone"
                    : pathname.endsWith("/edit")
                      ? "Edit hosted zone"
                      : "Details",
                  href: pathname,
                },
              ]),
        ]
      : [{ text: section?.label ?? consoleHome.label, href: pathname }]),
  ];

  return (
    <>
      <header id="console-header" className={styles.header}>
        <TopNavigation
          identity={{
            title: "Route 53",
            href: consoleHome.href,
            onFollow: (event) => {
              event.preventDefault();
              router.push(consoleHome.href);
            },
          }}
          utilities={[
            {
              type: "menu-dropdown",
              text: "Global",
              ariaLabel: "Region: Global",
              description: "Region",
              items: [
                { id: "global", text: "Global (current)", disabled: true },
                { id: "us-east-1", text: "N. Virginia", disabled: true },
                { id: "eu-west-1", text: "Ireland", disabled: true },
                { id: "ap-south-1", text: "Mumbai", disabled: true },
              ],
            },
            {
              type: "menu-dropdown",
              text: displayName,
              ariaLabel: "Account",
              items: [
                { id: "reset", text: "Reset workspace", disabled: accountBusy },
                { id: "sign-out", text: "Sign out", disabled: accountBusy },
                {
                  id: "delete-account",
                  text: "Delete account",
                  disabled: accountBusy,
                },
              ],
              onItemClick: ({ detail }) => {
                if (detail.id === "reset") onReset();
                if (detail.id === "sign-out") onSignOut();
                if (detail.id === "delete-account") onDeleteAccount();
              },
            },
          ]}
          i18nStrings={{
            overflowMenuTriggerText: "More",
            overflowMenuTitleText: "Console controls",
            overflowMenuBackIconAriaLabel: "Back",
            overflowMenuDismissIconAriaLabel: "Close",
          }}
        />
      </header>
      <AppLayout
        headerSelector="#console-header"
        footerSelector="#console-footer"
        maxContentWidth={1200}
        toolsHide
        ariaLabels={{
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
              router.push(event.detail.href);
            }}
          />
        }
        navigation={
          <SideNavigation
            items={navigation}
            activeHref={zonePage ? zonesPath : pathname}
            onFollow={(event) => {
              event.preventDefault();
              router.push(event.detail.href);
            }}
          />
        }
        splitPanel={zoneList ? <ZoneSplitPanel /> : undefined}
        splitPanelOpen={zoneList && panelOpen}
        onSplitPanelToggle={({ detail }) => setPanelOpen(detail.open)}
        splitPanelPreferences={{ position }}
        onSplitPanelPreferencesChange={({ detail }) => {
          setPosition(detail.position);
          localStorage.setItem("hosted-zone-panel", detail.position);
        }}
        notifications={
          notice ? (
            <SpaceBetween size="xs">
              {notifications}
              <ConsoleFlashbar
                items={[
                  {
                    id: "zone-change",
                    type: "success",
                    content: notice,
                    dismissible: true,
                    dismissLabel: "Dismiss hosted zone notification",
                    onDismiss: () => setNotice(""),
                  },
                ]}
              />
            </SpaceBetween>
          ) : (
            notifications
          )
        }
        content={children}
      />
      <footer id="console-footer" className={styles.footer}>
        <Link href={`${consoleHome.href}#service-status`}>Service status</Link>
      </footer>
    </>
  );
}
