"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import {
  zoneName as displayZone,
  zoneQuery,
} from "@/features/hosted-zones/zones";
import { SingleRecordForm } from "./single-record-form";
import { recordQuery, refreshRecords, type DnsRecord } from "./records";

export function RecordEdit({
  record,
  onClose,
}: {
  record: DnsRecord;
  onClose: () => void;
}) {
  const zone = useQuery({ ...zoneQuery(record.zone_id), enabled: false }).data;
  const client = useQueryClient();
  const { addNotice } = useZoneUi();
  const update = api.useMutation(
    "patch",
    "/api/hosted-zones/{zone_id}/records/{record_id}",
    {
      async onSuccess(saved) {
        client.setQueryData(
          recordQuery(record.zone_id, saved.id).queryKey,
          saved,
        );
        await refreshRecords(client, record.zone_id);
        addNotice("Record set updated.", saved.name);
        onClose();
      },
    },
  );
  return (
    <SingleRecordForm
      mode="edit"
      record={record}
      zoneName={zone ? displayZone(zone.name) : undefined}
      onCancel={onClose}
      pending={update.isPending}
      error={update.error}
      clearError={update.reset}
      onSubmit={(body) =>
        update.mutate({
          params: { path: { zone_id: record.zone_id, record_id: record.id } },
          body,
        })
      }
    />
  );
}
