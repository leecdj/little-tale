import { test } from "node:test";
import assert from "node:assert/strict";
import { isDialogueEnrichmentEnabled, isStoryGenV2Enabled, isBeatEnrichEnabled, isCompanionChatEnabled } from "./featureFlags.ts";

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

test("STORY_GEN_V2: on/true/1 이면 ON", () => {
  for (const v of ["on", "true", "1", "ON"]) {
    assert.equal(isStoryGenV2Enabled(envWith(v)), true, v);
  }
});
test("STORY_GEN_V2: 미설정/off면 OFF", () => {
  assert.equal(isStoryGenV2Enabled(envWith(undefined)), false);
  assert.equal(isStoryGenV2Enabled(envWith("off")), false);
});

test("BEAT_ENRICH_ENABLED: 기본 OFF, on/true/1이면 ON", () => {
  assert.equal(isBeatEnrichEnabled(envWith(undefined)), false);
  assert.equal(isBeatEnrichEnabled(envWith("off")), false);
  for (const v of ["on", "true", "1", "ON"]) assert.equal(isBeatEnrichEnabled(envWith(v)), true, v);
});

test("COMPANION_CHAT: 미설정 OFF / on-true-1 ON", () => {
  assert.equal(isCompanionChatEnabled(envWith(undefined)), false);
  assert.equal(isCompanionChatEnabled(envWith("on")), true);
  assert.equal(isCompanionChatEnabled(envWith("off")), false);
});
