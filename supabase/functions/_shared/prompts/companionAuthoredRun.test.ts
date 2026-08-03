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

test("변주: 시드가 다르면 Q1 인사·탐색 명사쌍이 달라진다 (magic 저작 로테이션)", () => {
  const s0 = playThrough("magic", 0, 0);
  const s1 = playThrough("magic", 1, 0);
  assert.notEqual(s0[0].say[0], s1[0].say[0]);
  assert.notEqual(s0[1].choices[0].display, s1[1].choices[0].display);
});

// [간결 계약 2026-07-15] 조립(story-questions, garnish OFF) = say 통짜 + 질문 → 버블 수 = say.length + 1.
//   ⚠️ COMPANION_LLM(garnish) ON이면 런타임 +1버블 — 이 가드의 상한은 flag OFF 기준.
test("간결 계약: 턴당 버블 ≤3 (Q10 ≤4) — 조립 = say + 질문 통짜, garnish OFF 기준", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const [i, t] of playThrough(theme, seed, pick).entries()) {
      const q = i + 1;
      const bubbles = t.say.length + 1; // + questionBubble (index.ts 조립과 동일 산식)
      const max = q === 10 ? 4 : 3; // Q10 작별(신호+되짚기+훅)만 예외 — 사용자 확정
      assert.ok(bubbles <= max, `${theme}/s${seed}/${pick} q${q} 버블 ${bubbles}개 > ${max}`);
    }
  }
});

// [간결 계약 · ADR-0010] 길이 래칫 — 버블 수 가드(위)가 못 보는 "실제로 짧은가"를 잡는다
//   (2026-07-15 reviewer 지적: 개수 가드만으로는 goalResultsChat 0건 누락이 CI를 통과했음).
//   기준선 = 다이어트 완료 시점 실측(잔존분은 인용 대사 코어 — 의도적 유지). 새 저작이 걸리면
//   문장을 줄이거나, 인용 코어라 정당하면 기준선을 근거 주석과 함께 갱신.
test("간결 계약: 버블 길이 래칫 — 공백 제외 40자 초과(중복 제거) ≤ 기준선", () => {
  const over = new Set<string>();
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const t of playThrough(theme, seed, pick)) {
      for (const b of [...t.say, t.questionBubble]) {
        if (b.replace(/\s/g, "").length > 40) over.add(b);
      }
    }
  }
  // 기준선 8 = 선택 결과문 5(다이어트 범위 밖 — 인과 엔진 보존) + 사용자 검수 복원·저작 3
  //   (2026-07-16: 스토리 연속성 > 간결 — 정보절 잘린 압축은 원문 롤백 결정).
  // 9 → 7 (2026-08-03 워크북 v7 전 테마 적용). 그 라운드의 편집이 버블마다 감정·감각 꼬리를
  //   덧붙여 초과가 32건까지 튀었다 → 꼬리를 덜어내며 기존 초과 2건도 함께 40자 이하로 내려갔다.
  //   래칫은 **내려갈 때만 갱신한다** — 올린 채 방치하면 간결 계약이 무력해진다(PR#201).
  //
  // ⚠️ 7 → 8 (2026-08-03 엑셀 v7 2라운드) — **예외 1건, 편집장 명시 결정.**
  //   `family.episodes[3].situationChat` = "별 조각에는 비밀이 숨겨져 있는 것 같아. 할머니는
  //   "창밖 별님에게 소원을 빌어 볼까?" 하고 살며시 속삭이셨어." (43자)
  //   앞 라운드에서 38자로 줄였던 것을 편집장이 엑셀에서 되돌렸고, 짧은 안을 제시했으나
  //   "엑셀에 있는 그대로" 판정이 내려왔다. AI가 임의로 다시 줄이지 말 것.
  //   그 한 문장이 40자 이하가 되면 **7로 되돌린다.**
  const BASELINE = 8;
  if (over.size) console.warn(`[간결 래칫] 40자 초과 버블 ${over.size}건:\n- ${[...over].join("\n- ")}`);
  assert.ok(over.size <= BASELINE, `40자 초과 버블 ${over.size}건 > 기준선 ${BASELINE}`);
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
