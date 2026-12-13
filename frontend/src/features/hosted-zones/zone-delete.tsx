"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useQueryClient } from "@tanstack/react-query";
import { requestErrorMessage } from "@/features/auth/identity";
import { api } from "@/lib/api/client";
import { useZoneUi } from "./zone-ui";
import { zoneName, zoneQuery, zonesQuery, type Zone } from "./zones";

export function ZoneDelete({
  zone,
  onDismiss,
  onDeleted,
}: {
  zone: Zone;
  onDismiss: () => void;
  onDeleted: () => void;
}) {
  const client = useQueryClient();
  const { addNotice, setSelectedIds } = useZoneUi();
  const deletion = api.useMutation("delete", "/api/hosted-zones/{zone_id}", {
    async onSuccess() {
      setSelectedIds([]);
      onDeleted();
      await client.invalidateQueries({ queryKey: zonesQuery.queryKey });
      client.removeQueries({ queryKey: zoneQuery(zone.id).queryKey });
      addNotice("Hosted zone deleted.", zoneName(zone.name));
    },
  });
  return (
    <Modal
      visible
      header="Delete hosted zone?"
      closeAriaLabel="Close delete confirmation"
      onDismiss={() => {
        if (!deletion.isPending) onDismiss();
      }}
      footer={
        <SpaceBetween direction="horizontal" size="xs">
          <Button disabled={deletion.isPending} onClick={onDismiss}>
            Cancel
          </Button>
          <Button
            loading={deletion.isPending}
            disabled={deletion.isPending}
            onClick={() =>
              deletion.mutate({ params: { path: { zone_id: zone.id } } })
            }
          >
            Delete hosted zone
          </Button>
        </SpaceBetween>
      }
    >
      <SpaceBetween size="m">
        <div>
          Delete <strong>{zoneName(zone.name)}</strong>?
        </div>
        {deletion.isError && (
          <Alert type="error">{requestErrorMessage(deletion.error)}</Alert>
        )}
      </SpaceBetween>
    </Modal>
  );
}
