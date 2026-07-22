import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeLastFreeFlipIndex,
  computeTotalFlipPages,
  flipIndexToStoryPage,
  shouldOpenPaywallOnNext,
  storyPageToFlipIndex,
} from "./previewFlipIndex.ts";

test("desktop: flip index maps image+text pairs", () => {
  const total = computeTotalFlipPages(20, false);
  assert.equal(total, 42);
  assert.equal(flipIndexToStoryPage(1, total, false), 1);
  assert.equal(flipIndexToStoryPage(2, total, false), 1);
  assert.equal(flipIndexToStoryPage(3, total, false), 2);
  assert.equal(storyPageToFlipIndex(2, false), 3);
});

test("mobile spread: one flip per story page", () => {
  const total = computeTotalFlipPages(20, true);
  assert.equal(total, 22);
  assert.equal(flipIndexToStoryPage(1, total, true), 1);
  assert.equal(flipIndexToStoryPage(2, total, true), 2);
  assert.equal(storyPageToFlipIndex(3, true), 3);
  assert.equal(computeLastFreeFlipIndex(2, true), 2);
  assert.equal(computeLastFreeFlipIndex(2, false), 4);
});

test("shouldOpenPaywallOnNext: 마지막 무료 페이지(p4)에서는 넘겨서 CTA 페이지(p5)를 보여준다", () => {
  const lastFree = computeLastFreeFlipIndex(4, true); // 4 (mobile spread, p4)
  // p3(무료 중간): 넘김
  assert.equal(shouldOpenPaywallOnNext(3, lastFree, false), false);
  // p4(마지막 무료): 넘김 — 정책 변경. 모달이 아니라 p5 CTA 페이지로 이동
  assert.equal(shouldOpenPaywallOnNext(4, lastFree, false), false);
  // p5(CTA 페이지)에서 더 넘기려 함: 모달
  assert.equal(shouldOpenPaywallOnNext(5, lastFree, false), true);
  // p6(desync로 더 앞선 경우)에서도: 모달
  assert.equal(shouldOpenPaywallOnNext(6, lastFree, false), true);
});

test("shouldOpenPaywallOnNext: 결제 완료면 어느 페이지에서도 모달 안 뜬다", () => {
  const lastFree = computeLastFreeFlipIndex(4, true);
  assert.equal(shouldOpenPaywallOnNext(5, lastFree, true), false);
  assert.equal(shouldOpenPaywallOnNext(10, lastFree, true), false);
});
