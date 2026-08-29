/**
 * companionAuthoredRun.test.ts — [완전저작 spec 2026-07-07 §검증게이트 2] 전수 스냅샷.
 * 6테마 × 시드 0-3 × A/B 경로 완주: 모든 턴이 저작 사전에서만 조립되는지 + 금지어 0 + 치환 누락 0.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn, subNameTokens, type AuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { optionById, qFragOf, type AuthoredOption } from "./companionPalette.ts";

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

test("변주: 시드가 다르면 Q1 장소·탐색 명사쌍이 달라진다 (magic 저작 로테이션)", () => {
  const s0 = playThrough("magic", 0, 0);
  const s1 = playThrough("magic", 1, 0);
  /**
   * [Q1 무음] 시드 변주는 say[0]이 아니라 **say[1](장소)** 에 있다 — say[0]은 24개 공통 접두부다.
   * 그게 의도다: 접두부가 테마·시드와 무관해야 아이가 테마를 고르기 전에 미리 구울 수 있다
   * (근거 = GREETING_CHAT_PREFIX 주석). 그래서 여기서 **둘 다** 본다 —
   * 접두부는 «같아야» 하고 장소는 «달라야» 한다. 한쪽만 보면 분할이 뒤집혀도 통과한다.
   */
  assert.equal(s0[0].say[0], s1[0].say[0], "접두부는 시드와 무관해야 한다 — 달라지면 선굽기가 죽는다");
  assert.notEqual(s0[0].say[1], s1[0].say[1], "장소는 시드마다 달라야 한다 — 변주가 사라졌다");
  assert.notEqual(s0[1].choices[0].display, s1[1].choices[0].display);
});

// [간결 계약 2026-07-15] 조립(story-questions, garnish OFF) = say 통짜 + 질문 → 버블 수 = say.length + 1.
//   ⚠️ COMPANION_LLM(garnish) ON이면 런타임 +1버블 — 이 가드의 상한은 flag OFF 기준.
test("간결 계약: 턴당 버블 ≤3 (Q10 ≤4) — 조립 = say + 질문 통짜, garnish OFF 기준", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const [i, t] of playThrough(theme, seed, pick).entries()) {
      const q = i + 1;
      const bubbles = t.say.length + 1; // + questionBubble (index.ts 조립과 동일 산식)
      // Q10 작별(신호+되짚기+훅)과 **Q1 인사**만 예외 — 둘 다 사용자 확정.
      //   Q1: 인사가 «접두부(이름·테마무관) + 장소(테마종속·이름없음)» 두 버블로 갈렸다.
      //   문장을 새로 쓴 게 아니라 원래 한 버블 안에 있던 두 문장을 나눈 것이라 총량은 그대로다
      //   (분할 이유 = GREETING_CHAT_PREFIX 주석: Q1 무음의 구조적 원인이 이 결합이었다).
      const max = q === 1 || q === 10 ? 4 : 3;
      assert.ok(bubbles <= max, `${theme}/s${seed}/${pick} q${q} 버블 ${bubbles}개 > ${max}`);
    }
  }
});

// [간결 계약 · ADR-0010] 길이 래칫 — 버블 수 가드(위)가 못 보는 "실제로 짧은가"를 잡는다
//   (2026-07-15 reviewer 지적: 개수 가드만으로는 goalResultsChat 0건 누락이 CI를 통과했음).
//
// [상한 40 → 50 · 2026-08-03 편집장 판정] 선을 실제 분포에 맞춘다.
//   실측(6테마 920문장): 중앙값 23자 · 90분위 35자 · 95분위 37자 · 최대 50자.
//   40은 상위 1%를 걸러내라고 그은 선인데, 실제로는 **편집장이 정상적으로 쓰는 문장**을 계속
//   붙잡고 있었다 — 워크북 v7 라운드에서 26문장이 걸렸고 그 원문 길이가 41~52자였다.
//   상한이 50이었다면 그중 25개가 그냥 통과했다(= 자를 일이 없었다).
//   게이트는 오히려 날카로워진다: 상한 40에선 예외 8건을 깔고 가서 새로 하나 늘어도 안 보였는데,
//   50에선 현재 초과가 0이라 하나만 넘어도 즉시 걸린다.
//   ⚠️ 되돌릴 조건: 실제 아이 관찰에서 "긴 버블을 중간에 흘린다"가 나오면 45로 조인다.
//                  숫자를 바꿀 땐 이 주석에 실측 근거를 같이 남길 것.
const BUBBLE_MAX = 50;

test("간결 계약: 버블 길이 래칫 — 공백 제외 50자 초과(중복 제거) ≤ 기준선", () => {
  const over = new Set<string>();
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const t of playThrough(theme, seed, pick)) {
      for (const b of [...t.say, t.questionBubble]) {
        if (b.replace(/\s/g, "").length > BUBBLE_MAX) over.add(b);
      }
    }
  }
  // 기준선 0 (2026-08-03 상한 50 전환 시 실측) — 예외를 깔고 가지 않는다.
  //   상한 40 시절엔 8건을 안고 갔고, 그래서 새 초과가 하나 늘어도 눈에 띄지 않았다.
  //   이제 바닥이 0이라 **하나만 넘어도 즉시 걸린다.**
  //   래칫은 내려갈 때만 갱신한다 — 올린 채 방치하면 간결 계약이 무력해진다(PR#201).
  //   새 저작이 걸리면: ①문장을 줄이거나 ②편집장이 의도한 예외면 근거와 원문을 여기 남기고 +1.
  const BASELINE = 0;
  if (over.size) console.warn(`[간결 래칫] ${BUBBLE_MAX}자 초과 버블 ${over.size}건:\n- ${[...over].join("\n- ")}`);
  assert.ok(over.size <= BASELINE, `${BUBBLE_MAX}자 초과 버블 ${over.size}건 > 기준선 ${BASELINE}`);
});

test("간결 계약: 질문 버블이 두 카드의 qFrag를 동시에 반복하지 않는다", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const [i, t] of playThrough(theme, seed, pick).entries()) {
      const frags = t.choices.map((c) => {
        const o = optionById(c.id);
        return o ? subNameTokens(qFragOf(o as AuthoredOption), "민준", "별이") : "";
      });
      if (!frags[0] || !frags[1]) continue; // 역조회 실패 카드는 판정 불가 — 건너뜀
      assert.ok(
        !(t.questionBubble.includes(frags[0]) && t.questionBubble.includes(frags[1])),
        `${theme}/s${seed}/${pick} q${i + 1} 질문이 두 카드 내용을 반복: ${t.questionBubble}`,
      );
    }
  }
});
