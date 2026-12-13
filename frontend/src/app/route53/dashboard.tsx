"use client";

import { apiReferencePath, useDocumentation } from "@/lib/documentation";
import { useCollection } from "@cloudscape-design/collection-hooks";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import ColumnLayout from "@cloudscape-design/components/column-layout";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import { NavButton } from "@/components/nav-button";
import Pagination from "@cloudscape-design/components/pagination";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Skeleton from "@cloudscape-design/components/skeleton";
import Icon from "@cloudscape-design/components/icon";
import Table from "@cloudscape-design/components/table";
import TextFilter from "@cloudscape-design/components/text-filter";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { InfoButton } from "@/components/info-button";
import { useZoneUi } from "@/features/hosted-zones/zone-ui";
import { zonesPath, zonesQuery } from "@/features/hosted-zones/zones";
import { ServiceStatus } from "./service-status";
import styles from "./dashboard.module.css";

const services = [
  [
    "Availability monitoring",
    "Monitor the health of applications and endpoints.",
    "Health checks",
    "/route53/healthchecks",
  ],
  [
    "Traffic management",
    "Use policies to route traffic to multiple endpoints.",
    "Traffic policies",
    "/route53/trafficpolicies",
  ],
  [
    "Domain registration",
    "Register a domain name for your application.",
    "Registered domains",
    "/route53/domains",
  ],
];

function Notifications() {
  const { notices } = useZoneUi();
  const list = useCollection(notices, {
    filtering: {
      fields: ["resource", "content"],
      empty: "No notifications to display",
      noMatch: "No matching notifications",
    },
    sorting: {
      defaultState: {
        sortingColumn: { sortingField: "createdAt" },
        isDescending: true,
      },
    },
    pagination: { pageSize: 5 },
  });
  return (
    <div id="notifications">
      <Table
        {...list.collectionProps}
        items={list.items}
        trackBy="id"
        header={<Header variant="h2">Notifications</Header>}
        filter={
          <TextFilter
            {...list.filterProps}
            filteringPlaceholder="Filter notifications"
            filteringAriaLabel="Filter notifications"
          />
        }
        pagination={<Pagination {...list.paginationProps} />}
        columnDefinitions={[
          {
            header: "Resource",
            sortingField: "resource",
            cell: (item) => item.resource,
          },
          {
            header: "Status",
            sortingField: "content",
            cell: (item) => item.content,
          },
          {
            header: "Last update",
            sortingField: "createdAt",
            cell: (item) => new Date(item.createdAt).toLocaleString(),
          },
        ]}
      />
    </div>
  );
}

export function DashboardContent() {
  const { reviewerGuideUrl, demoUrl } = useDocumentation();
  const zones = useQuery(zonesQuery);
  return (
    <SpaceBetween size="m">
      <Header variant="h1" info={<InfoButton />}>
        Route 53 Dashboard
      </Header>
      <Container>
        <ColumnLayout columns={4}>
          <Box textAlign="center">
            <Box variant="h3">DNS management</Box>
            {zones.data ? (
              <Link className={styles.count} href={zonesPath}>
                {zones.data.total}
              </Link>
            ) : zones.isPending ? (
              <div role="status" aria-label="Loading hosted zone count">
                <Skeleton width="48px" variant="text-display-l" />
              </div>
            ) : (
              <Button onClick={() => void zones.refetch()}>
                Retry loading zones
              </Button>
            )}
            <div>
              {zones.data?.total === 1 ? "Hosted zone" : "Hosted zones"}
            </div>
          </Box>
          {services.map(([title, description, action, href]) => (
            <Box key={title} textAlign="center">
              <SpaceBetween size="xs">
                <Box variant="h3">{title}</Box>
                <div>{description}</div>
                <NavButton href={href}>{action}</NavButton>
              </SpaceBetween>
            </Box>
          ))}
        </ColumnLayout>
      </Container>
      <Container header={<Header variant="h2">Register domain</Header>}>
        <NavButton href="/route53/domains">View registered domains</NavButton>
      </Container>
      <Notifications />
      <Container
        header={
          <Header variant="h2">
            More resources <Icon name="external" />
          </Header>
        }
      >
        <div className={styles.resources}>
          <a
            href={demoUrl("dashboard")}
            target="_blank"
            rel="noopener noreferrer"
          >
            Dashboard demo
          </a>
          <a href={reviewerGuideUrl} target="_blank" rel="noopener noreferrer">
            Reviewer guide
          </a>
          <a href={apiReferencePath} target="_blank" rel="noopener noreferrer">
            API reference
          </a>
        </div>
      </Container>
      <ServiceStatus />
    </SpaceBetween>
  );
}
