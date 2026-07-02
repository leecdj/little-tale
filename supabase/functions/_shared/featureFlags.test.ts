import { test } from "node:test";
import assert from "node:assert/strict";
import { isDialogueEnrichmentEnabled } from "./featureFlags.ts";

const envWith = (v?: string) => ({ get: (_k: string) => v });

test("flag: 미설정이면 OFF", () => {
  assert.equal(isDialogueEnrichmentEnabled(envWith(undefined)), false);
});
test("flag: on/true/1 이면 ON", () => {
  for (const v of ["on", "true", "1", "ON", "True"]) {
    assert.equal(isDialogueEnrichmentEnabled(envWith(v)), true, v);
  }
});
test("flag: off/기타 문자열이면 OFF", () => {
  for (const v of ["off", "false", "0", "", "maybe"]) {
    assert.equal(isDialogueEnrichmentEnabled(envWith(v)), false, v);
  }
});
