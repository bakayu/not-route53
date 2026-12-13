"use client";
import styles from "./zone-form.module.css";
import Checkbox from "@cloudscape-design/components/checkbox";
import Box from "@cloudscape-design/components/box";
import { InfoButton } from "@/components/info-button";
import { NavButton } from "@/components/nav-button";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Tiles from "@cloudscape-design/components/tiles";
import KeyValuePairs from "@cloudscape-design/components/key-value-pairs";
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
import { TagFields, type TagDraft } from "./tag-fields";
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
  type ZoneTier,
} from "./zones";

const validLabel = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

export function ZoneForm({ zone }: { zone?: Zone }) {
  const [name, setName] = useState(zone ? zoneName(zone.name) : "");
  const [description, setDescription] = useState(zone?.description ?? "");
  const [type, setType] = useState<ZoneType>(zone?.zone_type ?? "public");
  const [tier, setTier] = useState<ZoneTier>(zone?.tier ?? "standard");
  const [tags, setTags] = useState<TagDraft[]>(() =>
    Object.entries(zone?.tags ?? {}).map(([key, value]) => ({ key, value })),
  );
  const [rows, setRows] = useState<VpcRow[]>(
    () =>
      zone?.vpc_ids.map((id, key) => ({ key, id, region: "" })) ?? [
        { key: 0, region: "", id: "" },
      ],
  );
  const [submitted, setSubmitted] = useState(false);
  const client = useQueryClient();
  const router = useRouter();
  const { addNotice } = useZoneUi();
  const cancelPath = zone ? zonePath(zone.id) : zonesPath;

  async function complete(saved: Zone) {
    client.setQueryData(zoneQuery(saved.id).queryKey, saved);
    await client.invalidateQueries({ queryKey: zonesQuery.queryKey });
    addNotice(
      zone ? "Hosted zone updated." : "Hosted zone created.",
      zoneName(saved.name),
    );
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
  const tagError = tags.some(
    ({ key, value }) =>
      !key ||
      key.trim() !== key ||
      [...key].length > 64 ||
      [...value].length > 128,
  )
    ? "Use keys of 1–64 characters without leading or trailing spaces and values of up to 128 characters."
    : new Set(tags.map(({ key }) => key)).size !== tags.length
      ? "Tag keys must be unique."
      : undefined;
  const title = zone ? `Edit ${name}` : "Create hosted zone";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (
          pending ||
          (!zone && nameError) ||
          descriptionError ||
          vpcError ||
          tagError
        )
          return;
        const fields = {
          description,
          vpc_ids: type === "private" ? ids : [],
          tier,
          tags: Object.fromEntries(tags.map(({ key, value }) => [key, value])),
        };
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
        <Header variant="h1" info={<InfoButton />}>
          {title}
        </Header>
        {error && <Alert type="error">{requestErrorMessage(error)}</Alert>}
        <Container
          header={
            <Header
              variant="h2"
              description="A hosted zone contains records that specify how to route traffic for a domain, such as example.com, and its subdomains."
            >
              {zone ? "Edit hosted zone" : "Hosted zone configuration"}
            </Header>
          }
        >
          <div className={styles.configuration}>
            <div className={styles.fields}>
              <SpaceBetween size="l">
                {zone ? (
                  <KeyValuePairs
                    columns={1}
                    items={[
                      { label: "Domain name", value: name },
                      { label: "Hosted zone ID", value: zone.id },
                      { label: "Record count", value: zone.record_count },
                      { label: "Type", value: zoneType(type) + " hosted zone" },
                    ]}
                  />
                ) : (
                  <FormField
                    stretch
                    info={<InfoButton />}
                    label="Domain name"
                    description="Enter the domain or subdomain you want to route traffic for."
                    constraintText="Use letters (a–z), numbers and hyphens. Separate labels with dots. Each label can have up to 63 characters and must start and end with a letter or number."
                    errorText={submitted ? nameError : undefined}
                  >
                    <Input
                      value={name}
                      placeholder="example.com"
                      disabled={pending}
                      onChange={({ detail }) => setName(detail.value)}
                    />
                  </FormField>
                )}
                <FormField
                  stretch
                  label={
                    <>
                      Description - <i>optional</i>
                    </>
                  }
                  info={<InfoButton />}
                  description="Use this description to distinguish hosted zones with the same name."
                  constraintText={`The description can have up to 256 characters. ${[...description].length}/256`}
                  errorText={submitted ? descriptionError : undefined}
                >
                  <Textarea
                    rows={3}
                    placeholder="The hosted zone is used for..."
                    value={description}
                    disabled={pending}
                    onChange={({ detail }) => setDescription(detail.value)}
                  />
                </FormField>
                {!zone && (
                  <FormField
                    stretch
                    label="Type"
                    info={<InfoButton />}
                    description="Choose whether to route traffic on the internet or within a VPC."
                  >
                    <Tiles
                      columns={2}
                      value={type}
                      onChange={({ detail }) =>
                        setType(
                          detail.value === "private" ? "private" : "public",
                        )
                      }
                      items={[
                        {
                          value: "public",
                          label: "Public hosted zone",
                          description: "Route internet traffic to your domain.",
                          disabled: pending,
                        },
                        {
                          value: "private",
                          label: "Private hosted zone",
                          description:
                            "Route traffic within the VPCs associated with this zone.",
                          disabled: pending,
                        },
                      ]}
                    />
                  </FormField>
                )}
                <FormField
                  stretch
                  label={<span id="tier">Tier</span>}
                  description="Choose a tier for this hosted zone. Changing the tier only updates the zone’s label."
                >
                  <Tiles
                    columns={2}
                    value={tier}
                    onChange={({ detail }) =>
                      setTier(
                        detail.value === "advanced" ? "advanced" : "standard",
                      )
                    }
                    items={[
                      {
                        value: "standard",
                        label: "Standard",
                        description:
                          "Manage DNS records for the domain and its subdomains.",
                        disabled: pending,
                      },
                      {
                        value: "advanced",
                        label: "Advanced",
                        description:
                          "Additional safeguards and change history are unavailable.",
                        disabled: pending,
                      },
                    ]}
                  />
                </FormField>
                {type === "private" && (
                  <FormField
                    stretch
                    label="Public DNS fallback"
                    info={<InfoButton />}
                  >
                    <Checkbox
                      checked={false}
                      disabled
                      description="Look up names in public DNS when they are missing from this private zone. This option is unavailable."
                    >
                      Enable public DNS fallback
                    </Checkbox>
                  </FormField>
                )}
              </SpaceBetween>
            </div>
          </div>
        </Container>
        {type === "private" && (
          <VpcFields
            rows={rows}
            onChange={setRows}
            disabled={pending}
            error={submitted ? vpcError : undefined}
          />
        )}
        <TagFields
          tags={tags}
          onChange={setTags}
          disabled={pending}
          error={submitted ? tagError : undefined}
        />
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <NavButton
              variant="link"
              formAction="none"
              href={cancelPath}
              disabled={pending}
            >
              Cancel
            </NavButton>
            <Button
              loading={pending}
              disabled={pending}
              formAction="submit"
              variant="primary"
            >
              {zone ? "Save changes" : "Create hosted zone"}
            </Button>
          </SpaceBetween>
        </Box>
      </SpaceBetween>
    </form>
  );
}
