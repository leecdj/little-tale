import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldOpenTitleDialog } from "./finaleTitleGate.ts";

// 제목 팝업은 낭독 완료(narration)와 요약 완료(summary) 둘 다여야 열린다.
// (2026-07-12 버그: 팝업이 summary 완료에만 묶여 마무리 멘트 낭독 전에 떠버림).
test("pending·narrationDone·summaryDone 모두 true → 열림", () => {
  assert.equal(
    shouldOpenTitleDialog({ pending: true, narrationDone: true, summaryDone: true }),
    true,
  );
});

test("낭독 미완료(narrationDone=false) → 안 열림", () => {
  assert.equal(
    shouldOpenTitleDialog({ pending: true, narrationDone: false, summaryDone: true }),
    false,
  );
});

test("요약 미완료(summaryDone=false) → 안 열림", () => {
  assert.equal(
    shouldOpenTitleDialog({ pending: true, narrationDone: true, summaryDone: false }),
    false,
  );
});

test("finale 플로우 아님(pending=false) → 안 열림(다른 버블 완료 등)", () => {
  assert.equal(
    shouldOpenTitleDialog({ pending: false, narrationDone: true, summaryDone: true }),
    false,
  );
});

test("전부 false → 안 열림", () => {
  assert.equal(
    shouldOpenTitleDialog({ pending: false, narrationDone: false, summaryDone: false }),
    false,
  );
});
