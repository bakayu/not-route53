import type { TableProps } from "@cloudscape-design/components/table";
import { RecordProtection } from "./record-protection";
import { RecordValues } from "./record-values";
import type { DnsRecord } from "./records";

export const recordColumns: TableProps.ColumnDefinition<DnsRecord>[] = [
  {
    id: "name",
    width: 170,
    minWidth: 80,
    header: "Record name",
    cell: (item) => item.name,
    sortingField: "name",
  },
  {
    id: "kind",
    width: 90,
    minWidth: 80,
    header: "Type",
    cell: (item) => item.record_type,
    sortingField: "record_type",
  },
  {
    id: "policy",
    width: 120,
    minWidth: 80,
    header: "Routing policy",
    cell: () => "Simple",
  },
  {
    id: "differentiator",
    width: 95,
    minWidth: 80,
    header: "Differentiator",
    cell: () => "—",
  },
  {
    id: "alias",
    width: 110,
    minWidth: 80,
    header: "Alias",
    cell: (item) => (item.alias ? "Yes" : "No"),
  },
  {
    id: "value",
    width: 240,
    minWidth: 80,
    header: "Value/Route traffic to",
    cell: (item) => <RecordValues values={item.values} />,
  },
  {
    id: "ttl",
    width: 110,
    minWidth: 80,
    header: "TTL (seconds)",
    cell: (item) => item.ttl.toLocaleString("en-US"),
    sortingField: "ttl",
  },
  {
    id: "health",
    width: 120,
    minWidth: 80,
    header: "Health check ID",
    cell: () => "—",
  },
  {
    id: "evaluate",
    width: 115,
    minWidth: 80,
    header: "Evaluate target health",
    cell: () => "—",
  },
  {
    id: "id",
    width: 115,
    minWidth: 80,
    header: "Record ID",
    cell: (item) => item.id,
    sortingField: "id",
  },
  {
    id: "protection",
    width: 155,
    minWidth: 80,
    header: "Record protection",
    cell: () => <RecordProtection />,
  },
];
