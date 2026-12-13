"use client";

import type { components } from "@/lib/api/generated";
import Box from "@cloudscape-design/components/box";
import Header from "@cloudscape-design/components/header";
import Container from "@cloudscape-design/components/container";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Checkbox from "@cloudscape-design/components/checkbox";
import FormField from "@cloudscape-design/components/form-field";
import { InfoButton } from "@/components/info-button";
import styles from "./record-form.module.css";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";
import {
  zoneQuery,
  zoneName as displayZone,
} from "@/features/hosted-zones/zones";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useRef } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api } from "@/lib/api/client";
import { recordQuery, refreshRecords, type DnsRecord } from "./records";

import { RecordFields, parseDraft, type RecordDraft } from "./record-fields";
export type CreateBody = components["schemas"]["RecordCreate"];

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
    <RecordForm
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

const emptyDraft: RecordDraft = { name: "", type: "A", ttl: "300", values: "" };

function isEmptyDraft({ name, type, ttl, values }: RecordDraft) {
  return !name && !values && ttl === emptyDraft.ttl && type === emptyDraft.type;
}

export function RecordForm({
  record,
  initial,
  zoneName,
  onCancel,
  onSubmit,
  onSwitch,
  onBatch,
  pending = false,
  error,
  clearError,
}: {
  initial?: RecordDraft[];
  zoneName?: string;
  onCancel: () => void;

  onBatch?: (items: CreateBody[]) => void;
  onSwitch?: (drafts: RecordDraft[]) => void;
  pending?: boolean;
  error?: unknown;
  clearError?: () => void;
} & (
  | {
      record: DnsRecord;
      onSubmit: (body: components["schemas"]["RecordUpdate"]) => void;
    }
  | { record?: undefined; onSubmit: (body: CreateBody) => void }
)) {
  const relative =
    record && zoneName
      ? record.name === zoneName + "."
        ? ""
        : record.name.slice(0, -zoneName.length - 2)
      : record?.name;
  const nextId = useRef(initial?.length || 1);
  const [drafts, setDrafts] = useState<(RecordDraft & { id: number })[]>(() => {
    if (initial?.length) return initial.map((draft, id) => ({ ...draft, id }));
    if (!record) return [{ id: 0, ...emptyDraft }];
    return [
      {
        id: 0,
        name: relative ?? "",
        type: record && record.record_type !== "SOA" ? record.record_type : "A",
        ttl: String(record?.ttl ?? 300),
        values: record?.values.join("\n") ?? "",
      },
    ];
  });
  const [collapsed, setCollapsed] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const guided = !record && !onSwitch;
  const multiple = drafts.length > 1;
  const soa = record?.record_type === "SOA";
  function change(next: typeof drafts) {
    if (error) clearError?.();
    setDrafts(next);
  }
  const sections = drafts.map((draft, index) => {
    const fields = (
      <RecordFields
        key={draft.id}
        draft={draft}
        record={record}
        zoneName={zoneName}
        guided={guided}
        pending={pending}
        submitted={submitted}
        onChange={(patch) =>
          change(
            drafts.map((item) =>
              item.id === draft.id ? { ...item, ...patch } : item,
            ),
          )
        }
      />
    );
    if (!onSwitch) return fields;
    const expanded = !collapsed.includes(draft.id);
    return (
      <div key={draft.id}>
        <ExpandableSection
          headerText={`Record ${index + 1}`}
          expanded={expanded}
          onChange={({ detail }) =>
            setCollapsed((ids) =>
              detail.expanded
                ? ids.filter((id) => id !== draft.id)
                : [...ids, draft.id],
            )
          }
          headerActions={
            <Button
              formAction="none"
              disabled={pending || !multiple}
              ariaLabel={`Delete record ${index + 1}`}
              onClick={() =>
                change(drafts.filter((item) => item.id !== draft.id))
              }
            >
              Delete
            </Button>
          }
        >
          {fields}
        </ExpandableSection>
        {!expanded && <RecordSummary draft={draft} zoneName={zoneName} />}
      </div>
    );
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        setSubmitted(true);
        setCollapsed([]);
        const items = drafts.map((draft) => parseDraft(draft, soa));
        if (items.some((item) => !item.valid)) return;
        const first = items[0].body;
        if (record?.is_default)
          onSubmit({ ttl: first.ttl, values: first.values });
        else if (multiple && onBatch) onBatch(items.map((item) => item.body));
        else onSubmit(first);
      }}
    >
      <SpaceBetween size="l">
        {onSwitch && onBatch ? (
          <Container
            header={
              <Header
                variant="h2"
                actions={
                  <button
                    className={styles.switchMode}
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      onSwitch(
                        !multiple && isEmptyDraft(drafts[0]) ? [] : drafts,
                      )
                    }
                  >
                    Switch to wizard
                  </button>
                }
              >
                Quick create record
              </Header>
            }
            footer={
              <Box float="right">
                <Button
                  formAction="none"
                  disabled={pending || drafts.length >= 500}
                  onClick={() => {
                    setSubmitted(false);
                    change([
                      ...drafts,
                      { id: nextId.current++, ...emptyDraft },
                    ]);
                  }}
                >
                  Add another record
                </Button>
              </Box>
            }
          >
            <SpaceBetween size="m">
              {sections}
              <div className={styles.protection}>
                <FormField
                  stretch
                  label="Record protection"
                  info={<InfoButton />}
                >
                  <Checkbox
                    checked={false}
                    disabled
                    description="Record protection is unavailable."
                  >
                    Enable record protection
                  </Checkbox>
                </FormField>
              </div>
            </SpaceBetween>
          </Container>
        ) : (
          sections
        )}
        {Boolean(error) && (
          <Alert type="error">{requestErrorMessage(error)}</Alert>
        )}
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button
              variant="link"
              formAction="none"
              disabled={pending}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              formAction="submit"
              loading={pending}
              disabled={pending}
            >
              {record || (guided && initial?.length)
                ? "Save changes"
                : guided
                  ? "Define simple record"
                  : "Create records"}
            </Button>
          </SpaceBetween>
        </Box>
      </SpaceBetween>
    </form>
  );
}

function RecordSummary({
  draft,
  zoneName,
}: {
  draft: RecordDraft;
  zoneName?: string;
}) {
  const { body } = parseDraft(draft, false);
  const fields = [
    ["Routing policy", "Simple"],
    ["Record name", body.name || zoneName || "-"],
    ["Alias", "No"],
    ["Record type", draft.type],
    ["Value", body.values.join(", ") || "-"],
    ["TTL", draft.ttl.trim() || "-"],
  ];
  return (
    <dl className={styles.summary}>
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}:</dt>
          <dd title={value}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
