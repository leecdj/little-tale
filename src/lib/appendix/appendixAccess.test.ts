import { test } from "node:test";
import assert from "node:assert/strict";
import { FREE_APPENDIX_SLOT, appendixEntryPage, isSlotUnlocked, stageGrowth } from "./appendixAccess.ts";

test("무료 유저는 슬롯 1만 연다 — D8 '슬롯 1 한 장 통째로 무료'", () => {
  assert.equal(FREE_APPENDIX_SLOT, 1);
  assert.equal(isSlotUnlocked(1, false), true);
  for (const s of [2, 3, 4, 5]) assert.equal(isSlotUnlocked(s, false), false, `슬롯 ${s}`);
});

test("결제자는 다섯 장 전부 연다", () => {
  for (const s of [1, 2, 3, 4, 5]) assert.equal(isSlotUnlocked(s, true), true);
});

test("무대는 **푼 만큼** 자란다 — 페이지를 넘긴 것과 무관하다", () => {
  assert.equal(stageGrowth([]), 1);
  assert.equal(stageGrowth([1]), 2);
  assert.equal(stageGrowth([1, 2]), 3);
  assert.equal(stageGrowth([1, 2, 3, 4]), 5);
});

test("성장은 5에서 멈추고, 순서가 뒤죽박죽이어도 개수로 센다", () => {
  assert.equal(stageGrowth([1, 2, 3, 4, 5]), 5);
  assert.equal(stageGrowth([3, 1]), 3);
});

test("중복 완주는 한 번으로 센다 — 다시 풀어도 무대가 더 자라지 않는다", () => {
  assert.equal(stageGrowth([1, 1, 1]), 2);
});

test("부록 진입 페이지 = 본문 다음 장. 본문이 15장이어도 성립한다(S11)", () => {
  assert.equal(appendixEntryPage(20), 21);
  assert.equal(appendixEntryPage(15), 16);
});
