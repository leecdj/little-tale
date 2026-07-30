import { test } from "node:test";
import assert from "node:assert/strict";
import { armUnlockOnFirstGesture, isAudioUnlocked, markAudioUnlocked, resetAudioUnlockForTest } from "./audioUnlock.ts";

function fakeTarget() {
  const handlers = new Map<string, () => void>();
  return {
    addEventListener: (t: string, h: () => void) => void handlers.set(t, h),
    removeEventListener: (t: string) => void handlers.delete(t),
    fire: (t: string) => handlers.get(t)?.(),
    count: () => handlers.size,
  };
}

test("이미 언락돼 있으면 리스너를 달지 않는다 — 정상 경로에 비용 0", () => {
  resetAudioUnlockForTest();
  markAudioUnlocked();
  const t = fakeTarget();
  armUnlockOnFirstGesture(t);
  assert.equal(t.count(), 0);
  resetAudioUnlockForTest();
});

test("언락 전이면 제스처 3종에 달고, 첫 제스처에서 언락한 뒤 스스로 떼어낸다", () => {
  resetAudioUnlockForTest();
  const t = fakeTarget();
  armUnlockOnFirstGesture(t);
  assert.equal(t.count(), 3, "pointerdown·touchstart·keydown");
  assert.equal(isAudioUnlocked(), false);
  t.fire("pointerdown");
  assert.equal(isAudioUnlocked(), true, "첫 제스처에서 언락돼야 iOS가 Q1 음성을 허용한다");
  assert.equal(t.count(), 0, "언락 후 리스너가 남으면 매 탭마다 언락 루틴이 돈다");
  resetAudioUnlockForTest();
});

test("정리 함수는 제스처 전에도 리스너를 떼어낸다 (언마운트)", () => {
  resetAudioUnlockForTest();
  const t = fakeTarget();
  const off = armUnlockOnFirstGesture(t);
  off();
  assert.equal(t.count(), 0);
  resetAudioUnlockForTest();
});

test("대상이 없으면(SSR 등) 죽지 않는다", () => {
  resetAudioUnlockForTest();
  assert.doesNotThrow(() => armUnlockOnFirstGesture(null)());
  resetAudioUnlockForTest();
});
