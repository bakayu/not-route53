import SideNavigation, {
  type SideNavigationProps,
} from "@cloudscape-design/components/side-navigation";
import { zonesPath } from "@/features/hosted-zones/zones";
import { consoleHome, sections } from "./sections";

const navigation: SideNavigationProps.Item[] = [
  { type: "link", text: consoleHome.label, href: consoleHome.href },
  { type: "link", text: "Hosted zones", href: zonesPath },
];
for (const group of new Set(sections.map((section) => section.group))) {
  const items: SideNavigationProps.Item[] = sections
    .filter((section) => section.group === group)
    .map((section) => ({
      type: "link",
      text: section.label,
      href: `${consoleHome.href}/${section.slug}`,
    }));
  if (group) navigation.push({ type: "section", text: group, items });
  else navigation.push(...items);
}

navigation.push(
  { type: "divider" },
  {
    type: "link",
    text: "DNS Firewall",
    external: true,
    href: "https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver-dns-firewall.html",
  },
  {
    type: "link",
    text: "Application Recovery Controller",
    external: true,
    href: "https://docs.aws.amazon.com/r53recovery/latest/dg/what-is-route53-recovery.html",
  },
);

export function ConsoleNavigation({
  activeHref,
  onNavigate,
}: {
  activeHref: string;
  onNavigate: (href: string) => void;
}) {
  return (
    <SideNavigation
      header={{ text: "Route 53", href: consoleHome.href }}
      items={navigation}
      activeHref={activeHref}
      onFollow={(event) => {
        if (event.detail.external) return;
        event.preventDefault();
        onNavigate(event.detail.href);
      }}
    />
  );
}
