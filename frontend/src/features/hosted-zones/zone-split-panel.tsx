"use client";

import { panelLabels } from "@/components/panel-labels";
import SplitPanel from "@cloudscape-design/components/split-panel";
import { useQuery } from "@tanstack/react-query";
import { ZoneSummary } from "./zone-summary";
import { useZoneUi } from "./zone-ui";
import { zonesQuery } from "./zones";

export function ZoneSplitPanel({ columns }: { columns: number }) {
  const { data } = useQuery(zonesQuery);
  const { selectedIds } = useZoneUi();
  const selected =
    data?.items.filter(({ id }) => selectedIds.includes(id)) ?? [];
  return (
    <SplitPanel
      header="Hosted zone details"
      closeBehavior="collapse"
      i18nStrings={{
        closeButtonAriaLabel: "Close hosted zone details",
        openButtonAriaLabel: "Open hosted zone details",
        ...panelLabels,
      }}
    >
      {selected.length === 1 ? (
        <ZoneSummary columns={columns} zone={selected[0]} />
      ) : (
        <p>{selected.length} hosted zones selected</p>
      )}
    </SplitPanel>
  );
}
