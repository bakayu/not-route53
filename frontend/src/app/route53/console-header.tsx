import { AwsLogo } from "@/components/branding";
import Button from "@cloudscape-design/components/button";
import TopNavigation from "@cloudscape-design/components/top-navigation";
import ButtonDropdown from "@cloudscape-design/components/button-dropdown";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { zonesPath } from "@/features/hosted-zones/zones";
import { consoleHome, sections } from "./sections";
import { ConsoleSearch } from "./console-search";
import styles from "./console-shell.module.css";

export type AccountActions = {
  displayName: string;
  accountBusy: boolean;
  onSignOut: () => void;
  onReset: () => void;
  onDeleteAccount: () => void;
};

export function ConsoleHeader({
  displayName,
  accountBusy,
  onSignOut,
  onReset,
  onDeleteAccount,
  position,
  changePosition,
  dark,
  toggleTheme,
  showShortcuts,
}: AccountActions & {
  dark: boolean;
  toggleTheme: () => void;
  showShortcuts: () => void;
  position: "side" | "bottom";
  changePosition: (position: "side" | "bottom") => void;
}) {
  const router = useRouter();
  const { helpOpen, setHelpOpen } = useZoneUi();
  return (
    <header id="console-header" className={styles.header}>
      <Link
        aria-label="Route 53 home"
        className={styles.identity}
        href={consoleHome.href}
      >
        <AwsLogo width={36} />
      </Link>
      <span className={styles.placeholder}>
        <Button
          variant="icon"
          iconName="gen-ai"
          disabled
          ariaLabel="AI assistant unavailable"
        />
      </span>
      <ButtonDropdown
        ariaLabel="Services"
        variant="icon"
        iconSvg={
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <g className={styles.servicesGrid}>
              {[0, 6, 12].map((y) => (
                <path
                  key={y}
                  d={`M0 ${y}h4v4H0z M6 ${y}h4v4H6z M12 ${y}h4v4h-4z`}
                />
              ))}
            </g>
          </svg>
        }
        items={[
          { id: consoleHome.href, text: consoleHome.label },
          { id: zonesPath, text: "Hosted zones" },
          ...sections.map(({ slug, label }) => ({
            id: consoleHome.href + "/" + slug,
            text: label,
          })),
        ]}
        onItemClick={({ detail }) => router.push(detail.id)}
      />
      <div className={styles.search}>
        <ConsoleSearch />
        <kbd aria-hidden="true" className={styles.searchShortcut}>
          [Alt+S]
        </kbd>
      </div>
      <div className={styles.utilities}>
        <TopNavigation
          visualContext="none"
          utilities={[
            {
              type: "button",
              iconName: "notification",
              ariaLabel: "Workspace notifications",
              onClick: () => router.push(consoleHome.href + "#notifications"),
            },
            {
              type: "button",
              iconName: "support",
              ariaLabel: "Route 53 help",
              onClick: () => setHelpOpen(!helpOpen),
            },
            {
              type: "menu-dropdown",
              iconName: "settings",
              ariaLabel: "Console settings",
              title: "Settings",
              disableUtilityCollapse: true,
              items: [
                {
                  id: "theme",
                  text: dark ? "Switch to light mode" : "Switch to dark mode",
                },
                { id: "shortcuts", text: "Keyboard shortcuts" },
                {
                  id: "side",
                  text: "Details on side",
                  disabled: position === "side",
                },
                {
                  id: "bottom",
                  text: "Details at bottom",
                  disabled: position === "bottom",
                },
              ],
              onItemClick: ({ detail }) => {
                if (detail.id === "theme") toggleTheme();
                if (detail.id === "shortcuts") showShortcuts();
                if (detail.id === "side" || detail.id === "bottom")
                  changePosition(detail.id);
              },
            },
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
      </div>
      <span className={styles.cloudShell}>
        <Button
          variant="icon"
          iconName="command-prompt"
          disabled
          ariaLabel="CloudShell unavailable"
        />
      </span>
    </header>
  );
}
