import { test } from "node:test";
import assert from "node:assert/strict";
import { getCrowdSlotInstruction } from "./questions.ts";

// 실제 시그니처: getCrowdSlotInstruction(phase, currentQuestionNumber, level, totalQuestions, enrichment=false)
// enrichment ON이면 Phase E/F의 메타회고("두근거렸던 순간"·"의미·배움"·"감정 정리")를 행동 중심으로 교체.

test("CROWD E: enrichment ON이면 메타회고 제거, 행동 중심", () => {
  const on = getCrowdSlotInstruction("E", 8, "sprout", 10, true);
  assert.doesNotMatch(on, /두근거렸던 순간|의미·배움|감정 정리/, "메타회고 문구 제거");
  assert.match(on, /행동|장면|다음/, "행동 중심");
});
test("CROWD F: enrichment ON이면 회고/배움정리 제거, 작별·행동 중심 (양 레벨)", () => {
  const onStrong = getCrowdSlotInstruction("F", 15, "strong", 15, true);
  const onSprout = getCrowdSlotInstruction("F", 10, "sprout", 10, true);
  for (const on of [onStrong, onSprout]) {
    assert.doesNotMatch(on, /두근거렸던 순간|의미·배움|감정 정리|배움 마무리/, "메타회고/배움정리 제거");
    assert.match(on, /행동|작별|마지막/, "마지막 행동·작별 중심");
  }
});
test("CROWD: enrichment OFF는 기존 문구 유지 (회귀 방지)", () => {
  const offE = getCrowdSlotInstruction("E", 8, "sprout", 10, false);
  assert.match(offE, /두근거렸던 순간|Recall/, "OFF는 기존 그대로");
});
test("CROWD: enrichment 기본값 false (인자 생략 = 기존 동작)", () => {
  const omitted = getCrowdSlotInstruction("E", 8, "sprout", 10);
  const off = getCrowdSlotInstruction("E", 8, "sprout", 10, false);
  assert.equal(omitted, off, "기본값 = OFF = 기존");
});
test("CROWD: A~D는 enrichment 무관하게 동일 (E/F만 변경)", () => {
  for (const ph of ["A", "B", "C", "D"] as const) {
    const on = getCrowdSlotInstruction(ph, 4, "strong", 15, true);
    const off = getCrowdSlotInstruction(ph, 4, "strong", 15, false);
    assert.equal(on, off, `Phase ${ph} 무변경`);
  }
});
