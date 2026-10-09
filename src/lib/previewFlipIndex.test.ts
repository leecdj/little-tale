import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeLastFreeFlipIndex,
  computeTotalFlipPages,
  flipIndexToStoryPage,
  freeAppendixFlipRange,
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

test("mobile spread: 표지(0) · 편지(1) · 본문 k = k+1 (2026-10-09 폰 편지)", () => {
  const total = computeTotalFlipPages(20, true);
  assert.equal(total, 23);
  assert.equal(flipIndexToStoryPage(0, total, true), 0); // 표지
  assert.equal(flipIndexToStoryPage(1, total, true), 0); // 편지 = 표지 칸
  assert.equal(flipIndexToStoryPage(2, total, true), 1);
  assert.equal(storyPageToFlipIndex(0, true), 0);
  assert.equal(storyPageToFlipIndex(3, true), 4);
  assert.equal(computeLastFreeFlipIndex(2, true), 3);
  assert.equal(computeLastFreeFlipIndex(2, false), 5); // 데스크톱 +1 오프셋: 2*2+1
});

test("shouldOpenPaywallOnNext(mobile): 마지막 무료 페이지(p4)에서는 넘겨서 CTA 페이지(p5)를 보여준다", () => {
  const lastFree = computeLastFreeFlipIndex(4, true); // 5 (mobile spread, p4 = 리프 5 — 편지 한 장 뒤)
  assert.equal(shouldOpenPaywallOnNext(4, lastFree, false), false);
  assert.equal(shouldOpenPaywallOnNext(5, lastFree, false), false);
  assert.equal(shouldOpenPaywallOnNext(6, lastFree, false), true);
  assert.equal(shouldOpenPaywallOnNext(7, lastFree, false), true);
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

// ── 부록(Phase 2b) — 총 페이지가 본문+부록으로 늘어나도 매핑이 성립하는가 ──
import { APPENDIX_PAGE_COUNT, STORYBOOK_PAGE_COUNT, TOTAL_BOOK_PAGES } from "./storyConstants.ts";

test("상수 분리: 총 페이지 = 본문 + 부록. 본문 수는 부록 때문에 바뀌지 않는다(S7)", () => {
  assert.equal(APPENDIX_PAGE_COUNT, 4);
  assert.equal(TOTAL_BOOK_PAGES, STORYBOOK_PAGE_COUNT + APPENDIX_PAGE_COUNT);
});

test("mobile: 부록을 포함한 총 페이지에서도 마지막 리프가 마지막 페이지로 매핑된다", () => {
  const total = computeTotalFlipPages(TOTAL_BOOK_PAGES, true);
  assert.equal(total, TOTAL_BOOK_PAGES + 3);
  assert.equal(flipIndexToStoryPage(total - 1, total, true), TOTAL_BOOK_PAGES);
  assert.equal(flipIndexToStoryPage(TOTAL_BOOK_PAGES + 1, total, true), TOTAL_BOOK_PAGES);
  const firstAppendix = STORYBOOK_PAGE_COUNT + 1;
  assert.equal(flipIndexToStoryPage(firstAppendix + 1, total, true), firstAppendix); // 부록 1장(편지 한 장 뒤)
});

test("desktop: 부록을 포함해도 리프 짝 매핑이 유지된다", () => {
  const total = computeTotalFlipPages(TOTAL_BOOK_PAGES, false);
  assert.equal(total, TOTAL_BOOK_PAGES * 2 + 4);
  const firstAppendix = STORYBOOK_PAGE_COUNT + 1;
  assert.equal(flipIndexToStoryPage(firstAppendix * 2, total, false), firstAppendix); // 부록 1장 왼쪽 리프
  assert.equal(flipIndexToStoryPage(firstAppendix * 2 + 1, total, false), firstAppendix); // 오른쪽 리프
  assert.equal(flipIndexToStoryPage(total - 2, total, false), TOTAL_BOOK_PAGES); // 뒤표지
  assert.equal(storyPageToFlipIndex(21, false), 42);
});

test("음성 대조: 본문만(부록 0)일 때 기존 동작이 그대로다 — 회귀 0", () => {
  const total = computeTotalFlipPages(STORYBOOK_PAGE_COUNT, false);
  assert.equal(flipIndexToStoryPage(total - 2, total, false), STORYBOOK_PAGE_COUNT);
  const totalM = computeTotalFlipPages(STORYBOOK_PAGE_COUNT, true);
  assert.equal(flipIndexToStoryPage(totalM - 1, totalM, true), STORYBOOK_PAGE_COUNT);
});

/**
 * 🔴 무료 부록 슬롯 게이트(2026-08-05 · 실측 RC-5).
 *
 * 부록 리프는 전부 본문 무료 경계보다 뒤에 있어 `actualFlipPage > lastFreeFlipPage`가
 * **무료 슬롯 1에서도 참**이었다 — 아이가 무료 낱말놀이에서 `다음`을 누르면 결제 모달이 떴다.
 */
test("무료 부록 구간: 모바일은 슬롯 하나 = 리프 하나", () => {
  const entry = STORYBOOK_PAGE_COUNT + 1;
  const range = freeAppendixFlipRange({ appendixEntryPage: entry, freeSlots: 1, spreadMode: true });
  assert.deepEqual(range, { start: entry + 1, end: entry + 1 }); // 편지 한 장 뒤
});

test("무료 부록 구간: 데스크탑은 슬롯 하나 = 리프 둘(무대+슬롯)", () => {
  const entry = STORYBOOK_PAGE_COUNT + 1;
  const range = freeAppendixFlipRange({ appendixEntryPage: entry, freeSlots: 1, spreadMode: false });
  assert.deepEqual(range, { start: entry * 2, end: entry * 2 + 1 });
});

test("무료 부록 슬롯에서는 '다음'이 결제 모달을 열지 않는다", () => {
  const entry = STORYBOOK_PAGE_COUNT + 1;
  const lastFree = computeLastFreeFlipIndex(3, true);
  const range = freeAppendixFlipRange({ appendixEntryPage: entry, freeSlots: 1, spreadMode: true });
  assert.equal(shouldOpenPaywallOnNext(entry + 1, lastFree, false, range), false); // 무료 슬롯 1(리프 = entry+1)
  assert.equal(shouldOpenPaywallOnNext(entry + 2, lastFree, false, range), true); // 잠긴 슬롯 2
});

test("본문 게이트는 그대로다 — 부록 구간을 넘겨도 회귀 0", () => {
  const entry = STORYBOOK_PAGE_COUNT + 1;
  const lastFree = computeLastFreeFlipIndex(3, true);
  const range = freeAppendixFlipRange({ appendixEntryPage: entry, freeSlots: 1, spreadMode: true });
  assert.equal(shouldOpenPaywallOnNext(lastFree, lastFree, false, range), false); // 마지막 무료 쪽 → CTA로 넘어간다
  assert.equal(shouldOpenPaywallOnNext(lastFree + 1, lastFree, false, range), true); // CTA 쪽에서 더 넘기면 모달
  assert.equal(shouldOpenPaywallOnNext(entry, lastFree, true, range), false); // 결제자는 언제나 통과
});

test("부록이 없으면(null) 종전 판정 그대로다", () => {
  assert.equal(shouldOpenPaywallOnNext(9, 3, false, null), true);
  assert.equal(shouldOpenPaywallOnNext(2, 3, false, null), false);
  assert.equal(freeAppendixFlipRange({ appendixEntryPage: 16, freeSlots: 0, spreadMode: true }), null);
});
