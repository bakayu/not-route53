import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/generated";

export type Zone = components["schemas"]["ZoneDetail"];
export type ZoneType = components["schemas"]["ZoneType"];
export type Vpc = components["schemas"]["Vpc"];
export const zonesPath = "/route53/hostedzones";
export const zonesQuery = api.queryOptions("get", "/api/hosted-zones");
export const zoneQuery = (id: string) =>
  api.queryOptions("get", "/api/hosted-zones/{zone_id}", {
    params: { path: { zone_id: id } },
  });
export const zonePath = (id: string) =>
  `${zonesPath}/${encodeURIComponent(id)}`;
export const zoneName = (name: string) => name.replace(/\.$/, "");
export const zoneType = (type: ZoneType) =>
  type === "private" ? "Private" : "Public";

export type ZoneTier = components["schemas"]["ZoneTier"];
export const zoneTier = (tier: ZoneTier) =>
  tier === "advanced" ? "Advanced" : "Standard";
