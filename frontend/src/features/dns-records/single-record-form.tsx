import Alert from "@cloudscape-design/components/alert";
import Box from "@cloudscape-design/components/box";
import Button from "@cloudscape-design/components/button";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useState } from "react";
import { requestErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/generated";
import {
  draftFromRecord,
  emptyDraft,
  parseDraft,
  type RecordDraft,
  type StoredRecordType,
} from "./record-draft";
import { recordFieldErrors } from "./record-form-errors";
import { RecordFields } from "./record-fields";
import type { DnsRecord } from "./records";

type Props = {
  zoneName?: string;
  onCancel: () => void;
} & (
  | {
      mode: "define";
      initial?: RecordDraft;
      onSubmit: (draft: RecordDraft) => void;
    }
  | {
      mode: "edit";
      record: DnsRecord;
      pending: boolean;
      error: unknown;
      clearError: () => void;
      onSubmit: (body: components["schemas"]["RecordUpdate"]) => void;
    }
);

export function SingleRecordForm(props: Props) {
  const editing = props.mode === "edit";
  const [draft, setDraft] = useState<RecordDraft<StoredRecordType>>(() =>
    editing
      ? draftFromRecord(props.record, props.zoneName)
      : (props.initial ?? emptyDraft),
  );
  const [submitted, setSubmitted] = useState(false);
  const pending = editing && props.pending;
  const error = editing ? props.error : undefined;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        setSubmitted(true);

        const { valid, body } = parseDraft(draft);
        if (!valid) return;
        if (editing && props.record.is_default) {
          props.onSubmit({ ttl: body.ttl, values: body.values });
        } else if (body.record_type !== "SOA") {
          if (editing)
            props.onSubmit({ ...body, record_type: body.record_type });
          else
            props.onSubmit({
              name: body.name,
              type: body.record_type,
              ttl: String(body.ttl),
              values: body.values.join("\n"),
            });
        }
      }}
    >
      <SpaceBetween size="l">
        <RecordFields
          draft={draft}
          record={editing ? props.record : undefined}
          zoneName={props.zoneName}
          guided={!editing}
          pending={pending}
          submitted={submitted}
          serverErrors={recordFieldErrors(error)}
          onChange={(patch) => {
            if (editing && error) props.clearError();
            setDraft((current) => ({ ...current, ...patch }));
          }}
        />
        {Boolean(error) && (
          <Alert type="error">{requestErrorMessage(error)}</Alert>
        )}
        <Box float="right">
          <SpaceBetween direction="horizontal" size="xs">
            <Button
              variant="link"
              formAction="none"
              disabled={pending}
              onClick={props.onCancel}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              formAction="submit"
              loading={pending}
              disabled={pending}
            >
              {editing || props.initial
                ? "Save changes"
                : "Define simple record"}
            </Button>
          </SpaceBetween>
        </Box>
      </SpaceBetween>
    </form>
  );
}
