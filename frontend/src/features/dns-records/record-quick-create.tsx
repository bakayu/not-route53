"use client";

import Box from "@cloudscape-design/components/box";
import Header from "@cloudscape-design/components/header";
import Container from "@cloudscape-design/components/container";
import ExpandableSection from "@cloudscape-design/components/expandable-section";
import Checkbox from "@cloudscape-design/components/checkbox";
import FormField from "@cloudscape-design/components/form-field";
import { InfoButton } from "@/components/info-button";
import styles from "./record-form.module.css";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useState, useRef } from "react";
import { requestErrorMessage } from "@/lib/api/client";
import { recordFieldErrors } from "./record-form-errors";
import { RecordFields } from "./record-fields";
import {
  emptyDraft,
  isEmptyDraft,
  parseDraft,
  type CreateBody,
  type RecordDraft,
} from "./record-draft";

export function RecordQuickCreate({
  initial,
  zoneName,
  onCancel,
  onCreate,
  onSwitch,
  pending,
  error,
  clearError,
}: {
  initial: RecordDraft[];
  zoneName: string;
  onCancel: () => void;
  onCreate: (items: CreateBody[]) => void;
  onSwitch: (drafts: RecordDraft[]) => void;
  pending: boolean;
  error: unknown;
  clearError: () => void;
}) {
  const nextId = useRef(initial.length || 1);
  const [drafts, setDrafts] = useState(() =>
    (initial.length ? initial : [emptyDraft]).map((draft, id) => ({
      ...draft,
      id,
    })),
  );
  const [collapsed, setCollapsed] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const multiple = drafts.length > 1;
  function change(next: typeof drafts) {
    if (error) clearError?.();
    setDrafts(next);
  }
  const sections = drafts.map((draft, index) => {
    const fields = (
      <RecordFields
        key={draft.id}
        draft={draft}
        zoneName={zoneName}
        guided={false}
        pending={pending}
        submitted={submitted}
        serverErrors={recordFieldErrors(error, multiple ? index : undefined)}
        onChange={(patch) =>
          change(
            drafts.map((item) =>
              item.id === draft.id ? { ...item, ...patch } : item,
            ),
          )
        }
      />
    );
    const expanded = !collapsed.includes(draft.id);
    return (
      <div key={draft.id}>
        <ExpandableSection
          headerText={`Record ${index + 1}`}
          expanded={expanded}
          onChange={({ detail }) =>
            setCollapsed((ids) =>
              detail.expanded
                ? ids.filter((id) => id !== draft.id)
                : [...ids, draft.id],
            )
          }
          headerActions={
            <Button
              formAction="none"
              disabled={pending || !multiple}
              ariaLabel={`Delete record ${index + 1}`}
              onClick={() =>
                change(drafts.filter((item) => item.id !== draft.id))
              }
            >
              Delete
            </Button>
          }
        >
          {fields}
        </ExpandableSection>
        {!expanded && <RecordSummary draft={draft} zoneName={zoneName} />}
      </div>
    );
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        setSubmitted(true);
        setCollapsed([]);
        const items = drafts.map(parseDraft);
        if (items.some((item) => !item.valid)) return;
        onCreate(items.map((item) => item.body));
      }}
    >
      <SpaceBetween size="l">
        <Container
          header={
            <Header
              variant="h2"
              actions={
                <button
                  className={styles.switchMode}
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    onSwitch(!multiple && isEmptyDraft(drafts[0]) ? [] : drafts)
                  }
                >
                  Switch to wizard
                </button>
              }
            >
              Quick create record
            </Header>
          }
          footer={
            <Box float="right">
              <Button
                formAction="none"
                disabled={pending || drafts.length >= 500}
                onClick={() => {
                  setSubmitted(false);
                  change([...drafts, { id: nextId.current++, ...emptyDraft }]);
                }}
              >
                Add another record
              </Button>
            </Box>
          }
        >
          <SpaceBetween size="m">
            {sections}
            <div className={styles.protection}>
              <FormField
                stretch
                label="Record protection"
                info={<InfoButton />}
              >
                <Checkbox
                  checked={false}
                  disabled
                  description="Record protection is unavailable."
                >
                  Enable record protection
                </Checkbox>
              </FormField>
            </div>
          </SpaceBetween>
        </Container>
        {Boolean(error) && (
          <Alert type="error">{requestErrorMessage(error)}</Alert>
        )}
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button
              variant="link"
              formAction="none"
              disabled={pending}
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              formAction="submit"
              loading={pending}
              disabled={pending}
            >
              Create records
            </Button>
          </SpaceBetween>
        </Box>
      </SpaceBetween>
    </form>
  );
}

function RecordSummary({
  draft,
  zoneName,
}: {
  draft: RecordDraft;
  zoneName?: string;
}) {
  const { body } = parseDraft(draft);
  const fields = [
    ["Routing policy", "Simple"],
    ["Record name", body.name || zoneName || "-"],
    ["Alias", "No"],
    ["Record type", draft.type],
    ["Value", body.values.join(", ") || "-"],
    ["TTL", draft.ttl.trim() || "-"],
  ];
  return (
    <dl className={styles.summary}>
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}:</dt>
          <dd title={value}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
