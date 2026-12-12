import Image from "next/image";
import styles from "./record-wizard.module.css";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import Header from "@cloudscape-design/components/header";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import Table from "@cloudscape-design/components/table";
import Tiles from "@cloudscape-design/components/tiles";
import Wizard from "@cloudscape-design/components/wizard";
import { useState, type ReactNode } from "react";
import { requestErrorMessage } from "@/features/auth/identity";
import { RecordForm, type CreateBody, type RecordDraft } from "./record-form";
import { RecordValues } from "./record-values";

const policies = [
  ["simple", "Simple routing", "Give all clients the same set of answers."],
  [
    "weighted",
    "Weighted",
    "Divide traffic among resources according to their assigned weights.",
  ],
  [
    "geolocation",
    "Geolocation",
    "Choose a response based on the user’s geographic location.",
  ],
  [
    "latency",
    "Latency",
    "Direct users to the region with the lowest network latency.",
  ],
  [
    "failover",
    "Failover",
    "Switch to a secondary resource when the primary resource becomes unhealthy.",
  ],
  [
    "multivalue",
    "Multivalue answer",
    "Return up to eight healthy records chosen at random.",
  ],
  [
    "geoproximity",
    "Geoproximity",
    "Route traffic to nearby resources and adjust their geographic reach.",
  ],
  [
    "az-affinity",
    "AZ affinity",
    "Prefer resources in the caller’s Availability Zone, then fall back to a broader location.",
  ],
] as const;

export function RecordWizard({
  zoneName,
  initial,
  existing,
  pending,
  error,
  clearError,
  onCancel,
  onSubmit,
  onSwitch,
}: {
  zoneName: string;
  initial?: RecordDraft;
  existing: ReactNode;
  pending: boolean;
  error: unknown;
  clearError: () => void;
  onCancel: () => void;
  onSubmit: (body: CreateBody) => void;
  onSwitch: (value?: RecordDraft) => void;
}) {
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(false);
  const [configured, setConfigured] = useState<CreateBody>();
  const [removed, setRemoved] = useState(false);
  const draft = configured
    ? {
        name: configured.name,
        type: configured.record_type,
        ttl: String(configured.ttl),
        values: configured.values.join("\n"),
      }
    : removed
      ? undefined
      : initial;
  const switchMode = (
    <Button
      variant="inline-link"
      disabled={pending}
      onClick={() => onSwitch(draft)}
    >
      Switch to quick create
    </Button>
  );
  return (
    <>
      <Wizard
        activeStepIndex={step}
        isLoadingNextStep={pending}
        i18nStrings={{
          stepNumberLabel: (n) => "Step " + n,
          collapsedStepsLabel: (n, total) => `Step ${n} of ${total}`,
          navigationAriaLabel: "Create record steps",
          cancelButton: "Cancel",
          nextButton: "Next",
          previousButton: "Previous",
          submitButton: "Create record",
        }}
        onCancel={() => {
          if (!pending) onCancel();
        }}
        onNavigate={({ detail }) => {
          if (!pending) setStep(detail.requestedStepIndex);
        }}
        onSubmit={() => {
          if (!pending) {
            if (configured) onSubmit(configured);
            else setOpen(true);
          }
        }}
        steps={[
          {
            title: "Choose routing policy",
            description: `Choose how Route 53 responds to queries for ${zoneName}. Only Simple routing is available.`,
            content: (
              <Container
                header={
                  <Header variant="h2" actions={switchMode}>
                    Routing policy
                  </Header>
                }
              >
                <Tiles
                  ariaLabel="Routing policy"
                  columns={2}
                  value="simple"
                  items={policies.map(([id, label, description]) => ({
                    value: id,
                    label: <span className={styles.label}>{label}</span>,
                    disabled: id !== "simple",
                    description: (
                      <span className={styles.description}>{description}</span>
                    ),
                    image: (
                      <div className={styles.diagram}>
                        <Image
                          unoptimized
                          loading="eager"
                          src={`/${id}-routing.svg`}
                          alt=""
                          width={221}
                          height={87}
                        />
                      </div>
                    ),
                  }))}
                />
              </Container>
            ),
          },
          {
            title: "Configure records",
            description: zoneName,
            content: (
              <SpaceBetween size="l">
                {Boolean(error) && (
                  <Alert type="error">{requestErrorMessage(error)}</Alert>
                )}
                <Table
                  items={configured ? [configured] : []}
                  empty="No records defined"
                  header={
                    <Header
                      variant="h2"
                      actions={
                        <SpaceBetween direction="horizontal" size="xs">
                          {switchMode}
                          {configured && (
                            <Button
                              disabled={pending}
                              onClick={() => {
                                setConfigured(undefined);
                                setRemoved(true);
                                clearError();
                              }}
                            >
                              Remove
                            </Button>
                          )}
                          <Button
                            disabled={pending}
                            onClick={() => setOpen(true)}
                          >
                            {configured ? "Edit" : "Define simple record"}
                          </Button>
                        </SpaceBetween>
                      }
                    >
                      Simple routing records
                    </Header>
                  }
                  columnDefinitions={[
                    {
                      header: "Record name",
                      cell: (item) => item.name || zoneName,
                    },
                    { header: "Type", cell: (item) => item.record_type },
                    {
                      header: "Value/Route traffic to",
                      cell: (item) => <RecordValues values={item.values} />,
                    },
                    { header: "TTL (seconds)", cell: (item) => item.ttl },
                  ]}
                />
                {existing}
              </SpaceBetween>
            ),
          },
        ]}
      />
      {open && (
        <Modal
          visible
          header="Define simple record"
          closeAriaLabel="Close record definition"
          onDismiss={() => setOpen(false)}
        >
          <RecordForm
            zoneName={zoneName}
            initial={draft}
            onCancel={() => setOpen(false)}
            onSubmit={(body) => {
              setConfigured(body);
              clearError();
              setOpen(false);
            }}
          />
        </Modal>
      )}
    </>
  );
}
