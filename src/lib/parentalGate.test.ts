import { test } from "node:test";
import assert from "node:assert/strict";
import { PARENTAL_HOLD_MS, holdProgress, isHoldComplete } from "./parentalGate.ts";

test("시작 전엔 진행률 0, 완료 아님", () => {
  assert.equal(holdProgress(null, 1000), 0);
  assert.equal(isHoldComplete(null, 999999), false);
});

test("홀드 중 진행률은 0~1로 단조 증가·클램프", () => {
  const t0 = 10_000;
  assert.equal(holdProgress(t0, t0), 0);
  assert.equal(holdProgress(t0, t0 + PARENTAL_HOLD_MS / 2), 0.5);
  assert.equal(holdProgress(t0, t0 + PARENTAL_HOLD_MS), 1);
  assert.equal(holdProgress(t0, t0 + PARENTAL_HOLD_MS * 3), 1);
  // 시계 역행(모바일 백그라운드 복귀 등)에도 음수가 새지 않는다
  assert.equal(holdProgress(t0, t0 - 500), 0);
});

test("완료 판정은 정확히 PARENTAL_HOLD_MS 경계에서 참이 된다", () => {
  const t0 = 5_000;
  assert.equal(isHoldComplete(t0, t0 + PARENTAL_HOLD_MS - 1), false);
  assert.equal(isHoldComplete(t0, t0 + PARENTAL_HOLD_MS), true);
});
