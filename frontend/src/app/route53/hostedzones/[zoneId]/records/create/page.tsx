import { RecordCreate } from "@/features/dns-records/record-create";

export default async function CreateRecordPage({
  params,
}: PageProps<"/route53/hostedzones/[zoneId]/records/create">) {
  const { zoneId } = await params;
  return <RecordCreate zoneId={zoneId} />;
}
