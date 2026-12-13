import { useSyncExternalStore } from "react";

const hostedGuide = "https://bakayu.github.io/not-route53/";
const localGuide = "http://localhost:3001/";
export const apiReferencePath = "/api/docs";

const demoLocations = {
  dashboard: "demo-console.html",
  comingSoon: "demo-console.html#coming-soon-pages",
  zones: "demo-zones.html#find-and-open-a-zone",
  createZone: "demo-zones.html#create-a-hosted-zone",
  editZone: "demo-zones.html#edit-a-hosted-zone",
  records: "demo-records.html#find-and-inspect-records",
  createRecords: "demo-records.html#create-records",
  editRecord: "demo-records.html#edit-a-record",
  importZone: "demo-transfer.html#import-a-bind-zone-file",
  exportZone: "demo-transfer.html#export-a-zone",
  register: "demo-account.html#register",
  signIn: "demo-account.html#sign-in-and-sign-out",
} as const;

// The hostname stays fixed for the lifetime of the document.
const subscribe = () => () => {};

function browserGuideUrl() {
  return ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(
    window.location.hostname,
  )
    ? localGuide
    : hostedGuide;
}

export function useDocumentation() {
  const reviewerGuideUrl = useSyncExternalStore(
    subscribe,
    browserGuideUrl,
    () => (process.env.NODE_ENV === "development" ? localGuide : hostedGuide),
  );

  function demoUrl(demo: keyof typeof demoLocations) {
    return new URL(demoLocations[demo], reviewerGuideUrl).href;
  }

  return { reviewerGuideUrl, demoUrl };
}
