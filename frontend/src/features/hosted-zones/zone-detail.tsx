"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Spinner from "@cloudscape-design/components/spinner";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { ApiError } from "@/lib/api/client";
import { ZoneDelete } from "./zone-delete";
import { ZoneForm } from "./zone-form";
import { ZoneSummary } from "./zone-summary";
import { zoneName, zonePath, zonesPath, zoneQuery } from "./zones";

export function ZoneDetail({
  id,
  edit = false,
}: {
  id: string;
  edit?: boolean;
}) {
  const query = useQuery({ ...zoneQuery(id), retry: false });
  const [showDelete, setShowDelete] = useState(false);
  const router = useRouter();

  if (query.isPending)
    return (
      <div role="status">
        <Spinner /> Loading hosted zone
      </div>
    );
  if (!query.data) {
    const missing =
      query.error instanceof ApiError && query.error.status === 404;
    return (
      <Alert
        type="error"
        action={
          missing ? (
            <Button href={zonesPath}>Hosted zones</Button>
          ) : (
            <Button onClick={() => void query.refetch()}>Retry</Button>
          )
        }
      >
        {requestErrorMessage(query.error)}
      </Alert>
    );
  }

  const zone = query.data;
  if (edit) return <ZoneForm key={zone.id} zone={zone} />;

  return (
    <SpaceBetween size="l">
      {query.isError && (
        <Alert type="error">{requestErrorMessage(query.error)}</Alert>
      )}
      <Header
        variant="h1"
        actions={
          <SpaceBetween size="xs" direction="horizontal">
            <Button href={`${zonePath(zone.id)}/edit`}>Edit hosted zone</Button>
            <Button onClick={() => setShowDelete(true)}>Delete zone</Button>
          </SpaceBetween>
        }
      >
        {zoneName(zone.name)}
      </Header>
      <Container header={<Header variant="h2">Hosted zone details</Header>}>
        <ZoneSummary zone={zone} />
      </Container>
      {showDelete && (
        <ZoneDelete
          zone={zone}
          onDismiss={() => setShowDelete(false)}
          onDeleted={() => router.push(zonesPath)}
        />
      )}
    </SpaceBetween>
  );
}
