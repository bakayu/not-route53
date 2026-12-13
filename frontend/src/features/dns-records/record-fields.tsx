import styles from "./record-form.module.css";
import { InfoButton } from "@/components/info-button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Toggle from "@cloudscape-design/components/toggle";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import Select, { type SelectProps } from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import { useState } from "react";
import { zoneName as displayZone } from "@/features/hosted-zones/zones";
import {
  routingPolicies,
  recordTypes,
  type RecordType,
  type DnsRecord,
} from "./records";

const policyOptions = routingPolicies.map(([value, label]) => ({
  value,
  label,
  disabled: value !== "simple",
  description: value === "simple" ? undefined : "Unavailable",
}));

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
export function parseDraft(
  { name, values, ttl, type }: RecordDraft,
  soa: boolean,
) {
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

  return {
    valid: ttlValid && nameValid && valuesValid,
    ttlValid,
    nameValid,
    valuesValid,
    body: {
      name: name.trim(),
      record_type: type,
      ttl: ttlValue,
      values: lines,
    },
  };
}

export function RecordFields({
  draft,
  record,
  zoneName,
  guided,
  pending,
  submitted,
  onChange,
}: {
  draft: RecordDraft;
  record?: DnsRecord;
  zoneName?: string;
  guided: boolean;
  pending: boolean;
  submitted: boolean;
  onChange: (patch: Partial<RecordDraft>) => void;
}) {
  const { name, type, ttl, values } = draft;
  const [warning, setWarning] = useState(true);
  const [policy, setPolicy] = useState<SelectProps.Option>(policyOptions[0]);
  const [target, setTarget] = useState<SelectProps.Option>(literalTarget);
  const soa = record?.record_type === "SOA";
  const { ttlValid, nameValid, valuesValid } = parseDraft(draft, soa);
  const example = soa
    ? "ns.example.net. admin.example.net. 1 7200 900 1209600 86400"
    : recordTypes[type][1];
  return (
    <SpaceBetween size="m">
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
            <FormField
              info={guided ? undefined : <InfoButton />}
              stretch
              label="Record name"
            >
              {displayZone(record.name)}
            </FormField>
          ) : (
            <FormField
              info={guided ? undefined : <InfoButton />}
              stretch
              label="Record name"
              description={
                guided
                  ? "Enter a subdomain or the full record name. The hosted zone name is appended to relative names."
                  : undefined
              }
              constraintText="Keep blank to create a record for the root domain. End a full name with a dot."
              errorText={
                submitted && !nameValid
                  ? "Use up to 254 characters."
                  : undefined
              }
            >
              <div className={styles.name}>
                <Input
                  placeholder="subdomain"
                  value={name}
                  disabled={pending}
                  onChange={({ detail }) => {
                    onChange({ name: detail.value });
                  }}
                />
                {zoneName && !name.endsWith(".") && (
                  <span>
                    {name.trim() && name.trim() !== "@" ? "." : ""}
                    {zoneName}
                  </span>
                )}
              </div>
            </FormField>
          )}
          <FormField
            info={guided ? undefined : <InfoButton />}
            stretch
            label="Record type"
            description={
              guided
                ? "Choose the type of DNS record that determines the format of the value."
                : undefined
            }
          >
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
                  if (isRecordType(detail.selectedOption.value))
                    onChange({ type: detail.selectedOption.value });
                }}
              />
            )}
          </FormField>
        </ColumnLayout>
        {guided ? (
          <FormField
            info={guided ? undefined : <InfoButton />}
            stretch
            label="Value/Route traffic to"
            description="Specify the address or other value returned for this record."
          >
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
        info={guided ? undefined : <InfoButton />}
        stretch
        label="Value"
        constraintText={
          soa || type === "CNAME"
            ? `Enter a single value. Example: ${example}`
            : "Enter multiple values on separate lines."
        }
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
            onChange({ values: detail.value });
          }}
        />
      </FormField>
      <ColumnLayout columns={guided ? 1 : 2}>
        <FormField
          info={guided ? undefined : <InfoButton />}
          stretch
          label="TTL (seconds)"
          description={
            guided
              ? "Specify how long a DNS resolver can cache the answer."
              : undefined
          }
          constraintText="Recommended values: 60 to 172800 (two days)"
          errorText={
            submitted && !ttlValid
              ? "Enter a whole number from 0 to 2147483647."
              : undefined
          }
        >
          <div className={styles.ttl}>
            <Input
              type="number"
              value={ttl}
              inputMode="numeric"
              disabled={pending}
              onChange={({ detail }) => {
                onChange({ ttl: detail.value });
              }}
            />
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
                    onChange({ ttl: seconds });
                  }}
                >
                  {label}
                </Button>
              ))}
            </SpaceBetween>
          </div>
        </FormField>
        {!guided && (
          <FormField info={<InfoButton />} stretch label="Routing policy">
            <Select
              selectedOption={policy}
              onChange={({ detail }) => setPolicy(detail.selectedOption)}
              disabled={pending}
              options={policyOptions}
            />
          </FormField>
        )}
      </ColumnLayout>
    </SpaceBetween>
  );
}
