"use client";

import { useQuery } from "@tanstack/react-query";
import { recordsQuery } from "@/features/dns-records/records";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import { zoneName, zoneTier, zoneType, type Zone } from "./zones";

export function ZoneSummary({
  zone,
  columns = 3,
}: {
  zone: Zone;
  columns?: number;
}) {
  const records = useQuery({
    ...recordsQuery(zone.id),
    retry: false,
    enabled: zone.zone_type === "public",
  });
  const servers = records.data?.items.find(
    (record) => record.is_default && record.record_type === "NS",
  );
  return (
    <KeyValuePairs
      columns={columns}
      minColumnWidth={245}
      items={[
        { label: "Domain name", value: zoneName(zone.name) },
        { label: "Hosted zone ID", value: zone.id },
        { label: "Type", value: zoneType(zone.zone_type) },
        { label: "Tier", value: zoneTier(zone.tier) },
        { label: "Record count", value: zone.record_count },
        { label: "Description", value: zone.description || "—" },
        ...(zone.zone_type === "private"
          ? [{ label: "VPC IDs", value: zone.vpc_ids.join(", ") }]
          : [
              { label: "Query logging", value: "Unavailable" },
              {
                label: "Name servers",
                value: servers
                  ? servers.values.map((value) => (
                      <div key={value}>{value}</div>
                    ))
                  : records.isPending
                    ? "Loading…"
                    : "Unavailable",
              },
            ]),
      ]}
    />
  );
}
