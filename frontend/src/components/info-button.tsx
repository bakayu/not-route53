import Link from "@cloudscape-design/components/link";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";

export function InfoButton() {
  const { helpOpen, setHelpOpen } = useZoneUi();
  return (
    <Link
      variant="info"
      aria-expanded={helpOpen}
      onFollow={() => setHelpOpen(!helpOpen)}
    >
      Info
    </Link>
  );
}
