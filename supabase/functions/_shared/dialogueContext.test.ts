import { test } from "node:test";
import assert from "node:assert/strict";
import {
  renderRecentAnswersForPrompt,
  buildRecallCausalityGuide,
  buildNarrativeQualityGuide,
  buildHintAlignmentGuide,
} from "./dialogueContext.ts";

const qa = (q: string, a: string) => ({ question: q, answer: a });

test("recent: 빈 배열 → 빈 문자열", () => {
  assert.equal(renderRecentAnswersForPrompt([], "sprout"), "");
});
test("recent: 원문 answer 보존 + 헤더 포함", () => {
  const out = renderRecentAnswersForPrompt([qa("어디로 갈까?", "마법의 숲으로 갔어")], "sprout");
  assert.match(out, /지금까지 아이가 만든 이야기/);
  assert.match(out, /마법의 숲으로 갔어/);
});
test("recent: Sprout는 최근 6개만", () => {
  const many = Array.from({ length: 10 }, (_, i) => qa(`q${i}`, `답변${i}`));
  const out = renderRecentAnswersForPrompt(many, "sprout");
  assert.ok(!out.includes("답변3"), "오래된 것 절삭");
  assert.ok(out.includes("답변9"), "최근 유지");
  assert.ok(out.includes("답변4"), "최근 6개 경계");
});
test("recent: Strong는 최근 10개", () => {
  const many = Array.from({ length: 15 }, (_, i) => qa(`q${i}`, `답변${i}`));
  const out = renderRecentAnswersForPrompt(many, "strong");
  assert.ok(!out.includes("답변4"), "오래된 것 절삭");
  assert.ok(out.includes("답변5"), "최근 10개 경계");
  assert.ok(out.includes("답변14"), "최근 유지");
});

test("recall/causality: 공통 메타회고 금지 + 인과 + 순간이동 금지", () => {
  for (const lv of ["sprout", "strong"] as const) {
    const g = buildRecallCausalityGuide(lv);
    assert.match(g, /가장.*순간|어떤 기분|뭘 배웠/, `${lv} 메타회고 예시 금지 명시`);
    assert.match(g, /인과|그래서|하니까|때문에/, `${lv} 인과 신호어`);
    assert.match(g, /순간이동|갑자기.*장소|새로운 장소/, `${lv} 순간이동 금지`);
  }
});
test("recall/causality: Sprout는 cue-first, '왜' 금지", () => {
  const g = buildRecallCausalityGuide("sprout");
  assert.match(g, /다시 등장|무대에|이어/, "cue-first");
  assert.match(g, /왜/, "'왜' 금지 언급");
});
test("recall/causality: Strong는 아크/여러 요소 콜백", () => {
  const g = buildRecallCausalityGuide("strong");
  assert.match(g, /여러|아크|연결|선택/, "arc-level");
});

test("narrative quality: 문장패턴 다양성 + 감정 행동화 + 확장", () => {
  const g = buildNarrativeQualityGuide("sprout", { isLastQuestion: false });
  assert.match(g, /같은 문장|틀|패턴|반복/, "문장패턴 다양성#12");
  assert.match(g, /감정|놀람|용기|걱정|행동으로|보여/, "감정 행동화#13");
  assert.match(g, /확장|키워|이어|부풀/, "아이디어 확장#11");
  assert.match(g, /칭찬.*금지|하드코딩 칭찬/, "하드코딩 칭찬을 금지하도록 명시(서사확장으로)");
  assert.match(g, /질문 형태|행동·선택·발견/, "질문 다양성 지시(#1 반복 완화)");
  assert.match(g, /무슨 생각/, "내면·생각 질문 지양 명시");
});
test("narrative quality: 마지막 질문 아니면 결말 지시 없음", () => {
  const g = buildNarrativeQualityGuide("sprout", { isLastQuestion: false });
  assert.doesNotMatch(g, /마지막 장면/, "마지막 질문 아닐 땐 결말 블록 미포함");
});
test("narrative quality: 마지막 질문이면 결말 payoff (회수+4택+배움=행동)", () => {
  const g = buildNarrativeQualityGuide("strong", { isLastQuestion: true });
  assert.match(g, /되살려|앞서 만든|함께한/, "심은 요소 회수 콜백");
  assert.match(g, /성취/, "payoff 성취");
  assert.match(g, /작별/, "payoff 작별");
  assert.match(g, /변화|귀환/, "payoff 변화/귀환");
  assert.match(g, /마지막 행동|행동\/장면으로 보여|회고 질문/, "배움은 회고질문 아닌 마지막 행동으로");
});

test("hint alignment: 예시(정답아님) + 질문 정합", () => {
  const g = buildHintAlignmentGuide("sprout");
  assert.match(g, /예시|생각을 넓|정답이 아니/, "힌트=예시#9");
  assert.match(g, /질문/, "현재 질문 참조");
  assert.match(g, /의도|문법|형식|맞춰/, "질문 의도·문법 정합#2#3");
});
