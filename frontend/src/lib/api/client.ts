import createFetchClient from "openapi-fetch";
import createQueryClient from "openapi-react-query";
import type { components, paths } from "./generated";

type FieldError = components["schemas"]["FieldError"];

function isFieldError(value: unknown): value is FieldError {
  return (
    !!value &&
    typeof value === "object" &&
    "code" in value &&
    typeof value.code === "string" &&
    "message" in value &&
    typeof value.message === "string" &&
    "field" in value &&
    Array.isArray(value.field) &&
    value.field.every(
      (part: unknown) => typeof part === "string" || Number.isInteger(part),
    )
  );
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
    readonly details: readonly FieldError[] = [],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const fetchClient = createFetchClient<paths>({
  credentials: "same-origin",
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (
      !["/api/auth/me", "/api/auth/login", "/api/auth/register"].includes(path)
    ) {
      return fetch(request);
    }
    return fetch(request, {
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
    });
  },
});

fetchClient.use({
  onError({ error, request }) {
    if (request.signal.aborted) {
      return;
    }
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return new ApiError(
        "AUTH_TIMEOUT",
        request.method === "GET"
          ? "Session check timed out. Check your connection and retry."
          : "The request timed out. Reload to check whether you signed in.",
      );
    }
    if (error instanceof Error) {
      return new ApiError("NETWORK_ERROR", "Could not reach the API.");
    }
  },
  async onResponse({ response }) {
    if (response.ok) {
      return;
    }

    const body: unknown = await response.json().catch(() => null);
    if (body && typeof body === "object" && "error" in body) {
      const error = body.error;
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        typeof error.code === "string" &&
        "message" in error &&
        typeof error.message === "string"
      ) {
        const details =
          "details" in error && Array.isArray(error.details)
            ? error.details.filter(isFieldError)
            : [];
        throw new ApiError(error.code, error.message, response.status, details);
      }
    }

    throw new ApiError(
      "HTTP_ERROR",
      "The API request failed.",
      response.status,
    );
  },
});

export const api = createQueryClient(fetchClient);

export function requestErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "The request failed.";
}
