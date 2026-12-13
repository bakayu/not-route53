"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { identityKey, useIdentity } from "@/features/auth/identity";
import { requestErrorMessage } from "@/lib/api/client";
import { WorkspaceConsole } from "./workspace-console";
import styles from "./console-shell.module.css";

export function ConsoleAccess({ children }: { children: ReactNode }) {
  const identity = useIdentity();
  const client = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (identity.data === null) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [identity.data, pathname, router]);

  const expiresAt = identity.data?.expires_at;
  useEffect(() => {
    if (expiresAt === undefined) {
      return;
    }
    const timer = window.setTimeout(
      () => {
        void client.invalidateQueries({ queryKey: identityKey });
      },
      Math.max(0, expiresAt * 1000 - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [client, expiresAt]);

  if (identity.isError) {
    return (
      <main className={styles.loading}>
        <Alert
          type="error"
          action={
            <Button onClick={() => void identity.refetch()}>Retry</Button>
          }
        >
          {requestErrorMessage(identity.error)}
        </Alert>
      </main>
    );
  }

  if (identity.data) {
    return (
      <WorkspaceConsole
        key={identity.data.workspace_id}
        identity={identity.data}
      >
        {children}
      </WorkspaceConsole>
    );
  }

  return (
    <main className={styles.loading}>
      <div role="status">Checking session</div>
    </main>
  );
}
