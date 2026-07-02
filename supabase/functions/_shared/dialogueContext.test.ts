import { test } from "node:test";
import assert from "node:assert/strict";
import {
  renderRecentAnswersForPrompt,
  buildRecallCausalityGuide,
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
