import { ApiError } from "@/lib/api/client";

export function recordFieldErrors(error: unknown, recordIndex?: number) {
  const fields: Partial<
    Record<"name" | "record_type" | "ttl" | "values", string>
  > = {};
  if (!(error instanceof ApiError)) return fields;

  for (const detail of error.details) {
    const [source, first, second] = detail.field;
    if (
      source !== "body" ||
      (recordIndex !== undefined && first !== recordIndex)
    )
      continue;
    const field = recordIndex === undefined ? first : second;
    if (
      field === "name" ||
      field === "record_type" ||
      field === "ttl" ||
      field === "values"
    ) {
      fields[field] ??= detail.message;
    }
  }
  return fields;
}
