"use client";

import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import { zoneName, zoneType, type Zone } from "./zones";

export function ZoneSummary({ zone }: { zone: Zone }) {
  return (
    <KeyValuePairs
      items={[
        { label: "Domain name", value: zoneName(zone.name) },
        { label: "Hosted zone ID", value: zone.id },
        { label: "Type", value: zoneType(zone.zone_type) },
        { label: "Record count", value: zone.record_count },
        { label: "Description", value: zone.description || "—" },
        ...(zone.zone_type === "private"
          ? [{ label: "VPC IDs", value: zone.vpc_ids.join(", ") }]
          : []),
      ]}
    />
  );
}
