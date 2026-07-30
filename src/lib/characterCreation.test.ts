import test from "node:test";
import assert from "node:assert/strict";
import {
  randomCharacterPick,
  hydrateSignature,
  CHARACTER_TYPES,
  SIGNATURE_ITEMS,
  ACCENT_COLORS,
} from "./characterCreation.ts";

// ── randomCharacterPick ─────────────────────────────────────────────────────

test("randomCharacterPick: 주입 rand로 결정적 — 항상 유효 범위의 조합", () => {
  const pick = randomCharacterPick(() => 0);
  assert.equal(pick.type, CHARACTER_TYPES[0].value);
  assert.equal(pick.signatureIndex, 0);
  assert.equal(pick.accentColor, ACCENT_COLORS[0].value);
});

test("randomCharacterPick: rand 최댓값 근처에서도 배열 범위 안", () => {
  const pick = randomCharacterPick(() => 0.999999);
  assert.equal(pick.type, CHARACTER_TYPES[CHARACTER_TYPES.length - 1].value);
  assert.equal(pick.signatureIndex, SIGNATURE_ITEMS.length - 1);
  assert.equal(pick.accentColor, ACCENT_COLORS[ACCENT_COLORS.length - 1].value);
});

test("randomCharacterPick: 현재 조합과 동일하면 1회 재추첨 — '눌렀는데 그대로' 방지", () => {
  // 첫 draw는 current와 동일(모두 0), 재추첨은 다른 값이 나오게 rand 시퀀스 구성
  const seq = [0, 0, 0, /* redraw */ 0.5, 0.5, 0.5];
  let i = 0;
  const pick = randomCharacterPick(() => seq[i++], {
    type: CHARACTER_TYPES[0].value,
    signatureIndex: 0,
    accentColor: ACCENT_COLORS[0].value,
  });
  assert.notEqual(pick.signatureIndex, 0);
});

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
