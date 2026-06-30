import { test } from "node:test";
import assert from "node:assert/strict";
import { isAudioUnlocked, markAudioUnlocked } from "./audioUnlock.ts";

test("초기엔 잠김, mark 후 풀림", () => {
  assert.equal(isAudioUnlocked(), false);
  markAudioUnlocked();
  assert.equal(isAudioUnlocked(), true);
});
