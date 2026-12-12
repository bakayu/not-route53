"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import {
  zoneName,
  zonePath,
  zoneQuery,
  zonesPath,
} from "@/features/hosted-zones/zones";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api, ApiError } from "@/lib/api/client";
import { RecordForm, type RecordDraft, type CreateBody } from "./record-form";
import { RecordWizard } from "./record-wizard";
import { RecordTable } from "./record-table";
import { recordQuery, refreshRecords } from "./records";

export function RecordCreate({ zoneId }: { zoneId: string }) {
  const query = useQuery({ ...zoneQuery(zoneId), retry: false });
  const router = useRouter();
  const client = useQueryClient();
  const { addNotice } = useZoneUi();
  const [guided, setGuided] = useState(false);
  const [draft, setDraft] = useState<RecordDraft>();
  const [expanded, setExpanded] = useState(false);
  const leave = () => router.push(zonePath(zoneId));
  const create = api.useMutation(
    "post",
    "/api/hosted-zones/{zone_id}/records",
    {
      async onSuccess(saved) {
        client.setQueryData(recordQuery(zoneId, saved.id).queryKey, saved);
        await refreshRecords(client, zoneId);
        addNotice("Record set created.", saved.name);
        leave();
      },
    },
  );
  if (query.isPending)
    return (
      <div role="status">
        <Spinner /> Loading hosted zone
      </div>
    );
  if (!query.data)
    return (
      <Alert
        type="error"
        action={
          query.error instanceof ApiError && query.error.status === 404 ? (
            <Button onClick={() => router.push(zonesPath)}>Hosted zones</Button>
          ) : (
            <Button onClick={() => void query.refetch()}>Retry</Button>
          )
        }
      >
        {requestErrorMessage(query.error)}
      </Alert>
    );
  const shared = {
    zoneName: zoneName(query.data.name),
    initial: draft,
    pending: create.isPending,
    error: create.error,
    clearError: create.reset,
    onCancel: leave,
    onSubmit: (body: CreateBody) =>
      create.mutate({ params: { path: { zone_id: zoneId } }, body }),
    onSwitch: (value: RecordDraft | undefined) => {
      setDraft(value);
      setGuided(!guided);
      create.reset();
    },
  };
  const existing = (
    <ExpandableSection
      variant="container"
      headerText="View existing records"
      expanded={expanded}
      onChange={({ detail }) => setExpanded(detail.expanded)}
    >
      {expanded && <RecordTable zoneId={zoneId} readOnly />}
    </ExpandableSection>
  );
  return guided ? (
    <RecordWizard {...shared} existing={existing} />
  ) : (
    <SpaceBetween size="l">
      <Header variant="h1">Quick create record</Header>
      <Container>
        <RecordForm {...shared} />
      </Container>
      {existing}
    </SpaceBetween>
  );
}
