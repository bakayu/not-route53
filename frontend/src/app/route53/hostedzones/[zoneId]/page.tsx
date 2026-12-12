import { ZoneDetail } from "@/features/hosted-zones/zone-detail";

export default async function HostedZonePage({
  params,
}: PageProps<"/route53/hostedzones/[zoneId]">) {
  const { zoneId } = await params;
  return <ZoneDetail id={zoneId} />;
}
