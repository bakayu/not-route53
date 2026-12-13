"use client";

import { useCollection } from "@cloudscape-design/collection-hooks";
import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import FileInput from "@cloudscape-design/components/file-input";
import Header from "@cloudscape-design/components/header";
import { InfoButton } from "@/components/info-button";
import FormField from "@cloudscape-design/components/form-field";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table from "@cloudscape-design/components/table";
import Textarea from "@cloudscape-design/components/textarea";
import TextFilter from "@cloudscape-design/components/text-filter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zoneName, zonePath, zoneQuery } from "@/features/hosted-zones/zones";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api, requestErrorMessage } from "@/lib/api/client";
import { RecordValues } from "./record-values";
import { refreshRecords } from "./records";

const maxTextLength = 32_768;

export function ZoneImportPageContent({ zoneId }: { zoneId: string }) {
  const router = useRouter();
  const zone = useQuery(zoneQuery(zoneId));
  const [text, setText] = useState("");
  const [readingFile, setReadingFile] = useState(false);
  const [fileError, setFileError] = useState("");
  const client = useQueryClient();
  const { addNotice } = useZoneUi();
  const preview = api.useMutation(
    "post",
    "/api/hosted-zones/{zone_id}/import/preview",
    { gcTime: 0 },
  );
  const commit = api.useMutation("post", "/api/hosted-zones/{zone_id}/import", {
    gcTime: 0,
    async onSuccess({ records }) {
      await refreshRecords(client, zoneId);
      addNotice(`${records.length} record sets imported.`, zoneId);
      router.push(zonePath(zoneId));
    },
  });

  const { mutate: validate } = preview;
  const canPreview = Boolean(
    zone.data && text.trim() && text.length <= maxTextLength,
  );
  useEffect(() => {
    if (!canPreview) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      validate({
        params: { path: { zone_id: zoneId } },
        body: { format: "bind", text },
        signal: controller.signal,
      });
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [canPreview, text, validate, zoneId]);

  const currentPreview = preview.variables?.body.text === text;
  const previewData = currentPreview ? preview.data : undefined;
  const checking = canPreview && (!currentPreview || preview.isPending);
  const pending = readingFile || commit.isPending;
  const error = commit.error ?? (currentPreview ? preview.error : null);
  const results = useCollection(previewData?.records ?? [], {
    filtering: { noMatch: "No matching record sets" },
    pagination: { pageSize: 10 },
  });
  const request = {
    params: { path: { zone_id: zoneId } },
    body: { format: "bind" as const, text },
  };

  function updateText(value: string) {
    if (value === text) return;
    setText(value);
    preview.reset();
    commit.reset();
    results.actions.setFiltering("");
    results.actions.setCurrentPage(1);
  }

  async function readFile(file: File) {
    setFileError("");
    if (file.size > maxTextLength * 4) {
      setFileError("Choose a smaller zone file.");
      return;
    }
    setReadingFile(true);
    try {
      updateText(await file.text());
    } catch {
      setFileError("Could not read the zone file.");
    } finally {
      setReadingFile(false);
    }
  }

  if (zone.isError) {
    return <Alert type="error">{requestErrorMessage(zone.error)}</Alert>;
  }

  return (
    <SpaceBetween size="l">
      <Header variant="h1" info={<InfoButton />}>
        Import zone file
      </Header>
      <Container header={<Header variant="h2">Zone file</Header>}>
        <SpaceBetween size="m">
          <FormField
            label="Zone file contents"
            stretch
            constraintText="Paste BIND text or browse for a file. Maximum 32,768 characters. Conflicts block the entire import."
            errorText={
              text.length > maxTextLength
                ? "The zone file is too large."
                : undefined
            }
          >
            <Textarea
              value={text}
              rows={10}
              placeholder={"www 300 IN A 192.0.2.10\nmail 300 IN A 192.0.2.20"}
              disabled={pending}
              onChange={({ detail }) => updateText(detail.value)}
            />
          </FormField>
          <FormField errorText={fileError}>
            {!pending && (
              <FileInput
                value={[]}
                onChange={({ detail }) => {
                  const file = detail.value[0];
                  if (file) void readFile(file);
                }}
              >
                Browse files
              </FileInput>
            )}
          </FormField>
        </SpaceBetween>
      </Container>
      {previewData && previewData.skipped_defaults.length > 0 && (
        <Alert>
          Skipped default {previewData.skipped_defaults.join(" and ")} record
          sets.
        </Alert>
      )}
      <Table
        {...results.collectionProps}
        items={results.items}
        loading={checking || readingFile || zone.isPending}
        loadingText="Validating zone file"
        header={
          <Header
            variant="h2"
            counter={`(${previewData?.records.length ?? 0})`}
          >
            {zone.data
              ? `Record preview for ${zoneName(zone.data.name)}`
              : "Record preview"}
          </Header>
        }
        empty={
          error
            ? "Resolve the errors to preview records."
            : text.trim()
              ? "No new record sets"
              : "Enter a zone file to preview its records."
        }
        filter={
          <TextFilter
            {...results.filterProps}
            filteringAriaLabel="Filter preview records"
            filteringPlaceholder="Filter preview records"
          />
        }
        pagination={<Pagination {...results.paginationProps} />}
        columnDefinitions={[
          { header: "Record name", cell: (item) => item.name },
          { header: "Type", cell: (item) => item.record_type },
          {
            header: "Value/Route traffic to",
            cell: (item) => <RecordValues values={item.values} />,
          },
          { header: "TTL (seconds)", cell: (item) => item.ttl },
        ]}
      />
      {error && (
        <Alert type="error" header="Zone file could not be imported">
          {requestErrorMessage(error)}
        </Alert>
      )}
      <Box float="right">
        <SpaceBetween direction="horizontal" size="xs">
          <Button
            disabled={commit.isPending}
            onClick={() => router.push(zonePath(zoneId))}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={pending || checking || !previewData?.records.length}
            loading={commit.isPending}
            onClick={() => commit.mutate(request)}
          >
            Import
          </Button>
        </SpaceBetween>
      </Box>
    </SpaceBetween>
  );
}
