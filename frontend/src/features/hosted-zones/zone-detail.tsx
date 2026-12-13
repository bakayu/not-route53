"use client";
import { NavButton } from "@/components/nav-button";

import { InfoButton } from "@/components/info-button";
import styles from "./zone-detail.module.css";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Container from "@cloudscape-design/components/container";
import Tabs from "@cloudscape-design/components/tabs";
import { RecordTable } from "@/features/dns-records/record-table";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table from "@cloudscape-design/components/table";
import Skeleton from "@cloudscape-design/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { ApiError } from "@/lib/api/client";
import { ZoneDelete } from "./zone-delete";
import { ZoneForm } from "./zone-form";
import { ZoneSummary } from "./zone-summary";
import {
  zoneName,
  zonePath,
  zonesPath,
  zoneQuery,
  zoneTier,
  zoneType,
} from "./zones";

export function ZoneDetail({
  id,
  edit = false,
}: {
  id: string;
  edit?: boolean;
}) {
  const query = useQuery({ ...zoneQuery(id), retry: false });
  const [showDelete, setShowDelete] = useState(false);
  const [tab, setTab] = useState("records");
  const router = useRouter();

  if (query.isPending)
    return (
      <div role="status" aria-label="Loading hosted zone">
        <Skeleton variant="text-heading-xl" width="35%" />
        <Skeleton />
        <Skeleton width="75%" />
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
            <NavButton href={zonesPath}>Hosted zones</NavButton>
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

  const unavailable = [
    ...(zone.zone_type === "public"
      ? [
          [
            "Accelerated recovery",
            "Recovery settings",
            "Enable accelerated recovery",
          ],
          ["DNSSEC signing", "Key-signing keys", "Enable DNSSEC signing"],
        ]
      : []),
    ["Change guardrails", "Guardrail rules", "Create rule"],
    ["Change history", "Changes to this hosted zone", "View change"],
    ["Record protections", "Protected records", "Add record protection"],
  ];
  return (
    <SpaceBetween size="m">
      {query.isError && (
        <Alert type="error">{requestErrorMessage(query.error)}</Alert>
      )}
      <div className={styles.heading}>
        <div className={styles.title}>
          <h1>{zoneName(zone.name)}</h1>
          <span className={styles.badge}>{zoneTier(zone.tier)}</span>
          <span className={styles.badge}>{zoneType(zone.zone_type)}</span>
          <InfoButton />
        </div>
        <SpaceBetween size="xs" direction="horizontal">
          <NavButton href={`${zonePath(zone.id)}/edit#tier`}>
            Manage tier
          </NavButton>
          <Button onClick={() => setShowDelete(true)}>Delete zone</Button>
          <Button disabled disabledReason="DNS queries are unavailable.">
            Test record
          </Button>
          <Button disabled disabledReason="Query logging is unavailable.">
            Configure query logging
          </Button>
        </SpaceBetween>
      </div>
      <ExpandableSection
        variant="container"
        headerText="Hosted zone details"
        headerActions={
          <NavButton href={`${zonePath(zone.id)}/edit`}>
            Edit hosted zone
          </NavButton>
        }
      >
        <ZoneSummary zone={zone} />
      </ExpandableSection>
      <Tabs
        activeTabId={tab}
        onChange={({ detail }) => setTab(detail.activeTabId)}
        tabs={[
          {
            id: "records",
            label: `Records (${zone.record_count})`,
            content:
              tab === "records" ? <RecordTable key={id} zoneId={id} /> : null,
          },
          ...unavailable.map(([label, title, action]) => ({
            id: label,
            label,
            content: (
              <Container
                header={
                  <Header
                    variant="h2"
                    actions={<Button disabled>{action}</Button>}
                  >
                    {title}
                  </Header>
                }
              >
                {label} is unavailable.
              </Container>
            ),
          })),
          {
            id: "tags",
            label: `Hosted zone tags (${Object.keys(zone.tags).length})`,
            content: (
              <Table
                items={Object.entries(zone.tags).map(([key, value]) => ({
                  key,
                  value,
                }))}
                trackBy="key"
                columnDefinitions={[
                  { id: "key", header: "Key", cell: ({ key }) => key },
                  { id: "value", header: "Value", cell: ({ value }) => value },
                ]}
                header={
                  <Header
                    variant="h2"
                    actions={
                      <NavButton href={`${zonePath(zone.id)}/edit`}>
                        Manage tags
                      </NavButton>
                    }
                  >
                    Tags
                  </Header>
                }
                empty="No tags"
              />
            ),
          },
        ]}
      />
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
