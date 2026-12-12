import Autosuggest from "@cloudscape-design/components/autosuggest";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  zonesPath,
  zonesQuery,
  zoneName,
  zonePath,
} from "@/features/hosted-zones/zones";
import { sections, consoleHome } from "./sections";

const pages = [
  { value: consoleHome.label, href: consoleHome.href },
  { value: "Hosted zones", href: zonesPath },
  { value: "Create hosted zone", href: zonesPath + "/create" },
  ...sections.map(({ slug, label }) => ({
    value: label,
    href: consoleHome.href + "/" + slug,
  })),
];

export function ConsoleSearch() {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const zones = useQuery({ ...zonesQuery, enabled: !!search.trim() });
  const options = [
    ...pages,
    ...(zones.data?.items.map((zone) => ({
      value: zoneName(zone.name),
      href: zonePath(zone.id),
      labelTag: zone.zone_type,
    })) ?? []),
  ];
  return (
    <Autosuggest
      ariaLabel="Search Route 53"
      placeholder="Search"
      value={search}
      options={options}
      hideEnteredTextOption
      empty="No matching pages or hosted zones"
      statusType={
        zones.isFetching ? "loading" : zones.isError ? "error" : "finished"
      }
      loadingText="Loading hosted zones"
      errorText="Could not load hosted zones"
      onChange={({ detail }) => setSearch(detail.value)}
      onSelect={({ detail }) => {
        const target =
          options.find((option) => option === detail.selectedOption) ??
          options.find((option) => option.value === detail.value);
        if (target) {
          setSearch("");
          router.push(target.href);
        }
      }}
    />
  );
}
