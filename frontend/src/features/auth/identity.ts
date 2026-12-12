"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiError, api } from "@/lib/api/client";

const identityQuery = api.queryOptions("get", "/api/auth/me");
export const identityKey = identityQuery.queryKey;

export function sessionRequired(error: unknown) {
  return error instanceof ApiError && error.status === 401;
}

export function requestErrorMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "The request failed.";
}

export function useIdentity() {
  return useQuery({
    queryKey: identityKey,
    retry: false,
    async queryFn(context) {
      try {
        return await identityQuery.queryFn(context);
      } catch (error) {
        if (sessionRequired(error)) {
          return null;
        }
        throw error;
      }
    },
  });
}
