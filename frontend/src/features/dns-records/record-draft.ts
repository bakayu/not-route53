import type { components } from "@/lib/api/generated";
import type { DnsRecord, RecordType } from "./records";

export type CreateBody = components["schemas"]["RecordCreate"];
export type StoredRecordType = DnsRecord["record_type"];
export const emptyDraft: RecordDraft = {
  name: "",
  type: "A",
  ttl: "300",
  values: "",
};

export function isEmptyDraft({ name, type, ttl, values }: RecordDraft) {
  return !name && !values && ttl === emptyDraft.ttl && type === emptyDraft.type;
}

export function draftFromRecord(
  record: DnsRecord,
  zoneName?: string,
): RecordDraft<StoredRecordType> {
  const apex = zoneName?.replace(/\.$/, "") + ".";
  const name = !zoneName
    ? record.name
    : record.name === apex
      ? ""
      : record.name.endsWith("." + apex)
        ? record.name.slice(0, -apex.length - 1)
        : record.name;
  return {
    name,
    type: record.record_type,
    ttl: String(record.ttl),
    values: record.values.join("\n"),
  };
}

export type RecordDraft<Type = RecordType> = {
  name: string;
  type: Type;
  ttl: string;
  values: string;
};
export function parseDraft<Type extends StoredRecordType>({
  name,
  values,
  ttl,
  type,
}: RecordDraft<Type>) {
  const lines = values
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const ttlValue = Number(ttl);
  const ttlValid = /^\d+$/.test(ttl) && ttlValue <= 2147483647;
  const nameValid = name.length <= 254;
  const valuesValid =
    lines.length > 0 &&
    lines.length <= 50 &&
    lines.every((line) => line.length <= 1024) &&
    ((type !== "SOA" && type !== "CNAME") || lines.length === 1);

  return {
    valid: ttlValid && nameValid && valuesValid,
    ttlValid,
    nameValid,
    valuesValid,
    body: {
      name: name.trim(),
      record_type: type,
      ttl: ttlValue,
      values: lines,
    },
  };
}
