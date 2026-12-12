"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import FormField from "@cloudscape-design/components/form-field";
import Input from "@cloudscape-design/components/input";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useState } from "react";

export function DeleteAccountDialog({
  pending,
  error,
  onDismiss,
  onConfirm,
}: {
  pending: boolean;
  error?: string;
  onDismiss: () => void;
  onConfirm: (password: string) => void;
}) {
  const [confirmation, setConfirmation] = useState("");
  const [password, setPassword] = useState("");
  const passwordLength = [...password].length;

  return (
    <Modal
      visible
      header="Delete account?"
      closeAriaLabel="Close account deletion"
      onDismiss={() => {
        if (!pending) onDismiss();
      }}
      footer={
        <SpaceBetween direction="horizontal" size="xs">
          <Button disabled={pending} onClick={onDismiss}>
            Cancel
          </Button>
          <Button
            loading={pending}
            disabled={
              confirmation !== "DELETE" ||
              passwordLength < 8 ||
              passwordLength > 128
            }
            onClick={() => onConfirm(password)}
          >
            Delete account
          </Button>
        </SpaceBetween>
      }
    >
      <SpaceBetween size="m">
        <Alert type="warning">
          This permanently deletes your account, workspace, and all workspace
          resources.
        </Alert>
        {error && <Alert type="error">{error}</Alert>}
        <FormField label="Type DELETE to confirm">
          <Input
            value={confirmation}
            onChange={({ detail }) => setConfirmation(detail.value)}
            disabled={pending}
          />
        </FormField>
        <FormField label="Current password">
          <Input
            type="password"
            value={password}
            onChange={({ detail }) => setPassword(detail.value)}
            autoComplete="current-password"
            disabled={pending}
          />
        </FormField>
      </SpaceBetween>
    </Modal>
  );
}
