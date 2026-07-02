import { test } from "node:test";
import assert from "node:assert/strict";
import { renderRecentAnswersForPrompt } from "./dialogueContext.ts";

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
