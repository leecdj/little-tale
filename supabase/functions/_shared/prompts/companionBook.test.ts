/**
 * companionBook.test.ts — [북 연동 spec 2026-07-08 §①] 요약/제목 접근자 + 이름 치환.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookSummaryFor, bookTitlesFor } from "./companionBook.ts";
import { subNameTokens } from "./companionTemplates.ts";

test("subNameTokens: 호격 조사 + 일반 치환", () => {
  assert.equal(subNameTokens("{이름:호격}, {주인공}랑 놀자! {이름} 최고!", "민준", "별이"),
    "민준아, 별이랑 놀자! 민준 최고!");
  assert.equal(subNameTokens("{이름:호격}!", "하나", "별이"), "하나야!");
});

test("bookSummaryFor: 미저작 테마도 비어있지 않은 결정론 문장 (금지 토큰 없음)", () => {
  for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    const s = bookSummaryFor("adventure", seed, bi);
    assert.ok(s.trim().length > 0);
    assert.ok(!s.includes("undefined") && !s.includes("null"));
    assert.equal(bookSummaryFor("adventure", seed, bi), s); // 결정론
  }
});

test("bookTitlesFor: 3개, 첫 어절 비중복, ≥1개는 이름 토큰 없음", () => {
  for (const theme of ["adventure", "magic"]) for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    const ts = bookTitlesFor(theme, seed, bi);
    assert.equal(ts.length, 3);
    const firsts = ts.map((t) => t.split(/\s+/)[0]);
    assert.equal(new Set(firsts).size, 3, `${theme}/s${seed}/${bi} 제목 첫 어절 중복: ${firsts}`);
    assert.ok(ts.some((t) => !t.includes("{이름}")), `${theme}/s${seed}/${bi} 무이름 제목 없음`);
  }
});
