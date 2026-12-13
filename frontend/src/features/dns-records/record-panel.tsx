"use client";

import Alert from "@cloudscape-design/components/alert";
import { RecordProtection } from "./record-protection";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
import Skeleton from "@cloudscape-design/components/skeleton";
import { panelLabels } from "@/components/panel-labels";
import SplitPanel from "@cloudscape-design/components/split-panel";
import { useQuery } from "@tanstack/react-query";
import { requestErrorMessage } from "@/features/auth/identity";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import Button from "@cloudscape-design/components/button";
import { RecordEdit } from "./record-form";
import { CopyValue } from "@/components/copy-value";
import { recordQuery } from "./records";

function RecordPanelContent({
  zoneId,
  recordId,
  columns,
}: {
  zoneId: string;
  recordId: string;
  columns: number;
}) {
  const { editingRecord, setEditingRecord } = useZoneUi();
  const query = useQuery({ ...recordQuery(zoneId, recordId), retry: false });
  if (query.isPending)
    return (
      <div role="status" aria-label="Loading record set">
        <Skeleton variant="text-heading-xl" width="35%" />
        <Skeleton />
        <Skeleton width="75%" />
      </div>
    );
  if (!query.data)
    return <Alert type="error">{requestErrorMessage(query.error)}</Alert>;
  const record = query.data;
  if (editingRecord) {
    return (
      <RecordEdit record={record} onClose={() => setEditingRecord(false)} />
    );
  }
  return (
    <>
      <Button onClick={() => setEditingRecord(true)}>Edit record</Button>
      <KeyValuePairs
        columns={columns}
        minColumnWidth={245}
        items={[
          {
            label: "Record name",
            value: <CopyValue label="Record name" value={record.name} />,
          },
          {
            label: "Type",
            value: record.record_type,
          },
          {
            label: "TTL (seconds)",
            value: record.ttl,
          },
          {
            label: "Value",
            value: record.values.map((value, index) => (
              <div key={index}>
                <CopyValue label={"value " + (index + 1)} value={value} />
              </div>
            )),
          },
          {
            label: "Record ID",
            value: record.id,
          },
          { label: "Alias", value: "No" },
          {
            label: "Record protection",
            value: <RecordProtection />,
          },
          {
            label: "Routing policy",
            value: "Simple",
          },
          ...(record.is_default
            ? [
                {
                  label: "Status",
                  value: "Default record (deletion protected)",
                },
              ]
            : []),
        ]}
      />
    </>
  );
}

export function RecordPanel({
  zoneId,
  columns,
}: {
  zoneId: string;
  columns: number;
}) {
  const { recordIds, editingRecord } = useZoneUi();
  const recordId = recordIds.length === 1 ? recordIds[0] : undefined;
  return (
    <SplitPanel
      header={editingRecord ? "Edit record" : "Record details"}
      closeBehavior="collapse"
      i18nStrings={{
        closeButtonAriaLabel: "Close record details",
        openButtonAriaLabel: "Open record details",
        ...panelLabels,
      }}
    >
      {recordId ? (
        <RecordPanelContent
          key={recordId}
          columns={columns}
          zoneId={zoneId}
          recordId={recordId}
        />
      ) : (
        <p>{recordIds.length} records selected</p>
      )}
    </SplitPanel>
  );
}
