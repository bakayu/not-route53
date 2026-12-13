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
  else if (group === null) navigation.push({ type: "divider" }, ...items);
  else navigation.push(...items);
}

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
