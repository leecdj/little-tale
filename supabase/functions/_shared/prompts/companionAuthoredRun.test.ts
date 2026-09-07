/**
 * companionAuthoredRun.test.ts — [완전저작 spec 2026-07-07 §검증게이트 2] 전수 스냅샷.
 * 6테마 × 시드 0-3 × A/B 경로 완주: 모든 턴이 저작 사전에서만 조립되는지 + 금지어 0 + 치환 누락 0.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn, subNameTokens, type AuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { optionById, qFragOf, BUBBLE_SPLIT, type AuthoredOption } from "./companionPalette.ts";
import { walkChatStrings } from "./chatI18nKeys.ts";
import { chatI18n } from "./companionChatI18n.ts";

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

/** 그 테마의 «챗에 나오는 한국어 전부» — 키 규칙은 chatI18nKeys 하나가 소유한다(베껴 적지 않는다). */
function chatKo(theme: string): [string, string][] {
  return walkChatStrings().filter((e) => e.key.startsWith(`${theme}.`)).map((e) => [e.key, e.ko]);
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
   * [ADR-0048] 인사는 통짜 한 버블이다 — 분할이 은퇴하며 시드 변주가 say[0]으로 돌아왔다.
   * 인사 앞머리("안녕! 나는 밀리야.")는 24개 공통이고 뒤의 장소만 시드에 종속되므로,
   * **문자열 전체는 시드마다 달라야** 한다. 같아지면 변주가 죽은 것이다.
   */
  assert.notEqual(s0[0].say[0], s1[0].say[0], "Q1 인사는 시드마다 달라야 한다 — 변주가 사라졌다");
  assert.notEqual(s0[1].choices[0].display, s1[1].choices[0].display);
});

// [간결 계약 2026-07-15] 조립(story-questions, garnish OFF) = say 통짜 + 질문 → 버블 수 = say.length + 1.
//   ⚠️ COMPANION_LLM(garnish) ON이면 런타임 +1버블 — 이 가드의 상한은 flag OFF 기준.
test("간결 계약: 턴당 버블 ≤3 (Q10 ≤4) — 조립 = say + 질문 통짜, garnish OFF 기준", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const [i, t] of playThrough(theme, seed, pick).entries()) {
      const q = i + 1;
      const bubbles = t.say.length + 1; // + questionBubble (index.ts 조립과 동일 산식)
      // Q10 작별(신호+되짚기+훅)만 예외 — 사용자 확정.
      //   [ADR-0048] Q1 예외는 **사라졌다.** 인사 분할이 은퇴하며 Q1이 [인사·초대·질문] 3버블로
      //   돌아왔다. 여기 Q1을 다시 예외로 넣으려는 순간, 인사에 변수가 들어왔다는 뜻이고
      //   그건 Q1 무음의 재발이다 — ADR-0046을 먼저 읽을 것.
      //
      // [버블 분할 · 편집장 결정 2026-09-05, 2안] Q2 낌새도 4까지 연다.
      //   왜 Q2만: 낌새는 카드 두 장이 **서로 다른 대상**을 가리키는 유일한 턴이라(「지도 조각」/
      //   「우는 토끼」) 한 버블에 대상 둘이 들어가야 했다 — 24개 중 17개가 그 모양이었다.
      //   나머지 턴의 「A했어! 그런데 B」는 같은 대상의 반전이라 가를 이유가 없고, 그래서 안 연다.
      //   ⚠️ 실제로 4가 되는 것은 `senseChat`에 `⏎`를 쓴 자리뿐이다 — 안 쓴 자리는 그대로 3이다.
      const max = q === 10 || q === 2 ? 4 : 3;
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

// ── [버블 분할 2026-09-05] 이음매 가드 3종 ──────────────────────────────────────
//   구분자(`⏎`)를 택한 대가는 «타입이 두 버블을 말하지 않는다»는 것이다. 그 값을 여기서 치른다.
//   배열이었다면 타입이 지켰을 세 가지를 시험이 대신 지킨다.

test("이음매: 렌더된 버블에 구분자가 남지 않는다 — split 누락 탐지", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    for (const [i, t] of playThrough(theme, seed, pick).entries()) {
      for (const b of [...t.say, t.questionBubble, ...t.choices.map((c) => c.display)]) {
        assert.ok(!b.includes(BUBBLE_SPLIT),
          `${theme}/s${seed}/${pick} q${i + 1} 버블에 구분자가 남았다(= 아이 화면에 «⏎»가 뜬다): ${b}`);
      }
    }
  }
});

test("이음매: 구분자는 senseChat에만 · 버블당 하나 — 다른 자리로 번지지 않게", () => {
  for (const theme of THEMES) {
    for (const [key, ko] of chatKo(theme)) {
      const n = ko.split(BUBBLE_SPLIT).length - 1;
      if (!n) continue;
      assert.match(key, /\.senseChat$/,
        `${key}: 구분자는 Q2 낌새(senseChat)에서만 쓴다 — 이 자리는 렌더러가 안 가른다`);
      assert.equal(n, 1, `${key}: 구분자는 버블당 하나 (지금 ${n}개 = 버블 ${n + 1}개)`);
    }
  }
});

/**
 * 🔴 **개수까지 센다.** 첫 판은 `en.includes(⏎)`만 봤는데, reviewer가 영어에 구분자를 **하나 더**
 * 넣어 보이며 그 자를 뚫었다(2026-09-05) — 한국어 두 버블 / 영어 세 버블이 통과했다.
 * 「있나」가 아니라 「몇 개인가」가 계약이다. 버블 수가 언어마다 다르면 낭독 타이밍·게임 진입이
 * 그 언어에서만 어긋나고, 한국어만 보는 우리는 영영 못 본다.
 */
test("이음매: 한국어와 영어의 버블 수가 같다", () => {
  for (const theme of THEMES) {
    for (const [key, ko] of chatKo(theme)) {
      const en = chatI18n(key, "en");
      if (!en) continue;                       // 미저작은 한국어 폴백 — 여기 소관이 아니다
      const nKo = ko.split(BUBBLE_SPLIT).length;
      const nEn = en.split(BUBBLE_SPLIT).length;
      assert.equal(nEn, nKo,
        `${key}: 한국어 ${nKo}버블 / 영어 ${nEn}버블\n  ko: ${ko}\n  en: ${en}`);
    }
  }
});

/**
 * 위 시험은 **저작 표**를 보고, 이건 **렌더 경로**를 본다 — 둘은 다른 자다.
 * `playThrough`가 `language`를 안 넘겨 여태 한국어만 돌았다(reviewer 지적 2026-09-05).
 * 영어 조립에는 프레임 문장·이름 음역이 따로 끼어들므로, 표가 옳아도 렌더가 샐 수 있다.
 */
test("이음매: 영어로 렌더해도 구분자가 남지 않는다", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) {
    const answers: QaPair[] = [];
    for (let q = 1; q <= 10; q++) {
      const t = renderAuthoredTurn({
        q, theme, seed, childName: "민준", heroName: "별이",
        state: deriveGameStateV2(answers, theme, seed), language: "en",
      });
      for (const b of [...t.say, t.questionBubble, ...t.choices.map((c) => c.display)]) {
        assert.ok(!b.includes(BUBBLE_SPLIT), `${theme}/s${seed} q${q} 영어 버블에 구분자가 남았다: ${b}`);
      }
      answers.push({ question: t.questionBubble, answer: t.choices[0].value, optionId: t.choices[0].id });
    }
  }
});
