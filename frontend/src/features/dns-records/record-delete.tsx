"use client";

import Table from "@cloudscape-design/components/table";
import { RecordValues } from "./record-values";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useQueryClient } from "@tanstack/react-query";
import { requestErrorMessage } from "@/features/auth/identity";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api } from "@/lib/api/client";
import { recordQuery, refreshRecords, type DnsRecord } from "./records";

export function RecordDelete({
  record,
  onDismiss,
}: {
  record: DnsRecord;
  onDismiss: () => void;
}) {
  const client = useQueryClient();
  const { addNotice, setRecordIds, setEditingRecord } = useZoneUi();
  const remove = api.useMutation(
    "delete",
    "/api/hosted-zones/{zone_id}/records/{record_id}",
    {
      async onSuccess() {
        setRecordIds([]);
        setEditingRecord(false);
        await refreshRecords(client, record.zone_id);
        client.removeQueries({
          queryKey: recordQuery(record.zone_id, record.id).queryKey,
        });
        addNotice("Record set deleted.", record.name);
        onDismiss();
      },
    },
  );
  return (
    <Modal
      visible
      header="Delete record set?"
      closeAriaLabel="Close delete confirmation"
      onDismiss={() => {
        if (!remove.isPending) onDismiss();
      }}
      footer={
        <SpaceBetween direction="horizontal" size="xs">
          <Button disabled={remove.isPending} onClick={onDismiss}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={remove.isPending}
            disabled={remove.isPending}
            onClick={() => {
              remove.mutate({
                params: {
                  path: { zone_id: record.zone_id, record_id: record.id },
                },
              });
            }}
          >
            Delete record set
          </Button>
        </SpaceBetween>
      }
    >
      <SpaceBetween size="m">
        <div>
          Delete the {record.record_type} record set for{" "}
          <strong>{record.name}</strong>?
        </div>
        <Table
          items={[record]}
          variant="embedded"
          columnDefinitions={[
            { header: "Record name", cell: (item) => item.name },
            { header: "Type", cell: (item) => item.record_type },
            {
              header: "Value",
              cell: (item) => <RecordValues values={item.values} />,
            },
            { header: "TTL (seconds)", cell: (item) => item.ttl },
          ]}
        />
        {remove.isError && (
          <Alert type="error">{requestErrorMessage(remove.error)}</Alert>
        )}
      </SpaceBetween>
    </Modal>
  );
}
