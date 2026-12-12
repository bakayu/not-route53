"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import RadioGroup from "@cloudscape-design/components/radio-group";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Textarea from "@cloudscape-design/components/textarea";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { api } from "@/lib/api/client";
import { VpcFields, type VpcRow } from "./vpc-fields";
import { useZoneUi } from "./zone-ui";
import {
  zoneName,
  zonePath,
  zoneQuery,
  zonesPath,
  zonesQuery,
  zoneType,
  type Zone,
  type ZoneType,
} from "./zones";

const validLabel = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

export function ZoneForm({ zone }: { zone?: Zone }) {
  const [name, setName] = useState(zone ? zoneName(zone.name) : "");
  const [description, setDescription] = useState(zone?.description ?? "");
  const [type, setType] = useState<ZoneType>(zone?.zone_type ?? "public");
  const [rows, setRows] = useState<VpcRow[]>(
    () =>
      zone?.vpc_ids.map((id, key) => ({ key, id, region: "" })) ?? [
        { key: 0, region: "", id: "" },
      ],
  );
  const [submitted, setSubmitted] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  const { setNotice } = useZoneUi();
  const cancelPath = zone ? zonePath(zone.id) : zonesPath;

  async function complete(saved: Zone) {
    client.setQueryData(zoneQuery(saved.id).queryKey, saved);
    await client.invalidateQueries({ queryKey: zonesQuery.queryKey });
    setNotice(zone ? "Hosted zone updated." : "Hosted zone created.");
    router.push(zonePath(saved.id));
  }

  const create = api.useMutation("post", "/api/hosted-zones", {
    onSuccess: complete,
  });
  const update = api.useMutation("patch", "/api/hosted-zones/{zone_id}", {
    onSuccess: complete,
  });
  const pending = create.isPending || update.isPending;
  const error = create.error ?? update.error;
  const trimmed = name.trim();
  const domain = trimmed.replace(/\.$/, "");
  const nameError =
    domain.length > 253 ||
    !domain.split(".").every((label) => validLabel.test(label))
      ? "Enter a DNS name with valid labels of up to 63 characters."
      : undefined;
  const descriptionError =
    [...description].length > 256 ? "Use up to 256 characters." : undefined;
  const ids = rows.map(({ id }) => id);
  const vpcError =
    type === "private" &&
    (!ids.length || ids.some((id) => !id) || new Set(ids).size !== ids.length)
      ? "Choose at least one VPC. Complete or remove any empty rows."
      : undefined;
  const title = zone ? "Edit hosted zone" : "Create hosted zone";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (pending || (!zone && nameError) || descriptionError || vpcError)
          return;
        const fields = { description, vpc_ids: type === "private" ? ids : [] };
        if (zone)
          update.mutate({
            params: { path: { zone_id: zone.id } },
            body: fields,
          });
        else
          create.mutate({
            body: { name: trimmed, zone_type: type, ...fields },
          });
      }}
    >
      <SpaceBetween size="l">
        <Header variant="h1">{title}</Header>
        {error && <Alert type="error">{requestErrorMessage(error)}</Alert>}
        <Container
          header={<Header variant="h2">Hosted zone configuration</Header>}
        >
          <SpaceBetween size="l">
            <FormField
              label="Domain name"
              errorText={submitted && !zone ? nameError : undefined}
            >
              {zone ? (
                <div>{name}</div>
              ) : (
                <Input
                  value={name}
                  placeholder="example.com"
                  disabled={pending}
                  onChange={({ detail }) => setName(detail.value)}
                />
              )}
            </FormField>
            <FormField
              label="Description (optional)"
              constraintText="Up to 256 characters"
              errorText={submitted ? descriptionError : undefined}
            >
              <Textarea
                value={description}
                disabled={pending}
                onChange={({ detail }) => setDescription(detail.value)}
              />
            </FormField>
            <FormField label="Type">
              {zone ? (
                <div>{zoneType(type)}</div>
              ) : (
                <RadioGroup
                  value={type}
                  onChange={({ detail }) =>
                    setType(detail.value === "private" ? "private" : "public")
                  }
                  items={[
                    {
                      value: "public",
                      label: "Public hosted zone",
                      disabled: pending,
                    },
                    {
                      value: "private",
                      label: "Private hosted zone",
                      disabled: pending,
                    },
                  ]}
                />
              )}
            </FormField>
          </SpaceBetween>
        </Container>
        {type === "private" && (
          <VpcFields
            rows={rows}
            onChange={setRows}
            disabled={pending}
            error={submitted ? vpcError : undefined}
          />
        )}
        <SpaceBetween direction="horizontal" size="xs">
          <Button formAction="none" href={cancelPath} disabled={pending}>
            Cancel
          </Button>
          <Button
            loading={pending}
            disabled={pending}
            formAction="submit"
            style={{
              root: {
                background: { default: "#252a2d" },
                color: { default: "#ffffff" },
                borderColor: { default: "#252a2d" },
              },
            }}
          >
            {zone ? "Save changes" : "Create hosted zone"}
          </Button>
        </SpaceBetween>
      </SpaceBetween>
    </form>
  );
}
