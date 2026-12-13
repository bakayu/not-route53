"use client";

import Button from "@cloudscape-design/components/button";
import styles from "./zone-form.module.css";
import { InfoButton } from "@/components/info-button";
import Alert from "@cloudscape-design/components/alert";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Select from "@cloudscape-design/components/select";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { api } from "@/lib/api/client";
import { requestErrorMessage } from "@/features/auth/identity";

export type VpcRow = { key: number; region: string; id: string };

export function VpcFields({
  rows,
  onChange,
  disabled,
  error,
}: {
  rows: VpcRow[];
  onChange: (rows: VpcRow[]) => void;
  disabled: boolean;
  error?: string;
}) {
  const catalog = api.useQuery("get", "/api/mock/vpcs");
  const vpcs = catalog.data?.items ?? [];
  const regions = [...new Set(vpcs.map(({ region }) => region))].map(
    (region) => ({ value: region, label: region }),
  );

  function replace(key: number, values: Pick<VpcRow, "region" | "id">) {
    onChange(rows.map((row) => (row.key === key ? { key, ...values } : row)));
  }

  return (
    <Container
      header={
        <Header
          variant="h2"
          info={<InfoButton />}
          description="Choose a region and at least one VPC that can resolve records in this private hosted zone."
        >
          VPCs to associate with the hosted zone
        </Header>
      }
    >
      <FormField stretch errorText={error}>
        <SpaceBetween size="m">
          <Alert>
            Choose a Region first to see its available VPCs. A private hosted
            zone needs at least one VPC. You can associate up to 10 distinct
            VPCs.
          </Alert>
          {catalog.isError && (
            <SpaceBetween direction="horizontal" size="xs">
              <span>{requestErrorMessage(catalog.error)}</span>
              <Button formAction="none" onClick={() => void catalog.refetch()}>
                Retry
              </Button>
            </SpaceBetween>
          )}
          {rows.map((row) => {
            const region =
              row.region || vpcs.find(({ id }) => id === row.id)?.region || "";
            const options = vpcs
              .filter((vpc) => vpc.region === region)
              .map((vpc) => ({
                value: vpc.id,
                label: vpc.id,
                description: vpc.name,
                disabled: rows.some(
                  (other) => other.key !== row.key && other.id === vpc.id,
                ),
              }));
            return (
              <div className={styles.association} key={row.key}>
                <FormField stretch info={<InfoButton />} label="Region">
                  <Select
                    placeholder="Choose region"
                    options={regions}
                    selectedOption={
                      regions.find(({ value }) => value === region) ?? null
                    }
                    disabled={disabled || catalog.isPending}
                    onChange={({ detail }) =>
                      replace(row.key, {
                        region: detail.selectedOption.value ?? "",
                        id: "",
                      })
                    }
                  />
                </FormField>
                <FormField stretch info={<InfoButton />} label="VPC ID">
                  <Select
                    filteringType="auto"
                    placeholder="Choose VPC"
                    empty="No matching VPCs"
                    options={options}
                    selectedOption={
                      options.find(({ value }) => value === row.id) ?? null
                    }
                    disabled={disabled || !region || catalog.isPending}
                    onChange={({ detail }) =>
                      replace(row.key, {
                        region,
                        id: detail.selectedOption.value ?? "",
                      })
                    }
                  />
                </FormField>
                <div>
                  <Button
                    formAction="none"
                    disabled={disabled || rows.length === 1}
                    onClick={() =>
                      onChange(rows.filter(({ key }) => key !== row.key))
                    }
                  >
                    Remove VPC
                  </Button>
                </div>
              </div>
            );
          })}
          <div>
            <Button
              formAction="none"
              disabled={disabled || rows.length >= 10}
              onClick={() =>
                onChange([
                  ...rows,
                  {
                    key: Math.max(-1, ...rows.map(({ key }) => key)) + 1,
                    region: "",
                    id: "",
                  },
                ])
              }
            >
              Add VPC
            </Button>
          </div>
        </SpaceBetween>
      </FormField>
    </Container>
  );
}
