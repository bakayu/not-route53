import CopyToClipboard from "@cloudscape-design/components/copy-to-clipboard";

export function CopyValue({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <CopyToClipboard
      variant="inline"
      wrapText
      popoverRenderWithPortal
      textToCopy={String(value)}
      copyButtonAriaLabel={`Copy ${label}`}
      copySuccessText="Copied"
      copyErrorText="Could not copy"
    />
  );
}
