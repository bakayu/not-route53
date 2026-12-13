"use client";

import { readPreference, savePreference } from "@/lib/preferences";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import { InfoButton } from "@/components/info-button";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Skeleton from "@cloudscape-design/components/skeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  zoneName,
  zonePath,
  zoneQuery,
  zonesPath,
} from "@/features/hosted-zones/zones";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { api, ApiError, requestErrorMessage } from "@/lib/api/client";
import { RecordQuickCreate } from "./record-quick-create";
import type { CreateBody, RecordDraft } from "./record-draft";
import { RecordWizard } from "./record-wizard";
import { RecordTable } from "./record-table";
import { recordQuery, refreshRecords, type DnsRecord } from "./records";

const modeKey = "dns-record-create-mode";

export function RecordCreate({ zoneId }: { zoneId: string }) {
  const query = useQuery({ ...zoneQuery(zoneId), retry: false });
  const router = useRouter();
  const client = useQueryClient();
  const { addNotice } = useZoneUi();
  const [guided, setGuided] = useState(
    () => readPreference(modeKey) === "wizard",
  );
  const [drafts, setDrafts] = useState<RecordDraft[]>([]);
  const [expanded, setExpanded] = useState(false);
  const leave = () => router.push(zonePath(zoneId));
  async function created(items: DnsRecord[]) {
    for (const saved of items)
      client.setQueryData(recordQuery(zoneId, saved.id).queryKey, saved);
    await refreshRecords(client, zoneId);
    if (items.length === 1) addNotice("Record set created.", items[0].name);
    else
      addNotice(
        `${items.length} record sets created.`,
        query.data?.name ?? zoneId,
      );
    leave();
  }
  const create = api.useMutation(
    "post",
    "/api/hosted-zones/{zone_id}/records",
    { onSuccess: (saved) => created([saved]) },
  );
  const batch = api.useMutation(
    "post",
    "/api/hosted-zones/{zone_id}/records/bulk-create",
    { onSuccess: created },
  );
  const params = { path: { zone_id: zoneId } };
  function clearError() {
    create.reset();
    batch.reset();
  }
  if (query.isPending)
    return (
      <div role="status" aria-label="Loading hosted zone">
        <Skeleton variant="text-heading-xl" width="35%" />
        <Skeleton />
        <Skeleton width="75%" />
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
    initial: drafts,
    onCreate: (items: CreateBody[]) => {
      if (items.length === 1) create.mutate({ params, body: items[0] });
      else batch.mutate({ params, body: items });
    },
    pending: create.isPending || batch.isPending,
    error: create.error ?? batch.error,
    clearError,
    onCancel: leave,
    onSwitch: (value: RecordDraft[]) => {
      setDrafts(value);
      savePreference(modeKey, guided ? "quick" : "wizard");
      setGuided(!guided);
      clearError();
    },
  };
  const existing = (
    <ExpandableSection
      headerText={guided ? "Existing records" : "View existing records"}
      headerDescription={
        guided
          ? undefined
          : `The following table lists the existing records in ${shared.zoneName}.`
      }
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
      <Header variant="h1" info={<InfoButton />}>
        Create record
      </Header>

      <RecordQuickCreate {...shared} />

      {existing}
    </SpaceBetween>
  );
}
