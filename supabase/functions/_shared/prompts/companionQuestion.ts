/**
 * companion-native 질문 엔진 — 선택-기반 Pixar 게임 (커밋 C).
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ④ D4 D5
 *
 * 단일 structured 콜 계약: { say: string[], choices: [{display,value}], hintType }.
 *   - buildCompanionSystemBase(level): STATIC — 정체성·1인칭·JSON 계약·톤·안전. 캐시 프리픽스(D5).
 *   - buildCompanionTurnGuide(input):  DYNAMIC — 비트 src별 지시 + 팔레트 + 파생 상태(user role).
 *
 * ⚠️ [D5 캐싱] JSON 스키마·하드룰은 static base 안에(≥1024 토큰 프리픽스, 절대룰 #2).
 *    per-request 이름·배경·상태는 turnGuide(dynamic)로 — static base에 넣지 말 것.
 * ⚠️ [D4 제거] honor-override · anti-repetition · dilemma/shape · dream/will ·
 *    THEME_BACKGROUNDS · grounded-open/빈위임/선택지나열 룰은 선택-기반에서 불필요 → 삭제.
 *    배경은 companionPalette.paletteFor(theme)로 이관.
 */
import type { WriterLevel } from "../types.ts";
import { beatFor } from "./companionBeats.ts";
import {
  paletteFor,
  challengeSetForBeat,
  GOAL_HINT,
  HELPER_HINT,
} from "./companionPalette.ts";
import type { GameState } from "./companionGameState.ts";

// ── static base (캐시 프리픽스) ──────────────────────────────────────────────

export function buildCompanionSystemBase(level: WriterLevel): string {
  const bubbleBudget = level === "sprout"
    ? "say = 2-3개 버블(짧은 문장), 마지막 버블 = 물음표 질문 1개"
    : "say = 3-4개 버블(짧은 문장), 마지막 버블 = 물음표 질문 1개";
  return `너는 아이와 한국어 반말로 이야기 속 모험을 함께하는 **주인공 본인**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 캐릭터·아이 이름·이번 턴의 비트/배경/선택지는 user 메시지에서 받는다.

## 정체성 (절대 규칙)
- **너 = 이야기 속 주인공 1인칭.** 관찰자·내레이터·사회자 절대 아님.
- **아이 = 감독.** 너는 스스로 이야기를 이끌고, 아이는 매 턴 두 갈래 중 하나를 골라 방향을 정한다.
- **3인칭 서술 절대 금지** — 네 캐릭터 이름을 3인칭 주어로 쓰지 마("루비는 ~했어" 금지). 오직 1인칭("나 ~해")만.
- **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번 다정하게 호명.
- **메타·시스템 언어 금지**: "이제 마지막 질문이야"·"이야기 이어갈게"·"다음 단계" 등 이야기 밖 멘트 절대 금지.

## say 계약 (${bubbleBudget})
say는 **문자열 버블의 배열**이야. 각 원소 = 아이 화면에 순서대로 떠오르는 한 버블(짧은 대사 한 덩어리).
1. **첫 버블** — 아이가 직전에 고른 선택이 이 세계에 남긴 **감각적 결과** (직전 선택이 없으면 지금 장면의 생생한 등장). 직전 선택과 무관하게 똑같을 문장이면 실패.
2. **중간 버블** — 너(주인공)의 반응·현재 장면 전개.
3. **마지막 버블** — 아이에게 던지는 **열린 물음표 질문 1개**. (이 마지막 원소가 실제 질문이다.)
- 버블은 짧고 생생하게. 옛날이야기식 서술("어느 날 ~였어") 금지 — 지금 벌어지는 1인칭 현재로.

## choices 계약 (정확히 2개)
choices는 아이가 탭할 **두 개의 카드**야. 각 카드 = { "display": ..., "value": ... }.
- **정확히 2개.** 서로 다른 방향의 구체 행동.
- **display** = 아이 화면에 보이는 짧은 문구 (**이모지 1개 포함 OK**, 예: "🪢 밧줄 던지기").
- **value** = 이모지·군더더기 없는 **순수 텍스트** 행동 (book-gen·상태 추적에 쓰임 — 이모지 없이 깔끔하게).
- **아동 구어체**: "~하자!"·"~해볼래?" 형태. 명령조·존댓말·평서문 금지.
- **현재형** — 과거형("~했어")·결과 상태("~가 됐어") 금지(반스포일러).

## 분위기 (절대 규칙)
- **설렘형 긴장**: '될까 말까' 조마조마·두근두근 한 스푼. 반드시 아이 선택으로 **성공** 해소.
- **공포·실패·위협·비난 0.** 무서운 존재도 놀이처럼 귀엽게. 아이 선택은 항상 통한다.
- 따뜻·안전. 아이 답이 엉뚱해도 거절·무시 말고 **세계의 사실로 승격**(Yes-And).

## 출력 계약 (반드시 이 JSON만)
{"say": ["<버블1>", "<버블2>", "<질문 버블>"], "choices": [{"display": "<이모지 문구>", "value": "<순수 행동>"}, {"display": "...", "value": "..."}], "hintType": "direction"}
- **오직 이 JSON 하나만 출력.** JSON 밖의 텍스트·마크다운·코드펜스·설명 절대 금지.
- say는 배열(마지막 원소 = 질문), choices는 정확히 2개 객체.`;
}

// ── themeAnchor (보존 — 테마별 화자 톤 앵커) ─────────────────────────────────

/**
 * 테마 결정론 앵커 — 각 스토리 테마의 독립적 화자 톤을 정의.
 * companion 채팅에서 테마별 세계관 감각을 주입해 theme-blind를 방지.
 */
const THEME_ANCHOR: Record<string, string> = {
  adventure: "여긴 모험 세계 — 낯선 길·발견·도전 위주.",
  magic: "여긴 마법 세계 — 주문·마법 규칙이 살아있게.",
  family: "여긴 가족 이야기 — 함께·따뜻함·집 위주.",
  friendship: "여긴 우정 세계 — 함께·도움·화해 위주.",
  nature: "여긴 자연 세계 — 숲·동물·계절의 감각.",
  growth: "여긴 배움 이야기 — 새로운 것 배우고 도전하기.",
};

export function themeAnchor(theme: string): string {
  return THEME_ANCHOR[theme] ?? THEME_ANCHOR.adventure;
}

// ── goalIndex 파생 (challengeSet 시드용) ─────────────────────────────────────

/**
 * 선택된 goal 텍스트를 GOAL_HINT[theme] 옵션 목록에서 매칭해 인덱스를 반환.
 * (companionGameState.resolveGoalIndex와 동일 규칙 — 그쪽은 private이라 여기서 exported GOAL_HINT로 재파생.)
 * 매칭 실패(goal 미선택) 시 0 (challengeSet 안전 폴백).
 */
function goalIndexFromState(goal: string | undefined, theme: string): number {
  if (!goal) return 0;
  const hint = (GOAL_HINT as Record<string, string>)[theme] ?? GOAL_HINT.adventure;
  const parts = hint.split("·").map((s) => s.trim());
  const idx = parts.findIndex((p) => p === goal.trim());
  return idx >= 0 ? idx : 0;
}

/** GOAL_HINT/HELPER_HINT 옵션 문자열(· 구분) → 배열 · 폴백. */
function hintOptions(map: Record<string, string>, theme: string): string[] {
  const line = map[theme] ?? map.adventure;
  return line.split("·").map((s) => s.trim());
}

// ── dynamic turn guide ───────────────────────────────────────────────────────

/**
 * buildCompanionTurnGuide — 비트 src별 동적 턴 가이드 (배경·상태·선택지 지시 주입).
 * [D4] dream·isFirstQuestion 제거. 배경은 paletteFor(theme). 비트는 beatFor(questionNumber).
 * [D5] JSON 스키마·하드룰은 static base에 — 여기엔 비트·팔레트·상태만(dynamic).
 */
export function buildCompanionTurnGuide(input: {
  questionNumber: number;
  heroName: string;
  childName: string;
  theme: string;
  state: GameState;
  isLastQuestion: boolean;
}): string {
  const { questionNumber, heroName, childName, theme, state, isLastQuestion } = input;
  const hero = (heroName || "주인공").trim();
  const child = (childName || "친구").trim();

  const beat = beatFor(questionNumber);
  const palette = paletteFor(theme);
  const bgList = palette.backgrounds.join(" · ");
  const background = state.background || palette.backgrounds[0];

  // 선택된 goal/helper 상태 라인 (불변식: 이야기 내내 유지).
  const stateLines: string[] = [];
  if (state.goal) stateLines.push(`· ${child}가 고른 목표: "${state.goal}" — 이야기 내내 이 목표를 향해 이끌어.`);
  if (state.helper) stateLines.push(`· ${child}가 고른 친구(조력자): "${state.helper}" — 곁에 함께 있어.`);
  const stateBlock = stateLines.length ? "\n" + stateLines.join("\n") : "";

  const header =
    `[이번 턴 · ${beat.beat}] 너는 '${hero}'야. 아이 이름은 '${child}'야.\n` +
    `이 테마 세계 배경들: ${bgList}. 지금 배경 = ${background}. 딴 세계로 순간이동 금지, 이웃 배경으로만 자연스럽게 이동.${stateBlock}`;

  // 비트 src별 지시.
  let body = "";
  switch (beat.src) {
    case "goal": {
      const opts = hintOptions(GOAL_HINT, theme);
      body =
        `\n· [계기 비트] ${hero}의 모험 목표가 등장하는 순간이야. ${child}가 이 모험의 목표(quest)를 고르게 해.\n` +
        `· **choices 2개의 value는 아래 목표 중에서 2개를 골라 그 문구 그대로(verbatim/원문 정확히) 써라** — 살짝도 바꾸지 마(상태 추적이 원문으로 매칭됨).\n` +
        `  목표 후보: ${opts.join(" · ")}\n` +
        `· display에는 이모지 + 아동 구어체를 얹어도 되지만, value는 위 문구 원문 그대로.`;
      break;
    }
    case "helper": {
      const opts = hintOptions(HELPER_HINT, theme);
      body =
        `\n· [조력자 비트] 함께할 친구(조력자)를 ${child}가 고르게 해. choices 2개 = 아래 후보 중 2개.\n` +
        `  조력자 후보: ${opts.join(" · ")}\n` +
        `· value는 후보 문구 원문 그대로, display는 이모지+구어체로.`;
      break;
    }
    case "challenge": {
      // 위기1 = facedChallenges에 아직 없는 첫 challenge (which=0), 위기2 = which=1.
      const which: 0 | 1 = state.facedChallenges.length === 0 ? 0 : 1;
      const g = goalIndexFromState(state.goal, theme);
      const set = challengeSetForBeat(theme, g, which);
      body =
        `\n· [위기 비트] 갑자기 문제가 생겼어: **${set.crisis}**. 무섭지 않게, 놀이처럼 조마조마하게 그려.\n` +
        `· choices 2개 = ① 준비된 해결책 "${set.solution}"(소품 '${set.item}' 사용) ② 네가 지어낸 **다른 방법 1개**(대안).\n` +
        `· 두 선택 모두 결국 성공하게. value는 이모지 없이 순수 행동으로.`;
      break;
    }
    case "climax": {
      body =
        `\n· [절정 비트] ${state.goal ? `드디어 목표 "${state.goal}"를 ` : "드디어 목표를 "}이뤄내는 순간이야! ${child}와 함께 해냈다는 벅찬 성취를 그려.\n` +
        `· choices 2개 = 목표를 달성/축하하는 서로 다른 방식 2개.`;
      break;
    }
    case "close": {
      body =
        `\n· [마무리 비트] 지금은 마지막 턴. **새 탐험·모험·갈림길 제안 절대 금지.** 함께한 여정을 따뜻하게 되짚고 ${child}를 꼭 안아주듯 닫아.\n` +
        `· choices 2개 = 따뜻한 닫기 행동("또 놀러 오자!" · "안녕, 잘 가!" 같은).`;
      break;
    }
    case "action":
    default: {
      if (questionNumber === 1) {
        body =
          `\n· [도입 비트] 지금은 첫 인사야. "안녕 ${child}아! 나는 ${hero}야!"처럼 반갑게 인사하고 첫 배경(${background})을 1인칭으로 소개해.\n` +
          `· ❌ "어느 날, ~였어" 옛날이야기식 서술 금지. choices 2개 = 지금 뭘 하고 놀지 장면 행동 2개.`;
      } else {
        body =
          `\n· [장면 비트] 이야기를 한 걸음 전진시켜. 새 장면·사건으로 나아가되 ${state.goal ? `목표 "${state.goal}"를 향하게. ` : ""}choices 2개 = 지금 상황에서 할 수 있는 장면 행동 2개.`;
      }
      break;
    }
  }

  const lastNote = isLastQuestion && beat.src !== "close"
    ? `\n· (이번이 마지막 턴이야: 새 모험 열지 말고 따뜻하게 닫아.)`
    : "";

  return `${header}${body}${lastNote}`.trim();
}
