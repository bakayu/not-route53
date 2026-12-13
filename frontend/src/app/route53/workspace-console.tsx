"use client";

import { applyTheme } from "@cloudscape-design/components/theming";
import I18nProvider from "@cloudscape-design/components/i18n";
import messages from "@cloudscape-design/components/i18n/messages/all.en";
import Button from "@cloudscape-design/components/button";
import Modal from "@cloudscape-design/components/modal";
import SpaceBetween from "@cloudscape-design/components/space-between";
import {
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  identityKey,
  requestErrorMessage,
  sessionRequired,
} from "@/features/auth/identity";
import { api } from "@/lib/api/client";
import { ZoneUiProvider } from "@/features/hosted-zones/zone-ui";
import { zonesPath } from "@/features/hosted-zones/zones";
import type { components } from "@/lib/api/generated";

import { ConsoleShell } from "./console-shell";
import { DeleteAccountDialog } from "./delete-account-dialog";

export function WorkspaceConsole({
  children,
  identity,
}: {
  children: ReactNode;
  identity: components["schemas"]["Identity"];
}) {
  const authClient = useQueryClient();
  const pathname = usePathname();
  const router = useRouter();
  const [confirmation, setConfirmation] = useState<"reset" | "delete" | null>(
    null,
  );
  const [revision, setRevision] = useState(0);
  const [workspaceClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError(error) {
            if (sessionRequired(error)) {
              void authClient.invalidateQueries({ queryKey: identityKey });
            }
          },
        }),
        defaultOptions: { mutations: { retry: false } },
      }),
  );

  useEffect(() => {
    const accent = "#315eff";
    const canvas = "#f9f9f9";
    const divider = "#e4e1dd";
    const bodyFont = '"Amazon Ember", "Open Sans", sans-serif';
    const headingFont =
      '"Amazon Ember Display", "Amazon Ember", "Arial Narrow", Arial, sans-serif';
    const theme = applyTheme({
      theme: {
        tokens: {
          borderRadiusButton: "4px",
          borderRadiusInput: "4px",
          borderRadiusContainer: "2px",
          fontFamilyBase: bodyFont,
          fontFamilyHeading: headingFont,
          fontFamilyDisplay: headingFont,
          fontSizeBodyM: "13px",
          fontSizeBodyS: "11px",
          fontSizeTabs: "13px",
          fontSizeHeadingS: "14px",
          fontSizeExpandableHeading: "14px",
          sizeSideNavigationItemHeight: "30px",
          fontWeightBreadcrumbCurrent: "400",
          colorTextBodyDefault: "#211f1c",
          colorTextHeadingDefault: "#191714",
          colorTextBodySecondary: "#69645c",
          colorTextInteractiveDefault: "#504b44",
          colorTextSideNavigationItemDefault: "#211f1c",
          colorTextBreadcrumbCurrent: "#211f1c",
          colorTextBreadcrumbIcon: "#968f85",
          colorTextAccent: accent,
          colorItemSelected: accent,
          colorTextSideNavigationItemActive: accent,
          colorTextLinkInfoDefault: accent,
          colorBackgroundControlChecked: accent,
          colorBorderItemSelected: accent,
          colorBackgroundItemSelected: "#f5f7ff",
          colorBackgroundLayoutToggleSelectedDefault: "#5b7fff",
          colorBackgroundLayoutPanel: canvas,
          colorBackgroundLayoutPanelContent: canvas,
          colorBackgroundLayoutToolbar: canvas,
          colorBorderLayout: divider,
          colorBorderLayoutSideNavigation: divider,
          colorBorderDividerDefault: divider,
          colorBorderDividerSecondary: "#efedea",
          colorBorderContainerTop: divider,
          colorBorderInputDefault: "#968f85",
          colorBorderControlDefault: "#968f85",
          borderRadiusTiles: "4px",
          spaceButtonHorizontal: "12px",
          borderWidthButton: "1px",
          colorBorderButtonNormalDefault: "#968f85",
          colorTextButtonNormalDefault: "#26231f",
          colorBackgroundButtonPrimaryDefault: "#26231f",
          colorBackgroundButtonPrimaryHover: "#3b4347",
          colorBackgroundButtonPrimaryActive: "#171b1d",
          colorBackgroundLayoutMain: canvas,
        },
      },
    });
    return () => theme.reset();
  }, []);
  useEffect(() => () => workspaceClient.clear(), [workspaceClient]);

  async function clearSession() {
    await authClient.cancelQueries({ queryKey: identityKey });
    workspaceClient.clear();
    authClient.setQueryData(identityKey, null);
  }

  const logout = api.useMutation("post", "/api/auth/logout", {
    onMutate: () => workspaceClient.cancelQueries(),
    onSuccess: clearSession,
  });

  const deletion = api.useMutation("delete", "/api/auth/account", {
    gcTime: 0,
    onMutate: () => workspaceClient.cancelQueries(),
    onSuccess: clearSession,
    onError(error) {
      if (sessionRequired(error)) {
        void authClient.invalidateQueries({ queryKey: identityKey });
      }
    },
  });

  const reset = api.useMutation("post", "/api/workspace/reset", {
    onMutate: () => workspaceClient.cancelQueries(),
    onSuccess() {
      workspaceClient.clear();
      setRevision((previous) => previous + 1);
      setConfirmation(null);
      if (pathname.startsWith(`${zonesPath}/`)) router.replace(zonesPath);
    },
    onError(error) {
      if (sessionRequired(error)) {
        void authClient.invalidateQueries({ queryKey: identityKey });
      }
    },
  });

  const busy = logout.isPending || reset.isPending || deletion.isPending;
  const actionError = logout.error ?? reset.error;

  return (
    <I18nProvider locale="en" messages={[messages]}>
      <QueryClientProvider client={workspaceClient}>
        <ZoneUiProvider key={revision}>
          <ConsoleShell
            displayName={identity.display_name}
            accountBusy={busy || confirmation !== null}
            onSignOut={() => {
              reset.reset();
              logout.mutate({});
            }}
            onReset={() => {
              logout.reset();
              reset.reset();
              setConfirmation("reset");
            }}
            onDeleteAccount={() => {
              deletion.reset();
              setConfirmation("delete");
            }}
            notifications={
              actionError || reset.data
                ? [
                    {
                      id: "workspace-action",
                      type: actionError ? "error" : "info",
                      ariaRole: actionError ? "alert" : "status",
                      content: actionError
                        ? requestErrorMessage(actionError)
                        : "Hosted zones restored.",
                      dismissible: true,
                      dismissLabel: "Dismiss workspace notification",
                      onDismiss: () => {
                        logout.reset();
                        reset.reset();
                      },
                    },
                  ]
                : undefined
            }
          >
            <div inert={busy || confirmation !== null}>{children}</div>
          </ConsoleShell>
        </ZoneUiProvider>
        <Modal
          visible={confirmation === "reset"}
          header="Reset workspace?"
          onDismiss={() => {
            if (!reset.isPending) setConfirmation(null);
          }}
          closeAriaLabel="Close reset confirmation"
          footer={
            <SpaceBetween direction="horizontal" size="xs">
              <Button
                disabled={reset.isPending}
                onClick={() => setConfirmation(null)}
              >
                Cancel
              </Button>
              <Button
                loading={reset.isPending}
                onClick={() => reset.mutate({ body: {} })}
              >
                Reset workspace
              </Button>
            </SpaceBetween>
          }
        >
          {reset.error
            ? requestErrorMessage(reset.error)
            : "Reset keeps you signed in."}
        </Modal>
        {confirmation === "delete" && (
          <DeleteAccountDialog
            pending={deletion.isPending}
            error={
              deletion.error ? requestErrorMessage(deletion.error) : undefined
            }
            onDismiss={() => {
              deletion.reset();
              setConfirmation(null);
            }}
            onConfirm={(password) => {
              if (!deletion.isPending) {
                deletion.mutate({ body: { confirmation: "DELETE", password } });
              }
            }}
          />
        )}
      </QueryClientProvider>
    </I18nProvider>
  );
}
