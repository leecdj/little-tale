/**
 * companion-native 질문 엔진 — 선택-기반 Pixar 게임.
 * spec: docs/superpowers/specs/2026-07-05-companion-choice-pixar-design.md § ④ D4 D5
 * spec: docs/superpowers/specs/2026-07-06-*(장면 대본 재설계) § ④
 *
 * [Task 13] 구 비트-스케줄 경로(buildCompanionSystemBase/buildCompanionTurnGuide/
 *   verbatimValueOptionsForBeat)는 say+slots V2 경로로 완전 대체되어 제거됨.
 *   themeAnchor · renderCompanionRecent는 V2에서도 소비하므로 보존.
 */
import type { WriterLevel } from "../types.ts";
import { turnFor } from "./companionBeats.ts";
import {
  JOKE_HINT,
  goalPairForSeed,
  helperPairForSeed,
  challengeSetV2For,
  goalIndexFromId,
} from "./companionPalette.ts";
import type { GameStateV2 } from "./companionGameState.ts";
import type { ScenePlan } from "./companionScenePlan.ts";
import { sceneForTurn, causalLineFor } from "./companionScenePlan.ts";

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

// ── [완전저작 spec 2026-07-07 §⑥] COMPANION_LLM=on 전용 — 저작 버블 뒤 감정 양념 ──

/** 저작 버블 조립 후 additive로 얹는 감정 한 마디 프롬프트. 저작 문장 변형 금지·실패 시 생략. */
export function buildGarnishPrompts(i: {
  heroName: string; childName: string; theme: string; recentBlock: string; lastResultBubble: string;
}): { system: string; user: string } {
  return {
    system: `너는 이야기 속 주인공 '${i.heroName}' 1인칭이야. 방금 일어난 일에 대한 **감정 감탄 한 마디**(30자 이내, 반말, 물음표 금지, 의성어 1개, 3인칭 금지, 새 사건·인물·장소 발명 금지)를 JSON {"say": ["<한 마디>"]}로만 출력해.`,
    user: `${i.recentBlock}\n\n${themeAnchor(i.theme)}\n방금 일어난 일: "${i.lastResultBubble}"\n아이 이름: ${i.childName}`,
  };
}
