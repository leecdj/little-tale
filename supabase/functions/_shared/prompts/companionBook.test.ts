/**
 * companionBook.test.ts — [북 연동 spec 2026-07-08 §①] 요약/제목 접근자 + 이름 치환.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookSummaryFor, bookTitlesFor, buildAuthoredBookOutputs } from "./companionBook.ts";
import { subNameTokens, renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { getPageDistribution } from "../pipeline/outlineComposer.ts";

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

/** companionAuthoredRun.test.ts와 동일한 완주 시뮬레이션. */
function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

test("buildAuthoredBookOutputs: 20행·phase 분배·V2 필드 완전체·토큰 잔존 0", () => {
  const allAnswers = playAnswers("magic", 1, 0);
  const book = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers, childName: "민준", heroName: "별이" });
  assert.equal(book.outline20.length, 20);
  const dist = getPageDistribution("strong");
  for (const row of book.outline20 as Array<{ page: number; phase: string; beat: string; pageRole?: string; causalLink?: string; tensionLevel?: number }>) {
    assert.ok(dist[row.phase as keyof typeof dist].includes(row.page), `p${row.page} phase ${row.phase} 분배 불일치`);
    assert.ok(row.beat.trim().length > 0, `p${row.page} 빈 beat`);
    assert.ok(row.pageRole && row.causalLink && row.tensionLevel, `p${row.page} V2 필드 누락`);
  }
  const all = JSON.stringify(book);
  for (const banned of ["{이름}", "{주인공}", "undefined", "null"]) {
    assert.ok(!all.includes(banned), `금지 토큰 잔존: ${banned}`);
  }
});

test("buildAuthoredBookOutputs: mustInclude 커버리지 1.0 (조립이 계약을 보장)", () => {
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const allAnswers = playAnswers(theme, 0, 1);
    const must = deriveInjectedMustIncludeV2(allAnswers, theme, 0);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: 0, allAnswers, childName: "민준", heroName: "별이" });
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat).join(" ");
    for (const m of must) assert.ok(beats.includes(m), `${theme}: mustInclude "${m}" 미포함`);
    assert.deepEqual((book.factPack as { mustInclude: string[] }).mustInclude, must);
  }
});

test("buildAuthoredBookOutputs: 결정론 + 이름 부재 폴백(주인공 이름 치환)", () => {
  const a = playAnswers("nature", 2, 1);
  assert.deepEqual(
    buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
    buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
  );
  const noName = buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, heroName: "별이" });
  assert.ok(!JSON.stringify(noName).includes("{이름}"));
});
