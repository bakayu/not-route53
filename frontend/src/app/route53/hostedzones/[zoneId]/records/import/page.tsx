import { ZoneImportPageContent } from "@/features/dns-records/record-import";

export default async function ImportRecordsPage({
  params,
}: PageProps<"/route53/hostedzones/[zoneId]/records/import">) {
  const { zoneId } = await params;
  return <ZoneImportPageContent zoneId={zoneId} />;
}
