import createFetchClient from "openapi-fetch";
import createQueryClient from "openapi-react-query";
import type { paths } from "./generated";

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const fetchClient = createFetchClient<paths>({
  credentials: "same-origin",
});

fetchClient.use({
  onError({ error, request }) {
    if (request.signal.aborted) {
      return;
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
        throw new ApiError(error.code, error.message, response.status);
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
