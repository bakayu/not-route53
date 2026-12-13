import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/generated";
import { zonePath, zonesQuery, zoneQuery } from "@/features/hosted-zones/zones";

export type DnsRecord = components["schemas"]["RecordDetail"];
export type RecordType = components["schemas"]["RecordType"];

export const recordTypes = {
  A: [
    "Routes traffic to an IPv4 address and some AWS resources",
    "192.0.2.235",
  ],
  AAAA: [
    "Routes traffic to an IPv6 address and some AWS resources",
    "2001:db8::10",
  ],
  CNAME: [
    "Routes traffic to another domain name and to some AWS resources",
    "target.example.net.",
  ],
  MX: ["Specifies mail servers", "10 mail.example.net."],
  TXT: ["Verification and application data", '"Text value"'],
  PTR: ["Reverse lookup for an IP address", "host.example.net."],
  SRV: ["Service location", "10 5 5060 sip.example.net."],
  SPF: ["Not recommended. Use TXT instead", '"v=spf1 -all"'],
  NAPTR: [
    "Naming authority pointer",
    '10 20 "S" "SIP+D2U" "" _sip._udp.example.net.',
  ],
  CAA: ["Authorized certificate authorities", '0 issue "example.net"'],
  NS: ["Name servers for a delegated domain", "ns1.example.net."],
  HTTPS: ["HTTPS endpoint and connection parameters", '1 . alpn="h2"'],
  SVCB: [
    "Service endpoint and connection parameters",
    "1 host.example.net. port=443",
  ],
} satisfies Record<RecordType, [string, string]>;

export const recordsQuery = (zoneId: string) =>
  api.queryOptions("get", "/api/hosted-zones/{zone_id}/records", {
    params: { path: { zone_id: zoneId } },
  });

export const recordQuery = (zoneId: string, recordId: string) =>
  api.queryOptions("get", "/api/hosted-zones/{zone_id}/records/{record_id}", {
    params: { path: { zone_id: zoneId, record_id: recordId } },
  });

export const createRecordPath = (id: string) =>
  `${zonePath(id)}/records/create`;

export const importRecordsPath = (id: string) =>
  `${zonePath(id)}/records/import`;

export function refreshRecords(client: QueryClient, zoneId: string) {
  return Promise.all([
    client.invalidateQueries({ queryKey: recordsQuery(zoneId).queryKey }),
    client.invalidateQueries({ queryKey: zoneQuery(zoneId).queryKey }),
    client.invalidateQueries({ queryKey: zonesQuery.queryKey }),
  ]);
}

export const routingPolicies = [
  ["simple", "Simple routing", "Give all clients the same set of answers."],
  [
    "weighted",
    "Weighted",
    "Divide traffic among resources according to their assigned weights.",
  ],
  [
    "geolocation",
    "Geolocation",
    "Choose a response based on the user’s geographic location.",
  ],
  [
    "latency",
    "Latency",
    "Direct users to the region with the lowest network latency.",
  ],
  [
    "failover",
    "Failover",
    "Switch to a secondary resource when the primary resource becomes unhealthy.",
  ],
  [
    "multivalue",
    "Multivalue answer",
    "Return up to eight healthy records chosen at random.",
  ],
  [
    "geoproximity",
    "Geoproximity",
    "Route traffic to nearby resources and adjust their geographic reach.",
  ],
  [
    "az-affinity",
    "AZ affinity",
    "Prefer resources in the caller’s Availability Zone, then fall back to a broader location.",
  ],
] as const;
