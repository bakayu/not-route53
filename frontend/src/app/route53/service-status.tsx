"use client";

import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import SpaceBetween from "@cloudscape-design/components/space-between";
import StatusIndicator from "@cloudscape-design/components/status-indicator";
import { ApiError, api } from "@/lib/api/client";
import { ConsoleFlashbar } from "./console-flashbar";

export function ServiceStatus() {
  const health = api.useQuery("get", "/health", undefined, {
    retry: false,
    select(data) {
      if (data?.status !== "ok") {
        throw new ApiError(
          "INVALID_RESPONSE",
          "The API returned an invalid status.",
        );
      }
      return data;
    },
  });

  return (
    <SpaceBetween size="l">
      <Header variant="h1">Dashboard</Header>
      {health.isError && (
        <ConsoleFlashbar
          items={[
            {
              id: "service-status-error",
              type: "error",
              ariaRole: "alert",
              content:
                health.error instanceof ApiError
                  ? health.error.message
                  : "The API status could not be read.",
            },
          ]}
        />
      )}
      <Container
        id="service-status"
        header={
          <Header
            variant="h2"
            actions={
              <Button
                loading={health.isFetching}
                onClick={() => void health.refetch()}
              >
                Refresh
              </Button>
            }
          >
            Service status
          </Header>
        }
      >
        {health.isPending ? (
          <StatusIndicator type="loading">
            Checking API and database
          </StatusIndicator>
        ) : health.isError ? (
          <StatusIndicator type="error">Unavailable</StatusIndicator>
        ) : (
          <StatusIndicator type="success">
            API and database are ready
          </StatusIndicator>
        )}
      </Container>
    </SpaceBetween>
  );
}
