"use client";

import Table from "@cloudscape-design/components/table";
import { RecordValues } from "./record-values";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useQueryClient } from "@tanstack/react-query";
import { requestErrorMessage } from "@/features/auth/identity";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api } from "@/lib/api/client";
import { recordQuery, refreshRecords, type DnsRecord } from "./records";

export function RecordDelete({
  records,
  zoneId,
  onDismiss,
}: {
  records: DnsRecord[];
  zoneId: string;
  onDismiss: () => void;
}) {
  const client = useQueryClient();
  const { addNotice, setRecordIds, setEditingRecord } = useZoneUi();
  const multiple = records.length > 1;
  const remove = api.useMutation(
    "post",
    "/api/hosted-zones/{zone_id}/records/bulk-delete",
    {
      async onSuccess({ deleted_count }) {
        setRecordIds([]);
        setEditingRecord(false);
        for (const record of records)
          client.removeQueries({
            queryKey: recordQuery(zoneId, record.id).queryKey,
          });
        await refreshRecords(client, zoneId);
        addNotice(
          multiple
            ? `${deleted_count} record sets deleted.`
            : "Record set deleted.",
          multiple ? zoneId : records[0].name,
        );
        onDismiss();
      },
    },
  );
  return (
    <Modal
      visible
      header={
        multiple
          ? `Delete ${records.length} record sets?`
          : "Delete record set?"
      }
      closeAriaLabel="Close delete confirmation"
      onDismiss={() => {
        if (!remove.isPending) onDismiss();
      }}
      footer={
        <Box float="right">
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
                  params: { path: { zone_id: zoneId } },
                  body: records.map((item) => item.id),
                });
              }}
            >
              {multiple ? "Delete record sets" : "Delete record set"}
            </Button>
          </SpaceBetween>
        </Box>
      }
    >
      <SpaceBetween size="m">
        <div>
          {multiple
            ? `Permanently delete all ${records.length} selected record sets?`
            : `Permanently delete the ${records[0].record_type} record set for ${records[0].name}?`}{" "}
          This action cannot be undone.
        </div>
        <Table
          items={records}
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
