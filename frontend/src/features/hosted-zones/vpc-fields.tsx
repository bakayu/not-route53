"use client";

import Button from "@cloudscape-design/components/button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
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
    <Container header={<Header variant="h2">VPC associations</Header>}>
      <FormField errorText={error}>
        <SpaceBetween size="m">
          {catalog.isError && (
            <SpaceBetween direction="horizontal" size="xs">
              <span>{requestErrorMessage(catalog.error)}</span>
              <Button onClick={() => void catalog.refetch()}>Retry</Button>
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
              <ColumnLayout columns={3} key={row.key}>
                <FormField label="Region">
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
                <FormField label="VPC ID">
                  <Select
                    placeholder="Choose VPC"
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
                    disabled={disabled}
                    onClick={() =>
                      onChange(rows.filter(({ key }) => key !== row.key))
                    }
                  >
                    Remove VPC
                  </Button>
                </div>
              </ColumnLayout>
            );
          })}
          <div>
            <Button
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
