"use client";

import SplitPanel from "@cloudscape-design/components/split-panel";
import { useQuery } from "@tanstack/react-query";
import { ZoneSummary } from "./zone-summary";
import { useZoneUi } from "./zone-ui";
import { zonesQuery } from "./zones";

export function ZoneSplitPanel() {
  const { data } = useQuery(zonesQuery);
  const { selectedIds } = useZoneUi();
  const selected =
    data?.items.filter(({ id }) => selectedIds.includes(id)) ?? [];
  return (
    <SplitPanel
      header="Hosted zone details"
      closeBehavior="hide"
      i18nStrings={{
        closeButtonAriaLabel: "Close hosted zone details",
        openButtonAriaLabel: "Open hosted zone details",
        preferencesTitle: "Panel preferences",
        preferencesPositionLabel: "Panel position",
        preferencesPositionSide: "Side",
        preferencesPositionBottom: "Bottom",
        preferencesConfirm: "Confirm",
        preferencesCancel: "Cancel",
        preferencesCloseAriaLabel: "Close preferences",
        resizeHandleAriaLabel: "Resize details panel",
      }}
    >
      {selected.length === 1 ? (
        <ZoneSummary zone={selected[0]} />
      ) : (
        <p>{selected.length} hosted zones selected</p>
      )}
    </SplitPanel>
  );
}
