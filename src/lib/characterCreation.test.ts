import test from "node:test";
import assert from "node:assert/strict";
import { hydrateSignature, SIGNATURE_ITEMS } from "./characterCreation.ts";

// ── hydrateSignature (재마운트 하이드레이션 — 설계검토 실증 결함) ────────────

test("hydrateSignature: 프리셋 라벨 → 인덱스 역매핑 (왕관이 뒤로가기 후에도 왕관)", () => {
  assert.deepEqual(hydrateSignature("왕관"), { index: SIGNATURE_ITEMS.findIndex((s) => s.label === "왕관"), custom: "" });
});

test("hydrateSignature: 자유입력 → custom 보존 (별 목걸이가 유실되지 않는다)", () => {
  assert.deepEqual(hydrateSignature("별 목걸이"), { index: null, custom: "별 목걸이" });
});

test("hydrateSignature: 미선택/공백 → 초기 상태", () => {
  assert.deepEqual(hydrateSignature(undefined), { index: null, custom: "" });
  assert.deepEqual(hydrateSignature("  "), { index: null, custom: "" });
});

test("hydrateSignature: 모든 프리셋 라벨이 왕복 가능 (라벨↔인덱스 전수)", () => {
  for (let i = 0; i < SIGNATURE_ITEMS.length; i++) {
    assert.deepEqual(hydrateSignature(SIGNATURE_ITEMS[i].label), { index: i, custom: "" });
  }
});
