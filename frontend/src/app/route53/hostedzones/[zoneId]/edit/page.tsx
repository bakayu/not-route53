import { ZoneDetail } from "@/features/hosted-zones/zone-detail";

export default async function EditHostedZonePage({
  params,
}: PageProps<"/route53/hostedzones/[zoneId]/edit">) {
  const { zoneId } = await params;
  return <ZoneDetail id={zoneId} edit />;
}
