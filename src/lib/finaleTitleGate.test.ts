import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldOpenTitleDialog } from "./finaleTitleGate.ts";

/** 기본 = 전부 열린 상태. 각 테스트는 **한 항만** 내려 그 항의 책임을 격리한다. */
const allOpen = { pending: true, narrationDone: true, summaryDone: true };

// 제목 팝업은 낭독(narration)·요약(summary) 두 게이트가 모두 열려야 뜬다.
// (2026-07-12 버그: 팝업이 summary 완료에만 묶여 마무리 멘트 낭독 전에 떠버림).
// (2026-08-02: recallDone 항 제거 — 회상이 챗에서 빠지며 게이트도 두 개로 원복).
test("세 조건 모두 true → 열림", () => {
  assert.equal(shouldOpenTitleDialog(allOpen), true);
});

test("낭독 미완료(narrationDone=false) → 안 열림", () => {
  assert.equal(shouldOpenTitleDialog({ ...allOpen, narrationDone: false }), false);
});

test("요약 미완료(summaryDone=false) → 안 열림", () => {
  assert.equal(shouldOpenTitleDialog({ ...allOpen, summaryDone: false }), false);
});

test("finale 플로우 아님(pending=false) → 안 열림(다른 버블 완료 등)", () => {
  assert.equal(shouldOpenTitleDialog({ ...allOpen, pending: false }), false);
});

test("전부 false → 안 열림", () => {
  assert.equal(
    shouldOpenTitleDialog({ pending: false, narrationDone: false, summaryDone: false }),
    false,
  );
});
