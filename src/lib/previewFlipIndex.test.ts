import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeLastFreeFlipIndex,
  computeTotalFlipPages,
  flipIndexToStoryPage,
  shouldOpenPaywallOnNext,
  storyPageToFlipIndex,
} from "./previewFlipIndex.ts";

// 데스크톱 리프 모델(soft 표지, showCover=false + 앞/뒤 블랭크):
//   blank(0) · cover(1) · p1[2,3] · p2[4,5] · … · p20[40,41] · backCover(42) · blank(43)
//   총 = storyPageCount*2 + 4
test("desktop: 앞 블랭크 오프셋(+1) 리프가 image+text 짝으로 매핑", () => {
  const total = computeTotalFlipPages(20, false);
  assert.equal(total, 44);
  assert.equal(flipIndexToStoryPage(0, total, false), 0); // 앞 블랭크
  assert.equal(flipIndexToStoryPage(1, total, false), 0); // 표지
  assert.equal(flipIndexToStoryPage(2, total, false), 1); // p1 image
  assert.equal(flipIndexToStoryPage(3, total, false), 1); // p1 text
  assert.equal(flipIndexToStoryPage(4, total, false), 2); // p2 image
  assert.equal(flipIndexToStoryPage(41, total, false), 20); // p20 text
  assert.equal(flipIndexToStoryPage(42, total, false), 20); // 뒤표지
  assert.equal(flipIndexToStoryPage(43, total, false), 20); // 뒤 블랭크
  assert.equal(storyPageToFlipIndex(1, false), 2);
  assert.equal(storyPageToFlipIndex(2, false), 4);
  assert.equal(storyPageToFlipIndex(0, false), 0); // 표지/시작
});

test("mobile spread: one flip per story page (블랭크 없음 — 불변)", () => {
  const total = computeTotalFlipPages(20, true);
  assert.equal(total, 22);
  assert.equal(flipIndexToStoryPage(1, total, true), 1);
  assert.equal(flipIndexToStoryPage(2, total, true), 2);
  assert.equal(storyPageToFlipIndex(3, true), 3);
  assert.equal(computeLastFreeFlipIndex(2, true), 2);
  assert.equal(computeLastFreeFlipIndex(2, false), 5); // 데스크톱 +1 오프셋: 2*2+1
});

test("shouldOpenPaywallOnNext(mobile): 마지막 무료 페이지(p4)에서는 넘겨서 CTA 페이지(p5)를 보여준다", () => {
  const lastFree = computeLastFreeFlipIndex(4, true); // 4 (mobile spread, p4)
  assert.equal(shouldOpenPaywallOnNext(3, lastFree, false), false);
  assert.equal(shouldOpenPaywallOnNext(4, lastFree, false), false);
  assert.equal(shouldOpenPaywallOnNext(5, lastFree, false), true);
  assert.equal(shouldOpenPaywallOnNext(6, lastFree, false), true);
});

test("shouldOpenPaywallOnNext(desktop): 스프레드 왼쪽 리프 경계 — p4(8)는 넘김, p5 CTA(10)에서 모달", () => {
  const lastFree = computeLastFreeFlipIndex(4, false); // 9 (앞 블랭크 오프셋 포함)
  assert.equal(lastFree, 9);
  // p4 스프레드 왼쪽 리프 = 8 → 넘겨서 p5(CTA) 노출
  assert.equal(shouldOpenPaywallOnNext(8, lastFree, false), false);
  // p5(CTA) 스프레드 왼쪽 리프 = 10 → 모달
  assert.equal(shouldOpenPaywallOnNext(10, lastFree, false), true);
});

test("shouldOpenPaywallOnNext: 결제 완료면 어느 페이지에서도 모달 안 뜬다", () => {
  const lastFree = computeLastFreeFlipIndex(4, true);
  assert.equal(shouldOpenPaywallOnNext(5, lastFree, true), false);
  assert.equal(shouldOpenPaywallOnNext(10, lastFree, true), false);
});
