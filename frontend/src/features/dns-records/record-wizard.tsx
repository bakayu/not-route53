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
import { RecordForm, type CreateBody } from "./record-form";
import formStyles from "./record-form.module.css";
import { parseDraft, type RecordDraft } from "./record-fields";
import { RecordValues } from "./record-values";

import { routingPolicies } from "./records";
import { InfoButton } from "@/components/info-button";

export function RecordWizard({
  zoneName,
  initial,
  existing,
  pending,
  error,
  clearError,
  onCancel,
  onSubmit,
  onBatch,
  onSwitch,
}: {
  zoneName: string;
  initial: RecordDraft[];
  existing: ReactNode;
  pending: boolean;
  error: unknown;
  clearError: () => void;
  onCancel: () => void;
  onSubmit: (body: CreateBody) => void;
  onBatch: (items: CreateBody[]) => void;
  onSwitch: (value: RecordDraft[]) => void;
}) {
  const [step, setStep] = useState(0);
  const [configured, setConfigured] = useState(initial);
  const [selection, setSelection] = useState<readonly RecordDraft[]>([]);
  const [editor, setEditor] = useState<RecordDraft | "new" | null>(null);
  function update(items: RecordDraft[]) {
    setConfigured(items);
    setSelection([]);
    clearError();
  }
  function nameOf(item: RecordDraft) {
    const name = item.name.trim();
    if (!name || name === "@") return zoneName;
    return name.endsWith(".") ? name.slice(0, -1) : name + "." + zoneName;
  }
  const switchMode = (
    <button
      className={formStyles.switchMode}
      type="button"
      disabled={pending}
      onClick={() => onSwitch(configured)}
    >
      Switch to quick create
    </button>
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
          submitButton: "Create records",
        }}
        onCancel={() => {
          if (!pending) onCancel();
        }}
        onNavigate={({ detail }) => {
          if (!pending) setStep(detail.requestedStepIndex);
        }}
        onSubmit={() => {
          if (pending) return;
          if (!configured.length) {
            setEditor("new");
            return;
          }
          const parsed = configured.map((item) => parseDraft(item, false));
          const invalid = parsed.findIndex((item) => !item.valid);
          if (invalid >= 0) {
            setEditor(configured[invalid]);
            return;
          }
          if (parsed.length === 1) onSubmit(parsed[0].body);
          else onBatch(parsed.map((item) => item.body));
        }}
        steps={[
          {
            title: "Choose routing policy",
            info: <InfoButton />,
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
                  items={routingPolicies.map(([id, label, description]) => ({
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
            info: <InfoButton />,
            description:
              "You can create multiple records at a time that have the same routing policy.",
            content: (
              <SpaceBetween size="l">
                {Boolean(error) && (
                  <Alert type="error">{requestErrorMessage(error)}</Alert>
                )}
                <Table
                  items={configured}
                  selectionType="multi"
                  selectedItems={selection}
                  onSelectionChange={({ detail }) =>
                    setSelection(detail.selectedItems)
                  }
                  ariaLabels={{
                    tableLabel: "Simple routing records",
                    selectionGroupLabel: "Select draft records",
                    allItemsSelectionLabel: () => "Select all draft records",
                    itemSelectionLabel: (_, item) =>
                      `Select ${item.type} ${nameOf(item)}`,
                  }}
                  empty="No records defined"
                  header={
                    <Header
                      variant="h2"
                      info={<InfoButton />}
                      description="Use if you want all of your clients to receive the same response(s)."
                      actions={
                        <SpaceBetween direction="horizontal" size="xs">
                          <Button
                            disabled={pending || selection.length !== 1}
                            onClick={() => setEditor(selection[0])}
                          >
                            Edit
                          </Button>
                          <Button
                            disabled={pending || !selection.length}
                            onClick={() =>
                              update(
                                configured.filter(
                                  (item) => !selection.includes(item),
                                ),
                              )
                            }
                          >
                            Delete
                          </Button>
                          <Button
                            disabled={pending || configured.length >= 500}
                            onClick={() => setEditor("new")}
                          >
                            Define simple record
                          </Button>
                        </SpaceBetween>
                      }
                    >
                      Simple routing records to add to {zoneName}
                    </Header>
                  }
                  columnDefinitions={[
                    {
                      header: "Record name",
                      cell: nameOf,
                    },
                    { header: "Type", cell: (item) => item.type },
                    {
                      header: "Value/Route traffic to",
                      cell: (item) => (
                        <RecordValues
                          values={parseDraft(item, false).body.values}
                        />
                      ),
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
      {editor && (
        <Modal
          visible
          header={
            editor === "new" ? "Define simple record" : "Edit simple record"
          }
          closeAriaLabel="Close record definition"
          onDismiss={() => setEditor(null)}
        >
          <RecordForm
            zoneName={zoneName}
            initial={editor === "new" ? undefined : [editor]}
            onCancel={() => setEditor(null)}
            onSubmit={(body) => {
              const draft: RecordDraft = {
                name: body.name ?? "",
                type: body.record_type,
                ttl: String(body.ttl ?? 300),
                values: body.values.join("\n"),
              };
              update(
                editor === "new"
                  ? [...configured, draft]
                  : configured.map((item) => (item === editor ? draft : item)),
              );
              setEditor(null);
            }}
          />
        </Modal>
      )}
    </>
  );
}
