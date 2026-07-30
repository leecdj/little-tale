import { test } from "node:test";
import assert from "node:assert/strict";
import { isAudioUnlocked, markAudioUnlocked, unlockAudioOnGesture } from "./audioUnlock.ts";

test("초기엔 잠김, mark 후 풀림", () => {
  assert.equal(isAudioUnlocked(), false);
  markAudioUnlocked();
  assert.equal(isAudioUnlocked(), true);
});

test("[T2 키퍼] 브라우저 API 없는 환경에서도 unlockAudioOnGesture는 죽지 않고 언락한다", () => {
  // node엔 Audio/document가 없다 — 키퍼 시작 실패는 무해(graceful)여야 하고 플래그는 서야 한다.
  assert.doesNotThrow(() => unlockAudioOnGesture());
  assert.equal(isAudioUnlocked(), true);
});
