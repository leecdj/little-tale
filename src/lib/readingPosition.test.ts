import { test } from "node:test";
import assert from "node:assert/strict";
import {
  APPENDIX_GAP_RATIO,
  appendixStartPercent,
  barPercentToPage,
  barSlotWidth,
  lockZoneStartPercent,
  pageToBarPercent,
  resolveJumpTarget,
} from "./readingPosition.ts";

// 슬롯 모델: 표지(0) + 본문(1..N) + 부록(N+1..N+A). 부록이 있으면 본문과 부록 사이에
// APPENDIX_GAP_RATIO 만큼 시각적 간극이 들어간다(= 부록이 "떨어져 붙어 있다"는 신호).
//
// ⚠️ 본문 페이지 수(N)는 인자다 — 20이든 15든 같은 식이 성립해야 한다(부록 스펙 S11).

test("왕복 보존: 모든 페이지에서 percent→page가 원래 페이지로 돌아온다 (부록 없음)", () => {
  for (let p = 0; p <= 20; p++) {
    const pct = pageToBarPercent(p, 20, 0);
    assert.equal(barPercentToPage(pct, 20, 0), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("왕복 보존: 부록 5장이 붙어도 표지~부록끝 전 구간에서 보존된다", () => {
  for (let p = 0; p <= 25; p++) {
    const pct = pageToBarPercent(p, 20, 5);
    assert.equal(barPercentToPage(pct, 20, 5), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("왕복 보존: 본문이 15장이어도 성립한다 — 본문 길이에 결합돼 있지 않다", () => {
  for (let p = 0; p <= 20; p++) {
    const pct = pageToBarPercent(p, 15, 5);
    assert.equal(barPercentToPage(pct, 15, 5), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("부록이 없으면 간극이 0이라 슬롯 폭이 1/(1+N)", () => {
  assert.equal(barSlotWidth(20, 0), 1 / 21);
  assert.equal(appendixStartPercent(20, 0), null);
});

test("부록이 있으면 슬롯 폭이 간극만큼 줄고, 부록 구간 시작 위치가 나온다", () => {
  const w = barSlotWidth(20, 5);
  assert.equal(w, (1 - APPENDIX_GAP_RATIO) / 26);
  const start = appendixStartPercent(20, 5);
  assert.ok(start !== null);
  // 부록 첫 장(21)의 중심은 부록 구간 시작보다 오른쪽에 있다
  assert.ok(pageToBarPercent(21, 20, 5) > start!);
});

test("간극 구간 탭: 왼쪽 절반은 본문 마지막, 오른쪽 절반은 부록 첫 장으로 스냅", () => {
  const w = barSlotWidth(20, 5);
  const storyEnd = (1 + 20) * w; // 본문 구간 오른쪽 끝(0~1)
  const leftOfGap = (storyEnd + APPENDIX_GAP_RATIO * 0.25) * 100;
  const rightOfGap = (storyEnd + APPENDIX_GAP_RATIO * 0.75) * 100;
  assert.equal(barPercentToPage(leftOfGap, 20, 5), 20);
  assert.equal(barPercentToPage(rightOfGap, 20, 5), 21);
});

test("범위 밖 percent는 clamp된다 — 바 밖을 눌러도 죽지 않는다", () => {
  assert.equal(barPercentToPage(-50, 20, 0), 0);
  assert.equal(barPercentToPage(150, 20, 0), 20);
  assert.equal(barPercentToPage(150, 20, 5), 25);
});

test("미결제: 잠긴 페이지를 요청하면 CTA 게이트 페이지로 보낸다", () => {
  // 무료 4장 → 5쪽 이후는 잠김. 게이트 페이지 = 5(마지막 무료 다음).
  assert.equal(resolveJumpTarget(12, 4, false), 5);
  assert.equal(resolveJumpTarget(5, 4, false), 5);
});

test("미결제: 무료 구간 안이면 요청한 페이지 그대로 간다", () => {
  assert.equal(resolveJumpTarget(0, 4, false), 0);
  assert.equal(resolveJumpTarget(4, 4, false), 4);
});

test("결제자는 어디로든 그대로 간다 — 음성 대조(미결제와 같은 입력이 다른 결과)", () => {
  assert.equal(resolveJumpTarget(12, 4, true), 12);
  assert.notEqual(resolveJumpTarget(12, 4, true), resolveJumpTarget(12, 4, false));
});

test("잠금 구간 시작 위치: 결제자는 null, 미결제는 무료 마지막 슬롯의 오른쪽 끝", () => {
  assert.equal(lockZoneStartPercent(4, 20, 0, true), null);
  const pct = lockZoneStartPercent(4, 20, 0, false);
  assert.ok(pct !== null);
  // 마지막 무료 페이지(4)의 중심보다 오른쪽, 첫 잠금 페이지(5)의 중심보다 왼쪽
  assert.ok(pct! > pageToBarPercent(4, 20, 0));
  assert.ok(pct! < pageToBarPercent(5, 20, 0));
});

// ── 부록 티저(Phase 2d) — 무료 유저의 도달 경로 ──
test("무료 유저도 **부록 슬롯 1**로는 점프할 수 있다 — 없으면 티저에 도달할 길이 0이다", () => {
  assert.equal(resolveJumpTarget(21, 4, false, { appendixEntry: 21 }), 21);
});

test("무료 유저의 부록 슬롯 2 이상 점프는 슬롯 1로 모인다 — 잠긴 곳으로 안 보낸다", () => {
  for (const p of [22, 23, 24, 25]) {
    assert.equal(resolveJumpTarget(p, 4, false, { appendixEntry: 21 }), 21, `${p}쪽`);
  }
});

test("무료 유저의 **본문** 잠금 구간은 그대로 CTA 게이트로 — 기존 정책 불변", () => {
  assert.equal(resolveJumpTarget(12, 4, false, { appendixEntry: 21 }), 5);
});

test("결제자는 어디로든 그대로", () => {
  assert.equal(resolveJumpTarget(24, 4, true, { appendixEntry: 21 }), 24);
});

test("음성 대조: appendixEntry가 없으면 예전과 완전히 같다(회귀 0)", () => {
  assert.equal(resolveJumpTarget(21, 4, false), 5);
  assert.equal(resolveJumpTarget(12, 4, false), 5);
  assert.equal(resolveJumpTarget(4, 4, false), 4);
});
