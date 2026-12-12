"use client";

import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Container from "@cloudscape-design/components/container";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  identityKey,
  requestErrorMessage,
  useIdentity,
} from "@/features/auth/identity";
import { api } from "@/lib/api/client";
import styles from "./login.module.css";

export function LoginForm({
  registration = false,
}: {
  registration?: boolean;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const identity = useIdentity();
  const client = useQueryClient();
  const router = useRouter();
  const auth = api.useMutation(
    "post",
    registration ? "/api/auth/register" : "/api/auth/login",
    {
      gcTime: 0,
      async onSuccess(user) {
        await client.cancelQueries({ queryKey: identityKey });
        client.setQueryData(identityKey, user);
      },
    },
  );

  useEffect(() => {
    if (identity.data) {
      const requested = new URLSearchParams(window.location.search).get("next");
      const next =
        requested && /^\/route53(?:\/[\w-]+)*$/.test(requested)
          ? requested
          : "/route53";
      router.replace(next);
    }
  }, [identity.data, router]);

  const usernameValid = /^[a-zA-Z0-9_.-]{3,32}$/.test(username.trim());
  const length = [...password].length;
  const passwordValid = length >= 8 && length <= 128;
  const matches = !registration || password === confirmation;
  const pending =
    identity.isPending || auth.isPending || Boolean(identity.data);
  const alternatePath = registration ? "/login" : "/register";

  return (
    <main className={styles.main}>
      <Container
        header={
          <Header variant="h1">
            {registration ? "Create demo account" : "Sign in to Route 53"}
          </Header>
        }
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!pending && usernameValid && passwordValid && matches) {
              auth.mutate({ body: { username: username.trim(), password } });
            }
          }}
        >
          <SpaceBetween size="l">
            {auth.isError && (
              <Alert type="error">{requestErrorMessage(auth.error)}</Alert>
            )}
            <FormField
              label="Username"
              errorText={
                submitted && !usernameValid
                  ? "Use 3–32 letters, numbers, periods, hyphens, or underscores."
                  : undefined
              }
            >
              <Input
                name="username"
                value={username}
                onChange={({ detail }) => setUsername(detail.value)}
                autoComplete="username"
                disabled={pending}
              />
            </FormField>
            <FormField
              label="Password"
              errorText={
                submitted && !passwordValid
                  ? "Use 8–128 characters."
                  : undefined
              }
            >
              <Input
                name="password"
                type="password"
                value={password}
                onChange={({ detail }) => setPassword(detail.value)}
                autoComplete={
                  registration ? "new-password" : "current-password"
                }
                disabled={pending}
              />
            </FormField>
            {registration && (
              <FormField
                label="Confirm password"
                errorText={
                  submitted && !matches ? "Passwords must match." : undefined
                }
              >
                <Input
                  name="password-confirmation"
                  type="password"
                  value={confirmation}
                  onChange={({ detail }) => setConfirmation(detail.value)}
                  autoComplete="new-password"
                  disabled={pending}
                />
              </FormField>
            )}
            <SpaceBetween direction="horizontal" size="m">
              <Button formAction="submit" loading={pending}>
                {registration ? "Create account" : "Sign in"}
              </Button>
              <Link
                href={alternatePath}
                onNavigate={(event) => {
                  const next = new URLSearchParams(window.location.search).get(
                    "next",
                  );
                  if (next !== null) {
                    event.preventDefault();
                    router.push(
                      `${alternatePath}?next=${encodeURIComponent(next)}`,
                    );
                  }
                }}
              >
                {registration ? "Back to sign in" : "Create demo account"}
              </Link>
            </SpaceBetween>
          </SpaceBetween>
        </form>
      </Container>
    </main>
  );
}
