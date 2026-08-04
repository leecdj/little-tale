import { test } from "node:test";
import assert from "node:assert/strict";
import {
  appendixLockStartPercent,
  appendixSlotToPercent,
  barPercentToPage,
  barSlotWidth,
  lockZoneStartPercent,
  pageToBarPercent,
  percentToAppendixSlot,
  resolveJumpTarget,
} from "./readingPosition.ts";

// 트랙이 둘이다 — 본문 트랙(표지 0 + 본문 1..N)과 부록 트랙(슬롯 1..A)이 서로 독립이다.
// 잠금도 트랙마다 따로 계산된다. 그래야 "무료 부록 슬롯이 잠겨 보이던" 옛 결함이 안 돌아온다.
//
// ⚠️ 본문 페이지 수(N)·부록 장수(A)는 인자다 — 20/5든 15/5든 같은 식이 성립해야 한다(스펙 S11).

/* ── 본문 트랙 ───────────────────────────────────────────── */

test("왕복 보존: 표지~마지막 본문 전 구간에서 percent→page가 원래 페이지로 돌아온다", () => {
  for (let p = 0; p <= 20; p++) {
    const pct = pageToBarPercent(p, 20);
    assert.equal(barPercentToPage(pct, 20), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("왕복 보존: 본문이 15장이어도 성립한다 — 본문 길이에 결합돼 있지 않다", () => {
  for (let p = 0; p <= 15; p++) {
    const pct = pageToBarPercent(p, 15);
    assert.equal(barPercentToPage(pct, 15), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("슬롯 폭은 1/(1+N) — 표지가 한 슬롯을 갖는다", () => {
  assert.equal(barSlotWidth(20), 1 / 21);
  assert.equal(barSlotWidth(15), 1 / 16);
});

test("범위 밖 percent는 clamp된다 — 바 밖을 눌러도 죽지 않는다", () => {
  assert.equal(barPercentToPage(-50, 20), 0);
  assert.equal(barPercentToPage(150, 20), 20);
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

test("본문 잠금 시작 위치: 결제자는 null, 미결제는 무료 마지막 슬롯의 오른쪽 끝", () => {
  assert.equal(lockZoneStartPercent(4, 20, true), null);
  const pct = lockZoneStartPercent(4, 20, false);
  assert.ok(pct !== null);
  // 마지막 무료 페이지(4)의 중심보다 오른쪽, 첫 잠금 페이지(5)의 중심보다 왼쪽
  assert.ok(pct! > pageToBarPercent(4, 20));
  assert.ok(pct! < pageToBarPercent(5, 20));
});

test("무료가 본문 전체를 덮으면 잠금 구간이 없다 — 빈 자물쇠 띠를 그리지 않는다", () => {
  assert.equal(lockZoneStartPercent(20, 20, false), null);
});

/* ── 부록 트랙 ───────────────────────────────────────────── */

test("왕복 보존: 모든 부록 슬롯에서 percent→slot이 원래 슬롯으로 돌아온다", () => {
  for (let s = 1; s <= 5; s++) {
    const pct = appendixSlotToPercent(s, 5);
    assert.equal(percentToAppendixSlot(pct, 5), s, `slot ${s} 왕복 실패 (pct=${pct})`);
  }
});

test("부록 트랙엔 표지 슬롯이 없다 — 첫 슬롯 중심이 1/(2A)", () => {
  assert.equal(appendixSlotToPercent(1, 5), 10);
  assert.equal(appendixSlotToPercent(5, 5), 90);
});

test("부록 트랙도 범위 밖 입력을 clamp한다", () => {
  assert.equal(percentToAppendixSlot(-30, 5), 1);
  assert.equal(percentToAppendixSlot(400, 5), 5);
  assert.equal(appendixSlotToPercent(0, 5), appendixSlotToPercent(1, 5));
  assert.equal(appendixSlotToPercent(99, 5), appendixSlotToPercent(5, 5));
});

test("🔴 무료 슬롯 1은 잠금 구간 **밖**이다 — 옛 구조가 여기서 거짓말을 했다", () => {
  const lock = appendixLockStartPercent(1, 5, false);
  assert.ok(lock !== null);
  // 슬롯 1의 중심(10%)은 잠금 시작(20%)보다 왼쪽 = 열려 있다
  assert.ok(appendixSlotToPercent(1, 5) < lock!, "슬롯 1이 잠금색 아래 있으면 안 된다");
  // 슬롯 2의 중심(30%)은 잠금 시작보다 오른쪽 = 잠겨 있다
  assert.ok(appendixSlotToPercent(2, 5) > lock!);
});

test("부록 잠금은 **부록 장수** 기준이다 — 본문 길이가 바뀌어도 자리가 안 움직인다", () => {
  // 본문 20이든 15든 부록 트랙은 부록 장수만 안다(인자에 본문이 아예 없다).
  assert.equal(appendixLockStartPercent(1, 5, false), 20);
});

test("결제자·부록 없음·전부 무료면 부록 잠금 구간이 없다", () => {
  assert.equal(appendixLockStartPercent(1, 5, true), null);
  assert.equal(appendixLockStartPercent(1, 0, false), null);
  assert.equal(appendixLockStartPercent(5, 5, false), null);
});

test("음성 대조: 본문 잠금과 부록 잠금은 서로 다른 자리를 가리킨다", () => {
  // 옛 구조에서는 하나의 잠금이 두 구간을 함께 덮어 이 구분 자체가 불가능했다.
  const story = lockZoneStartPercent(4, 20, false);
  const apx = appendixLockStartPercent(1, 5, false);
  assert.ok(story !== null && apx !== null);
  assert.notEqual(story, apx);
});
