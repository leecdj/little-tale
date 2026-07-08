/**
 * companionAuthoredRun.test.ts — [완전저작 spec 2026-07-07 §검증게이트 2] 전수 스냅샷.
 * 6테마 × 시드 0-3 × A/B 경로 완주: 모든 턴이 저작 사전에서만 조립되는지 + 금지어 0 + 치환 누락 0.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn, type AuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const BANNED = ["선택", "골라", "무서", "안도감", "{이름}", "{주인공}", "undefined", "null"];

function playThrough(theme: string, seed: number, pick: 0 | 1): AuthoredTurn[] {
  const answers: QaPair[] = [];
  const turns: AuthoredTurn[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    turns.push(t);
    const c = t.choices[pick];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return turns;
}

test("전수: 6테마 × 시드 0-3 × A/B 경로 — 조립 무결", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const turns = playThrough(theme, seed, pick);
    const all = JSON.stringify(turns);
    for (const b of BANNED) assert.ok(!all.includes(b), `${theme}/s${seed}/${pick}: 금지어 "${b}"`);
    for (const [i, t] of turns.entries()) {
      assert.ok(t.questionBubble.trim().length > 0, `${theme} q${i + 1} 질문 없음`);
      assert.match(t.questionBubble, /\?$/, `${theme} q${i + 1} 물음표 종결`);
      assert.equal(t.choices.length, 2);
      assert.notEqual(t.choices[0].display, t.choices[1].display, `${theme}/s${seed} q${i + 1} 카드 중복`);
      assert.ok(t.say.length >= 1 && t.say.every((s) => s.trim().length > 0), `${theme} q${i + 1} 빈 버블`);
    }
    // 위기 턴(Q5·Q7)은 질문 전에 위기/이음새 서술이 반드시 존재 (2026-07-07 실측 결함 가드)
    for (const qi of [4, 6]) assert.ok(turns[qi].say.length >= 2, `${theme}/s${seed} q${qi + 1} 위기 서술 없음`);
  }
});

test("결정론: 같은 (테마,시드,경로) 두 번 = 동일 출력", () => {
  assert.deepEqual(playThrough("magic", 1, 0), playThrough("magic", 1, 0));
  assert.deepEqual(playThrough("nature", 3, 1), playThrough("nature", 3, 1));
});

test("변별력: 모든 턴 카드쌍의 선두 이모지 비중복 (이모지 전수검사 2026-07-08 승격)", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const [i, t] of playThrough(theme, seed, pick).entries()) {
      const [a, b] = t.choices.map((c) => c.display.split(/\s+/)[0]);
      assert.notEqual(a, b, `${theme}/s${seed}/${pick} q${i + 1} 카드쌍 이모지 중복: ${a}`);
    }
  }
});

test("변주: 시드가 다르면 Q1 인사·탐색 명사쌍이 달라진다 (magic 저작 로테이션)", () => {
  const s0 = playThrough("magic", 0, 0);
  const s1 = playThrough("magic", 1, 0);
  assert.notEqual(s0[0].say[0], s1[0].say[0]);
  assert.notEqual(s0[1].choices[0].display, s1[1].choices[0].display);
});
