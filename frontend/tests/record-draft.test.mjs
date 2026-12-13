import assert from "node:assert/strict";
import { test } from "node:test";
import {
  draftFromRecord,
  emptyDraft,
  parseDraft,
} from "../src/features/dns-records/record-draft.ts";

test("record drafts retain relative names and normalize multiline values", () => {
  const draft = draftFromRecord(
    {
      name: "www.example.com.",
      record_type: "A",
      ttl: 3600,
      values: ["192.0.2.1", "192.0.2.2"],
    },
    "example.com.",
  );
  const result = parseDraft({
    ...draft,
    values: " 192.0.2.1\r\n\r\n192.0.2.2 ",
  });

  assert.equal(result.valid, true);
  assert.deepEqual(result.body, {
    name: "www",
    record_type: "A",
    ttl: 3600,
    values: ["192.0.2.1", "192.0.2.2"],
  });
});

test("apex SOA drafts preserve the stored type and require a single value", () => {
  const draft = draftFromRecord(
    {
      name: "example.com.",
      record_type: "SOA",
      ttl: 900,
      values: ["ns.example.net. admin.example.net. 1 7200 900 1209600 86400"],
    },
    "example.com",
  );

  assert.equal(draft.name, "");
  assert.equal(parseDraft(draft).body.record_type, "SOA");
  assert.equal(parseDraft(draft).valid, true);
  assert.equal(
    parseDraft({ ...draft, values: draft.values + "\nextra" }).valid,
    false,
  );
});

test("TTL must be a whole number within the accepted range", () => {
  const draft = { ...emptyDraft, values: "192.0.2.1" };

  for (const ttl of ["0", "2147483647"]) {
    assert.equal(parseDraft({ ...draft, ttl }).ttlValid, true);
  }
  for (const ttl of ["", "-1", "1.5", "2147483648"]) {
    assert.equal(parseDraft({ ...draft, ttl }).ttlValid, false);
  }
});
