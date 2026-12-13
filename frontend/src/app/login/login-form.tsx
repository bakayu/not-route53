"use client";

import { useDocumentation } from "@/lib/documentation";
import { AwsLogo, disclaimer } from "@/components/branding";
import Alert from "@cloudscape-design/components/alert";
import Button from "@cloudscape-design/components/button";
import Checkbox from "@cloudscape-design/components/checkbox";
import FormField from "@cloudscape-design/components/form-field";
import Header from "@cloudscape-design/components/header";
import Input from "@cloudscape-design/components/input";
import SpaceBetween from "@cloudscape-design/components/space-between";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { identityKey, useIdentity } from "@/features/auth/identity";
import { api, requestErrorMessage } from "@/lib/api/client";
import styles from "./login.module.css";

const orange = { default: "#ff9900", hover: "#ec8900", active: "#df8000" };
const submitStyle = {
  root: {
    background: orange,
    borderColor: orange,
    borderRadius: "24px",
    color: { default: "#16191f", hover: "#16191f", active: "#16191f" },
  },
};

export function LoginForm({
  registration = false,
}: {
  registration?: boolean;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { demoUrl } = useDocumentation();
  const identity = useIdentity();
  const client = useQueryClient();
  const router = useRouter();
  const auth = api.useMutation(
    "post",
    registration ? "/api/auth/register" : "/api/auth/login",
    {
      gcTime: 0,
      networkMode: "always",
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
    identity.isPending ||
    identity.isError ||
    auth.isPending ||
    Boolean(identity.data);
  const alternatePath = registration ? "/login" : "/register";

  return (
    <main className={styles.main}>
      <div className={styles.content}>
        <div className={styles.brand}>
          <AwsLogo width={84} />
        </div>
        <Alert type="info" header="Route53 Clone">
          Use a separate username and password for this clone. Do not enter your
          AWS credentials.
        </Alert>
        <div className={styles.layout}>
          <section className={styles.card}>
            <Header variant="h1">
              {registration ? "Create an account" : "Sign in"}
            </Header>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                setSubmitted(true);
                if (!pending && usernameValid && passwordValid && matches) {
                  auth.mutate({
                    body: { username: username.trim(), password },
                  });
                }
              }}
            >
              <SpaceBetween size="l">
                {identity.isPending && (
                  <div role="status">Checking session</div>
                )}
                {identity.isError && (
                  <Alert
                    type="error"
                    action={
                      <Button
                        formAction="none"
                        loading={identity.isFetching}
                        onClick={() => void identity.refetch()}
                      >
                        Retry
                      </Button>
                    }
                  >
                    {requestErrorMessage(identity.error)}
                  </Alert>
                )}
                {auth.isError && (
                  <Alert type="error">{requestErrorMessage(auth.error)}</Alert>
                )}
                <FormField
                  label="Username"
                  constraintText={
                    registration
                      ? "3–32 letters, numbers, periods, hyphens or underscores."
                      : undefined
                  }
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
                  constraintText={
                    registration ? "8–128 characters." : undefined
                  }
                  errorText={
                    submitted && !passwordValid
                      ? "Use 8–128 characters."
                      : undefined
                  }
                >
                  <Input
                    name="password"
                    type={showPassword ? "text" : "password"}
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
                      submitted && !matches
                        ? "Passwords must match."
                        : undefined
                    }
                  >
                    <Input
                      name="password-confirmation"
                      type={showPassword ? "text" : "password"}
                      value={confirmation}
                      onChange={({ detail }) => setConfirmation(detail.value)}
                      autoComplete="new-password"
                      disabled={pending}
                    />
                  </FormField>
                )}
                <Checkbox
                  checked={showPassword}
                  onChange={({ detail }) => setShowPassword(detail.checked)}
                >
                  Show password
                </Checkbox>

                <Button
                  variant="primary"
                  style={submitStyle}
                  fullWidth
                  formAction="submit"
                  disabled={pending}
                  loading={auth.isPending}
                >
                  {registration ? "Create account" : "Sign in"}
                </Button>
                <Link
                  className={styles.alternate}
                  href={alternatePath}
                  onNavigate={(event) => {
                    const next = new URLSearchParams(
                      window.location.search,
                    ).get("next");
                    if (next !== null) {
                      event.preventDefault();
                      router.push(
                        `${alternatePath}?next=${encodeURIComponent(next)}`,
                      );
                    }
                  }}
                >
                  {registration ? "Back to sign in" : "Create an account"}
                </Link>
              </SpaceBetween>
            </form>
          </section>
          <video
            className={styles.photo}
            aria-hidden="true"
            autoPlay
            muted
            loop
            playsInline
            poster="/pfp.webp"
            width={640}
            height={640}
          >
            <source
              src="/pfp.mp4"
              type="video/mp4"
              media="(prefers-reduced-motion: no-preference)"
            />
          </video>
        </div>
      </div>
      <footer className={styles.footer}>
        {disclaimer}{" "}
        <a
          href={demoUrl(registration ? "register" : "signIn")}
          target="_blank"
          rel="noopener noreferrer"
        >
          {registration ? "Registration demo" : "Sign-in demo"}
        </a>
      </footer>
    </main>
  );
}
