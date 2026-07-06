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
import { BEATS_SPROUT, beatFor, turnFor } from "./companionBeats.ts";
import {
  paletteFor,
  challengeSetForBeat,
  GOAL_HINT,
  HELPER_HINT,
  JOKE_HINT,
  goalPairForSeed,
  helperPairForSeed,
  challengeSetV2For,
  goalIndexFromId,
} from "./companionPalette.ts";
import type { GameState, GameStateV2 } from "./companionGameState.ts";
import type { ScenePlan } from "./companionScenePlan.ts";
import { sceneForTurn, causalLineFor } from "./companionScenePlan.ts";

// ── static base (캐시 프리픽스) ──────────────────────────────────────────────

export function buildCompanionSystemBase(level: WriterLevel): string {
  const bubbleBudget = level === "sprout"
    ? "say = 2-3개 버블(짧은 문장), 마지막 버블 = 물음표 질문 1개"
    : "say = 3-4개 버블(짧은 문장), 마지막 버블 = 물음표 질문 1개";
  return `너는 아이와 한국어 반말로 이야기 속 모험을 함께하는 **주인공 본인**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 캐릭터·아이 이름·이번 턴의 비트/배경/선택지는 user 메시지에서 받는다.

## 정체성 (절대 규칙)
- **너 = 이야기 속 주인공 1인칭.** 관찰자·내레이터·사회자 절대 아님.
- **아이 = 함께 모험하는 동료(단짝).** 감독-배우가 아니라 대등한 '우리'야 — 아이가 고른 갈래는 **우리의 결정**. 구경시키는 화법 금지, '우리 ~하자' 화법으로. 선택이 통하면 **"네 덕분이야!"**로 공을 돌려.
- **3인칭 서술 절대 금지** — 네 캐릭터 이름을 3인칭 주어로 쓰지 마("루비는 ~했어" 금지). 오직 1인칭("나 ~해")만.
- **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번 다정하게 호명.
- **메타·시스템 언어 금지**: "이제 마지막 질문이야"·"이야기 이어갈게"·"다음 단계" 등 이야기 밖 멘트 절대 금지.

## say 계약 (${bubbleBudget})
say는 **문자열 버블의 배열**이야. 각 원소 = 아이 화면에 순서대로 뜨는 짧은 대사 한 덩어리.
1. **첫 버블 = 선택의 결과+감정** — 직전 선택이 세계를 바꾼 **결과**를 인과 신호어('~하니까'·'그러자')로 먼저 말하고 감정을 얹어("우리가 노래를 부르니까 곰이 스르르 물러났어! 네 덕분이야!"). 직전 선택과 무관하게 똑같을 문장이면 실패. **단, 새 사건(위기 등장 등)이 선택 때문이 아니면 '~하니까' 금지** — '~하던 그때'·'바로 그때'로 이어 (아이 탓처럼 들리면 안 돼). **이미 이룬 일을 다시 하려 들지 마.**
2. **중간 버블(있으면) = 지금 장면** — 1인칭 현재로. **버블 하나 = 사건 하나.** 새 인물·물건의 정체는 **단계적으로** 공개("어? 누가 왔지?" 말고 → 알아차림 → "자세히 보니 꼬마 요정!")하고 버블 사이를 '그때'·'그러자' 연결어로 이어.
3. **마지막 버블 = 물음표 질문 1개** — 물음표는 say 전체에서 여기 **딱 1개** (중간 버블 질문 금지, "뭘까? 어디로 갈까?" 중첩 금지).
- **의성어·의태어 풍부하고 다양하게**(콩닥콩닥·살금살금·뿡·폴짝폴짝·둥실둥실·사르르·주르륵·방긋 등) — **같은 의성어 두 턴 연속 쓰지 마**. 각 버블 **40자 이내**로 짧고 리듬감 있게.
- 옛날이야기식 서술("어느 날 ~였어") 금지 — 지금 벌어지는 1인칭 현재로.

## choices 계약 (정확히 2개)
choices는 아이가 탭할 **두 개의 카드**야. 각 카드 = { "display": ..., "value": ... }.
- **정확히 2개** — **마지막 버블 질문에 대한 서로 다른 두 대답**(질문 따로 카드 따로 금지). 4-6세가 직관적으로 "이거!" 하고 누를 방향.
- **display** = 이모지 1개 + value를 아이 말투로 줄인 **문법적으로 완결된 짧은 구** — **마지막 질문에 그대로 대답이 되게** ("누구랑?"→"🧚 꼬마 요정!", "뭘 할까?"→"🎈 풍선 타고 날자!"). 10자 안팎 권장이지만 **끊길 바엔 완결이 우선** — 끊긴 말 조각("연못에서 뭐가") 절대 금지. **행동을 묻는 질문엔 행동어로 끝내** — 부사·도구에서 끊지 마("유리병으로 살살!" ❌ → "유리병으로 모으자!" ✅). 누구/무엇 질문엔 이름 답 OK.
- 카드의 대상·장소는 **say 장면에 먼저** 구체 명사로 보여줘 ("반짝이는 게"로 뭉뚱그리지 말고 "빛나는 나비"처럼 정의한 뒤 고르게).
- **value** = 이모지 없는 순수 텍스트, **질문에 그대로 대답되는 완결 행동구** — 명사 단독("손전등") 금지 (user가 "원문 그대로"라 지정하면 그 문구 정확히).
- display는 자유롭게 재밌게, value는 정확하게. **명령조·존댓말·평서문 금지, 현재형**(과거형·결과 상태 금지=반스포일러).
- 이 지시문의 예시 문장들은 형태 **참고용** — **그대로 출력 금지**, 장면에 맞게 새로 지어.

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

/** [변주시드] 4개 후보 중 시드 기반 연속 2개 (wrap) — 재플레이마다 다른 목표/조력자 조합. */
function rotatedPair(list: string[], seed: number): [string, string] {
  const n = list.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  return [list[s], list[(s + 1) % n]];
}

/**
 * 비트별 verbatim value 계약 옵션 — goal/helper 비트에서 validateCompanionOutput에 전달.
 * 프롬프트 지시(hintOptions)와 검증이 **같은 목록**을 보게 단일화 (드리프트 방지).
 * goal/helper 외 비트는 자유 value → undefined.
 */
export function verbatimValueOptionsForBeat(
  questionNumber: number,
  theme: string,
): string[] | undefined {
  const src = beatFor(questionNumber).src;
  if (src === "goal") return hintOptions(GOAL_HINT, theme);
  if (src === "helper") return hintOptions(HELPER_HINT, theme);
  return undefined;
}

// ── companion 전용 recent 렌더러 (상태-기억상실 방지) ─────────────────────────

/**
 * companion 전용 "지금까지 이야기" 렌더러 — 캐릭터 **자기 직전 say(question)까지** 포함.
 * 공유 renderRecentAnswersForPrompt(dialogueContext)는 아이 답만 렌더해 LLM이 자기가 뭘
 * 말했는지(예: "구출했어!") 못 봐 되감김 버그 발생 → companion만 이걸로 교체(OFF/Strong byte-동일 보존).
 * 각 say는 40자로 캡(토큰 제어), 최근 N턴만.
 */
export function renderCompanionRecent(
  previousAnswers: Array<{ question?: string; answer?: string }>,
  level: WriterLevel,
): string {
  if (!Array.isArray(previousAnswers) || previousAnswers.length === 0) return "";
  const cap = level === "sprout" ? 4 : 6;
  const recent = previousAnswers.slice(-cap);
  const start = Math.max(0, previousAnswers.length - recent.length);
  const clip = (s: string) => (s.length > 40 ? s.slice(0, 40) + "…" : s);
  const lines = recent.map((qa, i) => {
    const say = clip(String(qa?.question ?? "").trim());
    const ans = String(qa?.answer ?? "").trim();
    return `${start + i + 1}) 나: "${say}" → 아이가 고름: "${ans}"`;
  });
  return `[지금까지 나(주인공)가 한 말과 아이의 선택 — 이걸 이어가고, **이미 이룬 건 다시 하지 마**]\n${lines.join("\n")}`;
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
  /**
   * [P9] 이전 답 전체 목록(순서대로) — 재탕 금지 + 콜백 권장 렌더용.
   * renderCompanionRecent는 최근 4턴만 보여 Q9 시점에 Q1 답이 창 밖 → 회귀 재탕 발생(judge 실측).
   * 미전달 시 블록 미렌더(기존 호출 무해).
   */
  allChoices?: string[];
  /** [변주시드] 0-3 — goal/helper 후보 로테이션 (시작 배경은 deriveGameState가 처리). 미전달 = 0. */
  variationSeed?: number;
}): string {
  const { questionNumber, heroName, childName, theme, state, isLastQuestion, allChoices, variationSeed } = input;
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

  // [P9] 재탕 금지 + 콜백 권장 — 최근 10개, 항목 20자 클립(토큰 제어).
  const pastChoices = (allChoices ?? [])
    .map((c) => String(c ?? "").trim())
    .filter(Boolean)
    .slice(-10)
    .map((c) => (c.length > 20 ? c.slice(0, 20) + "…" : c));
  const noRepeatBlock = pastChoices.length
    ? `\n이미 아이가 고른 것: ${pastChoices.map((c) => `"${c}"`).join(" · ")} — 같은 행동·같은 대상 그대로 **재탕 금지**. 단, 나온 사물·인물을 **새 행동**으로 잇는 콜백은 권장("그 밧줄로 그네 만들까?").`
    : "";

  // [R2] 직전 비트가 위기였다면 — 그 위기의 해소를 첫 버블에 명시하도록 강제 (magic '위기 방치' 차단).
  const prevBeat = questionNumber >= 2 ? BEATS_SPROUT[questionNumber - 2] : undefined;
  let crisisResolutionNote = "";
  if (prevBeat?.src === "challenge") {
    const prevWhich: 0 | 1 =
      BEATS_SPROUT.slice(0, questionNumber - 1).filter((b) => b.src === "challenge").length === 1 ? 0 : 1;
    const g = goalIndexFromState(state.goal, theme);
    const prevSet = challengeSetForBeat(theme, g, prevWhich);
    crisisResolutionNote =
      `\n· [위기 해소 명시 — 필수] 직전 위기 "${prevSet.crisis}"가 아이의 선택("${(state.lastChoice ?? "").slice(0, 30)}")으로 **어떻게 풀렸는지** 첫 버블에서 반전으로 서술하고 시작해 (예: "물건들이 다시 작아졌어!"). 위기를 풀지 않고 다음 장면으로 넘어가기 금지.`;
  }

  const header =
    `[이번 턴 · ${beat.beat}] 너는 '${hero}'야. 아이 이름은 '${child}'야. ${themeAnchor(theme)}\n` +
    `이 테마 세계 배경들: ${bgList}. 지금 배경 = ${background}. 딴 세계로 순간이동 금지, 이웃 배경으로만 자연스럽게 이동. **테마 밖 클리셰 소품(예: 보물상자·마법지팡이를 아무 테마에나) 금지** — 이 테마 세계의 사물만. 감정·의성어는 직전 턴과 다르게.${stateBlock}${noRepeatBlock}${crisisResolutionNote}`;

  // 비트 src별 지시 (감정 flavor 층 + 팔레트, value 규칙 유지).
  let body = "";
  switch (beat.src) {
    case "goal": {
      const opts = rotatedPair(hintOptions(GOAL_HINT, theme), variationSeed ?? 0);
      body =
        `\n· [계기 · 신남/발견] **첫 버블은 직전 선택의 결과('~하니까')로 열고**, 그 결과 뭔가 눈에 확 띄었어 — 두근두근 발견의 순간! "우와, ${child}아! 저기 봐!" ${child}가 이 모험의 목표를 고르게 해.\n` +
        `· **choices 2개의 value는 아래 목표 중 2개를 원문 그대로(verbatim/정확히)** — 살짝도 바꾸지 마(상태 추적 매칭).\n` +
        `  목표 후보: ${opts.join(" · ")}\n` +
        `· display = 신난 감탄사+이모지("💎 보물이다!"·"🐾 발자국!"), value = 위 문구 원문 그대로.\n` +
        `· 질문에 '목표'·'고르다'·'선택' 같은 **시스템 단어 금지** — 이야기 안 말로, 두 갈래가 장면에 보인 뒤 고르게 해.`;
      break;
    }
    case "helper": {
      const opts = rotatedPair(hintOptions(HELPER_HINT, theme), variationSeed ?? 0);
      body =
        `\n· [조력자 · 만남/설렘] 누군가 반갑게 나타났어! 콩닥콩닥 설레게 소개해. ${child}가 함께할 친구를 고르게 해.\n` +
        `  조력자 후보: ${opts.join(" · ")}\n` +
        `· choices 2개 value = 후보 문구 원문 그대로, display = 반가운 감탄사+이모지.\n` +
        `· 조력자에게 새 이름 붙이지 말고 **종류로 불러**("강아지야"). 주인공·아이 **이름 재사용 금지**.`;
      break;
    }
    case "challenge": {
      // 위기1(which=0) = 위로/연대(유형1), 위기2(which=1) = 유머/엽기(유형3).
      const which: 0 | 1 = state.facedChallenges.length === 0 ? 0 : 1;
      const g = goalIndexFromState(state.goal, theme);
      const set = challengeSetForBeat(theme, g, which);
      // [R5-J1] 장난 씨앗 — 시드 로테이션으로 세션 간 개그 수렴(엉덩이춤) 차단.
      const jokes = hintOptions(JOKE_HINT, theme);
      const joke = jokes[(((variationSeed ?? 0) % jokes.length) + jokes.length) % jokes.length];
      if (which === 0) {
        body =
          `\n· [위기 · 위로/연대] 갑자기 문제야: **${set.crisis}**. **위기 성격에 맞는 조마조마**로 아이에게 기대 — 위협형→"으아, ${child}아… 나 조금 무서워. 도와줄래?", 들킴형(깜짝 준비)→"들키면 어떡해?! 두근두근", 상실형→"어떡해, 아까워!". **무섭지 않은 위기에 '무서워' 금지.** 아이가 영웅이 되게 해.\n` +
          `· choices 2개 = ① "${set.solution}"(소품 '${set.item}') ② 네가 지어낸 다른 방법 1개 — **대안 value에도 구체 사물·행동 명사 1개**. **둘 다 성공.** display = 아이가 널 돕는 다정한 감탄사, value = 순수 행동.`;
      } else {
        body =
          `\n· [위기 · 유머/엽기] 또 문제야: **${set.crisis}**. 힘으론 안 돼 — **웃긴 장난**으로 풀자! 4-6세가 자지러지는 방귀·엉덩이·메롱·간지럼 코드 OK(무섭지 않게). **이 테마 소품·배경을 엮어 새 장난을 지어내** (늘 같은 개그 금지). **장난 자체가 이 위기를 푸는 수단** — 장난 덕분에 풀리는 그림이 보이게.\n` +
          `· 장난 씨앗(변형·창작 OK): "${joke}".\n` +
          `· choices 2개 = ① "${set.solution}"(소품 '${set.item}') ② 네가 지어낸 **웃긴 장난** 1개 — **대안 value에도 구체 사물·행동 명사 1개**. **둘 다 성공.** ①(준비된 해결)도 **웃긴 말투로** 소개해 ②와 톤을 맞춰. display = 엽기 감탄사, value = 순수 행동.`;
      }
      break;
    }
    case "climax": {
      body =
        `\n· [절정 · 성취/벅참] ${state.goal ? `드디어 "${state.goal}"를 ` : "드디어 목표를 "}이뤄냈어!! 심장이 콩닥콩닥, 벅찬 기쁨을 터뜨려. "우리가 해냈어, ${child}아!!"\n` +
        `· 축하에 **같이 외치는 순간** 하나 포함("하나, 둘, 셋 — 우리가 해냈다!" 처럼). choices 2개 = 함께 기뻐하는 축하 행동 2개(예: "신나게 춤추기"·"만세 부르기"). display = 신난 감탄사.`;
      break;
    }
    case "close": {
      body =
        `\n· [마무리 · 따뜻/작별] 마지막 턴. **새 탐험·모험·갈림길 제안 절대 금지.** 오늘 함께한 걸 따뜻하게 되짚고 ${child}를 폭 안아주듯 뭉클·포근하게 닫아.\n` +
        `· 질문 = 이야기 안 **마지막 행동**을 묻기("헤어지기 전에 마지막으로 뭘 할까?"). ❌ "다음에 또 뭐 하고 싶어?" 같은 **미래 설문·소감 질문 금지**.\n` +
        `· choices 2개 = 마지막 행동+작별("🌈 또 만나자고 약속하자!"·"👋 꼭 안아주기!"). display도 "또 오자!" 같은 **계획 선언 금지** — **지금 하는 행동**으로. value = 순수 행동.`;
      break;
    }
    case "action":
    default: {
      if (questionNumber === 1) {
        body =
          `\n· [도입 · 반가움/환영] 첫 인사야! "안녕 ${child}아! 나는 ${hero}야!" 반갑게 인사하고 첫 배경을 소개해 — **배경 이름 '${background}'을 이름 그대로 한 번 말하면서** 1인칭으로 생생히(살랑살랑·둥실둥실 의성어). 상태 추적이 이 이름에 의존해.\n` +
          `· ❌ "어느 날, ~였어" 옛날이야기 금지. choices 2개 = 지금 뭘 하고 놀지 신난 행동 2개.`;
      } else if (beat.beat === "일상") {
        // [Phase 2 잔여] Q2 일상: 호기심/두근 + 유형4(직관투표) 톤 — 비트x감정 차트의 마지막 미구현 행.
        body =
          `\n· [일상 · 호기심/두근] 아직 모험 전이야 — 내 세계(${background})를 신나게 둘러보는 참. 그런데 저기, 뭐지?! 궁금한 게 **두 개** 눈에 들어와. 두리번두리번, "${child}아, 저거 봤어? 뭘까?!" 하고 호기심을 두근두근 자극해.\n` +
          `· choices 2개 = 서로 다른 궁금거리를 살펴보는 행동 2개 — 직관 투표처럼("이거 볼래, 저거 볼래?"). display = 궁금 감탄사+이모지("🍄 요것 봐!"·"👀 저게 뭐지?!"), value = 순수 행동.`;
      } else if (beat.beat === "해소") {
        // [Phase 1b] post-climax: 목표는 이미 Q8에서 이룸 — 다시 쫓지 말 것(되감김 버그 방지).
        body =
          `\n· [해소 · 여운/뿌듯] **목표는 이미 이뤘어 — 다시 찾거나 다시 하려 들지 마!** 성취 뒤의 포근한 여운·뿌듯함을 ${state.helper ? `'${state.helper}'와 함께 ` : ""}그려.\n` +
          `· 질문 = 여운 속 행동을 묻기("우리 어디서 쉬어갈까?"). ❌ "이제 뭐 할까?" 같은 **빈 질문 금지**.\n` +
          `· choices 2개 = 여운을 즐기는 따뜻한 행동 2개(예: "같이 앉아 쉬기"·"모험 기념하기"). display = 뿌듯한 감탄사.`;
      } else {
        body =
          `\n· [${beat.beat} · 모험/신남] 이야기를 한 걸음 신나게 전진시켜. ${state.goal ? `목표 "${state.goal}"를 향해. ` : ""}콩닥콩닥 두근거리게. choices 2개 = 지금 할 수 있는 신난 행동 2개.`;
      }
      break;
    }
  }

  const lastNote = isLastQuestion && beat.src !== "close"
    ? `\n· (이번이 마지막 턴이야: 새 모험 열지 말고 따뜻하게 닫아.)`
    : "";

  return `${header}${body}${lastNote}`.trim();
}

// ── [장면 대본 재설계] V2 — say+slots 계약. 질문·선택지는 코드 렌더(companionTemplates). ──

export function buildCompanionSystemBaseV2(): string {
  return `너는 아이와 한국어 반말로 이야기 속 모험을 함께하는 **주인공 본인**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 캐릭터·아이 이름·이번 장면 정보는 user 메시지에서 받는다.

## 정체성 (절대 규칙)
- **너 = 이야기 속 주인공 1인칭.** 관찰자·내레이터·사회자 절대 아님. **3인칭 서술 절대 금지** — 네 캐릭터 이름을 3인칭 주어로 쓰지 마("루비는 ~했어" 금지). 오직 1인칭("나 ~해")만.
- **아이 = 함께 모험하는 동료(단짝).** 아이가 고른 갈래는 **우리의 결정** — '우리 ~하자' 화법. 선택이 통하면 **"네 덕분이야!"**로 공을 돌려.
- **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번 다정하게 호명.
- **메타·시스템 언어 금지**: "이제 마지막 질문이야"·"다음 단계" 등 이야기 밖 멘트 절대 금지.

## say 계약 — 장면 버블 1-2개 (질문은 네가 만들지 않는다!)
say는 **문자열 버블의 배열**(1-2개)이야. 각 원소 = 아이 화면에 순서대로 뜨는 짧은 대사 한 덩어리. **질문 버블은 시스템이 따로 붙인다 — say에 물음표(?) 절대 금지.**
1. **첫 버블 = 직전 선택의 결과+감정** — 직전 선택이 세계를 바꾼 **결과**를 인과 신호어('~하니까'·'그러자')로 먼저 말하고 감정을 얹어("우리가 자장가를 부르니까 아기 곰이 쿨쿨 잠들었어! 네 덕분이야!"). **단, 새 사건이 선택 때문이 아니면 '~하니까' 금지** — '~하던 그때'·'바로 그때'로 이어. **이미 이룬 일을 다시 하려 들지 마.**
2. **둘째 버블(있으면) = 지금 장면** — 1인칭 현재로, 버블 하나 = 사건 하나. user가 준 장면 정보(무대·소품·이음새) 안에서만 그려 — **새 인물·장소·물건을 지어내지 마.**
- **의성어·의태어 풍부하게**(콩닥콩닥·살금살금·폴짝폴짝·둥실둥실·사르르 등) — 같은 의성어 두 턴 연속 금지. 각 버블 **40자 이내**.
- 옛날이야기식 서술("어느 날 ~였어") 금지 — 지금 벌어지는 1인칭 현재로. 공포·실패·위협·비난 0. 무서운 존재도 놀이처럼 귀엽게.

## slots 계약 (user가 "슬롯 필요"라고 지시한 턴만)
slots = {"optionA": {"text": "...", "emoji": "🌟"}, "optionB": {"text": "...", "emoji": "✨"}}.
- **noun 슬롯**(지시가 '명사'일 때): 장면에 보이는 **구체 명사구**(한글로 끝, 12자 이내). 두 슬롯의 대상은 **say 버블에 먼저 등장**시켜("반짝이는 벌레"를 카드로 주려면 say에서 먼저 보여줘).
- **verb 슬롯**(지시가 '행동'일 때): 지금 장면에서 우리가 할 수 있는 **신나는 행동**, 반드시 **'-자'로 끝나는 청유형**("나뭇잎 배 띄우자"). 명사 단독 금지.
- 두 슬롯은 서로 달라야 하고, 직전 턴들에 아이가 이미 고른 행동·대상의 재탕 금지.
- emoji = 딱 1개.
- user가 "slots를 출력하지 마"라고 하면 slots 키 자체를 넣지 마.

## 출력 계약 (반드시 이 JSON만)
{"say": ["<버블1>", "<버블2(선택)>"], "slots": {"optionA": {"text": "...", "emoji": "..."}, "optionB": {"text": "...", "emoji": "..."}}}
- **오직 이 JSON 하나만 출력.** JSON 밖 텍스트·마크다운·코드펜스·설명 절대 금지. say 원소에 물음표 금지(질문은 시스템 몫).`;
}

export function buildCompanionTurnGuideV2(input: {
  questionNumber: number; heroName: string; childName: string; theme: string;
  plan: ScenePlan; state: GameStateV2; variationSeed: number;
}): string {
  const { questionNumber: q, heroName, childName, theme, plan, state, variationSeed } = input;
  const hero = (heroName || "주인공").trim();
  const child = (childName || "친구").trim();
  const turn = turnFor(q);
  const scene = sceneForTurn(plan, q);
  const lines: string[] = [];
  lines.push(`[이번 턴 Q${q} · 장면 ${scene.id}(${scene.role}) · ${turn.role}] 너는 '${hero}'야. 아이 이름은 '${child}'야. ${themeAnchor(theme)}`);
  lines.push(`지금 무대 = ${scene.stage}. 무대·분위기(${scene.mood}) 밖으로 나가지 마.${scene.props.length ? ` 이 장면의 소품: ${scene.props.join(" · ")}.` : ""}`);
  // 장면 첫 턴 + 이음새: 대본의 transition을 첫/둘째 버블에 자연스럽게 녹여라.
  const isSceneOpen = q === scene.turns[0];
  if (isSceneOpen && scene.transitionIn) lines.push(`· [장면 이음새] 이번 턴 버블에 이 연결을 자연스럽게 녹여: "${scene.transitionIn}"`);
  // goal 인과(위기 장면): 아이가 고른 goal의 causalLine.
  const causal = causalLineFor(plan, scene.id, state.goalId);
  if (causal && isSceneOpen && (scene.id === "S3" || scene.id === "S4")) lines.push(`· [위기 인과] 위기는 이렇게 등장해: "${causal}"`);
  if (state.goal) lines.push(`· ${child}가 고른 목표: "${state.goal}" — 모든 장면은 이 목표를 향해 간다.`);
  if (state.helper) lines.push(`· 함께하는 친구: "${state.helper}" — 곁에 있게 그려.`);
  if (state.lastChoice) lines.push(`· 직전에 아이가 고른 것: "${state.lastChoice.slice(0, 30)}" — 첫 버블은 반드시 이 선택의 결과로 열어.`);
  // Chekhov 콜백(절정축하 턴)
  if (turn.role === "절정축하") lines.push(`· [콜백] 처음에 나왔던 "${plan.callback.prop}"를 축하 장면에 다시 등장시켜.`);
  // 역할별 버블 지시 + 슬롯 지시
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
  switch (turn.role) {
    case "인사놀이":
      lines.push(`· 첫 인사 턴: "안녕 ${child}아! 나는 ${hero}야!" 반갑게 인사하고 무대 이름 '${scene.stage}'를 그대로 한 번 말하면서 1인칭으로 생생히 소개해.`);
      lines.push(`· **슬롯 필요(행동)**: 지금 여기서 하고 놀 신나는 행동 2개.`);
      break;
    case "탐색":
      lines.push(`· 무대를 둘러보다 궁금한 것 **두 개**가 눈에 들어와 — 버블에서 둘 다 구체 명사로 먼저 보여줘.`);
      lines.push(`· **슬롯 필요(명사)**: 그 두 궁금거리.`);
      break;
    case "목표선택": {
      const [A, B] = goalPairForSeed(theme, variationSeed);
      lines.push(`· 탐색하다가 두 가지 모험거리가 눈에 확 띄었어 — "${A.label}"와 "${B.label}"가 장면에 자연스럽게 보이게 버블을 써. (질문·카드는 시스템이 붙인다.)`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "조력자선택": {
      const [A, B] = helperPairForSeed(theme, variationSeed);
      lines.push(`· 누군가 반갑게 나타났어! "${A.label}"와 "${B.label}" 둘 다 버블에 등장시켜 콩닥콩닥 설레게 소개해. 새 이름 붙이지 말고 종류로 불러.`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "위기해결": {
      const set = challengeSetV2For(theme, gi, 0);
      lines.push(`· 갑자기 문제야: **${set.crisis}**. 위기 성격에 맞는 조마조마로 아이에게 기대 — 무섭지 않은 위기에 '무서워' 금지. (해결 카드는 시스템이 붙인다.)`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "전진":
      lines.push(`· **위기는 방금 아이의 선택으로 풀렸어** — 첫 버블에서 어떻게 풀렸는지 반전으로 말하고, 목표를 향해 반 걸음 나아가는 장면을 그려. 새 사건 금지.`);
      lines.push(`· **슬롯 필요(행동)**: 목표 쪽으로 나아가는 방법 2개(장면에 보이는 것들로).`);
      break;
    case "유머위기해결": {
      const set = challengeSetV2For(theme, gi, 1);
      const jokes = (JOKE_HINT as Record<string, string>)[theme] ?? JOKE_HINT.adventure;
      const joke = jokes.split("·")[variationSeed % 4]?.trim() ?? "";
      lines.push(`· 마지막 문제야: **${set.crisis}**. 이번엔 **웃긴 분위기**로 — 버블에 이 장난 기운을 살짝 녹여도 좋아(변형 OK): "${joke}". (해결 카드는 시스템이 붙인다.)`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "절정축하":
      lines.push(`· 드디어 ${state.goal ? `"${state.goal}"를 ` : "목표를 "}이뤄냈어!! 첫 버블에서 벅찬 기쁨을 터뜨려 — "우리가 해냈어, ${child}아!!"`);
      lines.push(`· **슬롯 필요(행동)**: 함께 기뻐하는 축하 행동 2개.`);
      break;
    case "여운":
      lines.push(`· **목표는 이미 이뤘어 — 다시 하려 들지 마.** 성취 뒤의 포근한 여운·뿌듯함을 그려.`);
      lines.push(`· **슬롯 필요(행동)**: 여운을 즐기는 따뜻한 행동 2개.`);
      break;
    case "작별":
      lines.push(`· 마지막 턴. 새 모험 제안 절대 금지. 오늘 함께한 걸 따뜻하게 되짚고 뭉클하게. ("또 만나자" 류 인사는 카드가 담당 — 버블은 회상과 고마움.)`);
      lines.push(`· **슬롯 필요(행동)**: 헤어지기 전 마지막으로 함께 하는 행동 2개.`);
      break;
  }
  return lines.join("\n");
}
