/**
 * companionBook.test.ts — [북 연동 spec 2026-07-08 §①] 요약/제목 접근자 + 이름 치환.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookSummaryFor, bookTitlesFor, buildAuthoredBookOutputs } from "./companionBook.ts";
import { subNameTokens, renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { getPageDistribution } from "../pipeline/outlineComposer.ts";
import {
  episodeFor, epGoalIdx, goalIndexFromId, paletteV2For, challengeSetV2For,
} from "./companionPalette.ts";

test("subNameTokens: 호격 조사 + 일반 치환", () => {
  assert.equal(subNameTokens("{이름:호격}, {주인공}랑 놀자! {이름} 최고!", "민준", "별이"),
    "민준아, 별이랑 놀자! 민준 최고!");
  assert.equal(subNameTokens("{이름:호격}!", "하나", "별이"), "하나야!");
});

test("subNameTokens: {주인공:과와}/{이름:이가} — 받침 유무 판정", () => {
  assert.equal(subNameTokens("{주인공:과와} {이름:이가}", "민준", "별이"), "별이와 민준이가");
  assert.equal(subNameTokens("{주인공:과와} {이름:이가}", "민준", "호랑"), "호랑과 민준이가");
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

test("buildAuthoredBookOutputs: josa-safe fallback beats — batchim hero/helper names", () => {
  const allAnswers = playAnswers("adventure", 0, 0);
  const book = buildAuthoredBookOutputs({
    theme: "adventure",
    variationSeed: 0,
    allAnswers,
    childName: "민준",
    heroName: "호랑", // batchim 이름
  });
  const beatsStr = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat).join(" ");
  // p1: "호랑와" is wrong, "호랑과" is correct
  assert.ok(beatsStr.includes("호랑과"), "p1 beat에 batchim hero명(호랑) + 과 조사 필요");
  assert.ok(!beatsStr.includes("호랑와"), "p1 beat에 호랑와 (incorrect) 미포함");
  // p7: 재구성으로 ")와 " 패턴 제거
  assert.ok(!beatsStr.includes(")와 "), "p7 restructure: )와 패턴 제거됨");
});

test("챗-북 위기 패리티: 책의 위기·해결이 챗이 실제 쓴 것과 동일 (48경로)", () => {
  const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const allAnswers = playAnswers(theme, seed, pick);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const factPack = book.factPack as { conflictSeed: string; storySpine: { conflict: string; attempts: string[] } };

    // 1) 해결책: 챗이 Q5/Q7에서 실제로 렌더링·기록한 선택값(이미 치환 완료) 그대로 사용 — 파생 로직 재사용 없음.
    const chatSol1Value = allAnswers[4].answer; // Q5 (0-based idx 4)
    const chatSol2Value = allAnswers[6].answer; // Q7 (0-based idx 6)
    assert.deepEqual(factPack.storySpine.attempts, [chatSol1Value, chatSol2Value],
      `${theme}/s${seed}/pick${pick}: storySpine.attempts != 챗 Q5/Q7 실제 선택값`);

    // 2) 위기 텍스트: renderAuthoredTurn Q5/Q7과 동일한 규칙(episodeFor().crisisPick 우선)으로 재도출.
    const state = deriveGameStateV2(allAnswers, theme, seed);
    const ep = episodeFor(theme, seed);
    const bi = epGoalIdx(theme, seed, state.goalId);
    const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
    const chatSet1 = ep
      ? paletteV2For(theme).challengeSets[ep.crisisPick[bi][0]] ?? challengeSetV2For(theme, gi, 0)
      : challengeSetV2For(theme, gi, 0);
    const chatSet2 = ep
      ? paletteV2For(theme).challengeSets[ep.crisisPick[bi][1]] ?? challengeSetV2For(theme, gi, 1)
      : challengeSetV2For(theme, gi, 1);

    assert.equal(factPack.conflictSeed, subNameTokens(chatSet1.crisis, "민준", "별이"),
      `${theme}/s${seed}/pick${pick}: conflictSeed != 챗 위기1`);
    assert.ok(factPack.storySpine.conflict.includes(subNameTokens(chatSet2.crisis, "민준", "별이")),
      `${theme}/s${seed}/pick${pick}: storySpine.conflict에 챗 위기2 미포함`);
  }
});
