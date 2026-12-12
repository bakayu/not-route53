"use client";

import type { components } from "@/lib/api/generated";
import Box from "@cloudscape-design/components/box";
import Header from "@cloudscape-design/components/header";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Toggle from "@cloudscape-design/components/toggle";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import Select, { type SelectProps } from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import {
  zoneQuery,
  zoneName as displayZone,
} from "@/features/hosted-zones/zones";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api } from "@/lib/api/client";
import {
  recordTypes,
  recordQuery,
  refreshRecords,
  type DnsRecord,
  type RecordType,
} from "./records";

const literalTarget = {
  label: "IP address or another value depending on the record type",
  value: "literal",
};
const typeOptions = Object.entries(recordTypes).map(
  ([type, [description]]) => ({
    label: type + " – " + description,
    value: type,
  }),
);

function isRecordType(value: string | undefined): value is RecordType {
  return value !== undefined && Object.hasOwn(recordTypes, value);
}

export type RecordDraft = {
  name: string;
  type: RecordType;
  ttl: string;
  values: string;
};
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

export function RecordForm({
  record,
  initial,
  zoneName,
  onCancel,
  onSubmit,
  onSwitch,
  pending = false,
  error,
  clearError,
}: {
  initial?: RecordDraft;
  zoneName?: string;
  onCancel: () => void;

  onSwitch?: (draft: RecordDraft) => void;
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
  const [name, setName] = useState(initial?.name ?? relative ?? "");
  const [warning, setWarning] = useState(true);
  const soa = record?.record_type === "SOA";
  const [type, setType] = useState<RecordType>(
    initial?.type ??
      (record && record.record_type !== "SOA" ? record.record_type : "A"),
  );
  const example = soa
    ? "ns.example.net. admin.example.net. 1 7200 900 1209600 86400"
    : recordTypes[type][1];
  const [ttl, setTtl] = useState(initial?.ttl ?? String(record?.ttl ?? 300));
  const [values, setValues] = useState(
    initial?.values ?? record?.values.join("\n") ?? "",
  );
  const [target, setTarget] = useState<SelectProps.Option>(literalTarget);
  const [submitted, setSubmitted] = useState(false);
  const guided = !record && !onSwitch;
  const lines = values
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const ttlValue = Number(ttl);
  const ttlValid = /^\d+$/.test(ttl) && ttlValue <= 2147483647;
  const nameValid = name.length <= 254;
  const valuesValid =
    lines.length > 0 &&
    lines.length <= 50 &&
    lines.every((line) => line.length <= 1024) &&
    ((!soa && type !== "CNAME") || lines.length === 1);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (pending || !ttlValid || !nameValid || !valuesValid) return;
        if (record?.is_default) {
          onSubmit({ ttl: ttlValue, values: lines });
          return;
        }
        onSubmit({
          name: name.trim(),
          record_type: type,
          ttl: ttlValue,
          values: lines,
        });
      }}
    >
      <SpaceBetween size="m">
        {onSwitch && (
          <Header
            variant="h2"
            description={zoneName}
            actions={
              <Button
                formAction="none"
                disabled={pending}
                onClick={() => onSwitch({ name, type, ttl, values })}
              >
                Switch to wizard
              </Button>
            }
          >
            Record 1
          </Header>
        )}
        {Boolean(error) && (
          <Alert type="error">{requestErrorMessage(error)}</Alert>
        )}
        {record?.is_default && warning && (
          <Alert
            type="warning"
            dismissible
            dismissAriaLabel="Dismiss warning"
            onDismiss={() => setWarning(false)}
          >
            {soa
              ? "The SOA record defines the primary name server, administrator, serial number and timing settings. Enter all seven fields on one line."
              : "Changing this NS record updates the zone’s name server list. It does not update delegation at the parent zone."}
          </Alert>
        )}
        <SpaceBetween size="m">
          <ColumnLayout columns={guided ? 1 : 2}>
            {record?.is_default ? (
              <FormField label="Record name">
                {displayZone(record.name)}
              </FormField>
            ) : (
              <FormField
                label="Record name"
                constraintText={`Leave blank for ${zoneName}. End a full name with a dot.`}
                errorText={
                  submitted && !nameValid
                    ? "Use up to 254 characters."
                    : undefined
                }
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <Input
                    placeholder="Subdomain"
                    value={name}
                    disabled={pending}
                    onChange={({ detail }) => {
                      if (error) clearError?.();
                      setName(detail.value);
                    }}
                  />
                  {record && zoneName && !name.endsWith(".") && (
                    <span>.{zoneName}</span>
                  )}
                </div>
              </FormField>
            )}
            <FormField label="Record type">
              {record?.is_default ? (
                record.record_type +
                (soa ? " – Start of authority" : " – Name servers")
              ) : (
                <Select
                  options={typeOptions}
                  selectedOption={
                    typeOptions.find((option) => option.value === type) ?? null
                  }
                  disabled={pending}
                  onChange={({ detail }) => {
                    if (error) clearError?.();
                    if (isRecordType(detail.selectedOption.value))
                      setType(detail.selectedOption.value);
                  }}
                />
              )}
            </FormField>
          </ColumnLayout>
          {guided ? (
            <FormField label="Value/Route traffic to">
              <Select
                selectedOption={target}
                onChange={({ detail }) => setTarget(detail.selectedOption)}
                options={[
                  literalTarget,
                  ...[
                    "CloudFront distribution",
                    "Application and Classic Load Balancer",
                    "S3 website endpoint",
                    "API Gateway API",
                    "Another record in this hosted zone",
                  ].map((label) => ({
                    label: "Alias to " + label,
                    value: label,
                    disabled: true,
                    description: "Unavailable",
                  })),
                ]}
              />
            </FormField>
          ) : (
            <Toggle checked={false} disabled>
              Alias (unavailable)
            </Toggle>
          )}
        </SpaceBetween>
        <FormField
          stretch
          label="Value"
          constraintText={`One value per line. Example: ${example}`}
          errorText={
            submitted && !valuesValid
              ? soa
                ? "Enter one SOA value."
                : type === "CNAME"
                  ? "Enter one CNAME target."
                  : "Enter 1–50 values of up to 1024 characters each."
              : undefined
          }
        >
          <Textarea
            value={values}
            placeholder={example}
            rows={4}
            disabled={pending}
            onChange={({ detail }) => {
              if (error) clearError?.();
              setValues(detail.value);
            }}
          />
        </FormField>
        <ColumnLayout columns={guided ? 1 : 2}>
          <SpaceBetween size="xs">
            <FormField
              label="TTL (seconds)"
              errorText={
                submitted && !ttlValid
                  ? "Enter a whole number from 0 to 2147483647."
                  : undefined
              }
            >
              <Input
                value={ttl}
                inputMode="numeric"
                disabled={pending}
                onChange={({ detail }) => {
                  if (error) clearError?.();
                  setTtl(detail.value);
                }}
              />
            </FormField>
            <SpaceBetween direction="horizontal" size="xs">
              {[
                ["1m", "60"],
                ["1h", "3600"],
                ["1d", "86400"],
              ].map(([label, seconds]) => (
                <Button
                  key={seconds}
                  formAction="none"
                  disabled={pending}
                  onClick={() => {
                    if (error) clearError?.();
                    setTtl(seconds);
                  }}
                >
                  {label}
                </Button>
              ))}
            </SpaceBetween>
          </SpaceBetween>
          {!guided && (
            <FormField label="Routing policy">
              <Input readOnly value="Simple routing" />
            </FormField>
          )}
        </ColumnLayout>
        {onSwitch && (
          <Toggle disabled checked={false}>
            Record protection (unavailable)
          </Toggle>
        )}
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button formAction="none" disabled={pending} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              variant="primary"
              formAction="submit"
              loading={pending}
              disabled={pending}
            >
              {record
                ? "Save changes"
                : guided
                  ? "Define simple record"
                  : "Create record"}
            </Button>
          </SpaceBetween>
        </Box>
      </SpaceBetween>
    </form>
  );
}
