/**
 * companionTemplates.ts — 질문-선택지 페어 템플릿 렌더러 (문법은 코드가, 슬롯만 LLM).
 * spec 2026-07-06 § ③. 질문 골격은 variationSeed 로테이션 변형 2개씩.
 */
import { josa, kiToNikka } from "../koreanJosa.ts";
import type { TurnRole } from "./companionBeats.ts";
import type { AuthoredOption, AuthoredSolution, ChallengeSetV2, ExploreNoun } from "./companionPalette.ts";
import {
  paletteV2For,
  qFragOf,
  resultOf,
  greetingFor,
  poolFor,
  explorePairFor,
  crisisIntroFor,
  transitionFor,
  climaxLineFor,
  farewellLineFor,
  rotatedPairV2,
  optionById,
  goalPairForSeed,
  helperPairForSeed,
  challengeSetV2For,
  goalIndexFromId,
} from "./companionPalette.ts";

export type Tier2Slot = { text: string; emoji: string };
export type RenderedChoice = { display: string; value: string; id: string };
export type RenderedTurn = { questionBubble: string; choices: [RenderedChoice, RenderedChoice] };

const EMOJI_RE = /\p{Extended_Pictographic}|️/gu;

/** 자-종결이지만 명사인 흔한 유아 어휘 — 최종 토큰이 이거면 청유형이 아님. */
const NOUN_JA_BLOCKLIST = new Set([
  "사자", "의자", "피자", "모자", "감자", "과자", "숫자", "상자",
  "왕자", "여자", "남자", "부자", "문자", "국자", "탁자", "글자", "혼자",
  "그림자", "주전자", "액자",
]);

/** 이모지/장식 문장부호 제거 + 내부 공백 정리 — 두 normalize 함수 공용. */
function stripDecoration(raw: string): string {
  return String(raw ?? "")
    .replace(EMOJI_RE, "")
    .replace(/[!?.~…！？]+$/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** "-자" 종결 행동구로 정규화. "-기"→"-자". 정규화 불가(명사 단독 등) → null. */
export function normalizeVerbSlot(raw: string): string | null {
  const t = stripDecoration(raw);
  if (!t || t.length > 20) return null;
  let candidate: string | null = null;
  if (/자$/.test(t)) candidate = t;
  else if (/기$/.test(t)) candidate = t.slice(0, -1) + "자";
  if (!candidate) return null;
  // "가자"/명사 2자 전부 차단 — 안전 우선, 폴백이 대체
  if (candidate.length < 3) return null;
  const finalTok = candidate.split(/\s+/).pop() ?? "";
  if (NOUN_JA_BLOCKLIST.has(finalTok)) return null;
  return candidate;
}

/** 한글 종결 명사구(1-12자)로 정규화. 불가 → null. */
export function normalizeNounSlot(raw: string): string | null {
  const t = stripDecoration(raw);
  if (!t || t.length > 12) return null;
  const c = t.charCodeAt(t.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return null;
  return t;
}

const pick = <T,>(arr: T[], seed: number) => arr[((Math.trunc(seed) % arr.length) + arr.length) % arr.length];

/** Tier2 질문 골격 — role별 변형 2개(시드 로테이션). {A}/{B} = 슬롯. */
const TIER2_Q: Record<string, Array<(A: string, B: string) => string>> = {
  인사놀이: [() => "우리 여기서 뭘 하고 놀까?", () => "우리 지금 뭐부터 해 볼까?"],
  탐색: [(A, B) => `${josa(A, "이랑/랑")} ${B} 중에 뭐부터 볼까?`, (A, B) => `${A}부터 볼까, ${B}부터 볼까?`],
  전진: [() => "이제 어떻게 가 볼까?", () => "어느 쪽으로 가 볼까?"],
  절정축하: [() => "우리 어떻게 축하할까?", () => "신나는데 뭐부터 할까?"],
  여운: [() => "우리 어디서 조금 쉬어 갈까?", () => "쉬면서 뭘 할까?"],
  작별: [() => "헤어지기 전에 마지막으로 뭘 할까?", () => "마지막으로 우리 뭘 하고 헤어질까?"],
};
/** 탐색만 명사 슬롯(둘 다 카드에 그대로), 나머지 Tier2는 verb 슬롯. */
const NOUN_ROLES = new Set<TurnRole>(["탐색"]);

export function renderTier2Turn(
  role: TurnRole, q: number, seed: number,
  slots: { optionA: Tier2Slot; optionB: Tier2Slot },
): RenderedTurn | null {
  const skeletons = TIER2_Q[role];
  if (!skeletons) return null;
  const isNoun = NOUN_ROLES.has(role);
  const a = isNoun ? normalizeNounSlot(slots.optionA.text) : normalizeVerbSlot(slots.optionA.text);
  const b = isNoun ? normalizeNounSlot(slots.optionB.text) : normalizeVerbSlot(slots.optionB.text);
  if (!a || !b || a === b) return null;
  const firstA = [...(slots.optionA.emoji || "").trim()][0];
  const firstB = [...(slots.optionB.emoji || "").trim()][0];
  const emojiA = firstA || "✨";
  const emojiB = firstB || "🌟";
  const questionBubble = pick(skeletons, seed)(a, b);
  const mk = (text: string, emoji: string, suffix: "a" | "b"): RenderedChoice =>
    isNoun
      ? { display: `${emoji} ${text} 먼저 보자!`, value: `${text} 먼저 보기`, id: `t2.q${q}.${suffix}` }
      : { display: `${emoji} ${text}!`, value: text.replace(/자$/, "기"), id: `t2.q${q}.${suffix}` };
  return { questionBubble, choices: [mk(a, emojiA, "a"), mk(b, emojiB, "b")] };
}

/** Tier1 질문 골격 — 목표/조력자는 label 짝 질문, 위기는 crisisQuestion. */
const TIER1_Q: Record<string, Array<(A: string, B: string) => string>> = {
  목표선택: [(A, B) => `${josa(A, "이랑/랑")} ${B} 중에 뭐부터 해 볼까?`, (A, B) => `우리 오늘 ${A} 할까, ${B} 할까?`],
  조력자선택: [(A, B) => `${josa(A, "이랑/랑")} ${B} 중에 누구랑 같이 갈까?`, (A, B) => `${josa(A, "이랑/랑")} 갈까, ${josa(B, "이랑/랑")} 갈까?`],
};

export function renderTier1Turn(
  role: TurnRole, seed: number,
  input: { pair?: [AuthoredOption, AuthoredOption]; set?: ChallengeSetV2 },
): RenderedTurn {
  if ((role === "목표선택" || role === "조력자선택") && input.pair) {
    const [A, B] = input.pair;
    const questionBubble = pick(TIER1_Q[role], seed)(A.label, B.label);
    return {
      questionBubble,
      choices: [
        { display: A.display, value: A.value, id: A.id },
        { display: B.display, value: B.value, id: B.id },
      ],
    };
  }
  // 위기해결 · 유머위기해결
  const set = input.set!;
  return {
    questionBubble: set.crisisQuestion,
    choices: [
      { display: set.solutions[0].display, value: set.solutions[0].value, id: set.solutions[0].id },
      { display: set.solutions[1].display, value: set.solutions[1].value, id: set.solutions[1].id },
    ],
  };
}

/** Tier2 verb role별 폴백 문구 — export는 프론트 companionBranchFallback.test.ts drift 가드용(원문 동기 검증). */
export const VERB_FALLBACK: Record<string, [string, string]> = {
  인사놀이: ["신나게 둘러보자", "숨바꼭질하자"],
  전진: ["살금살금 가 보자", "폴짝폴짝 뛰어가자"],
  절정축하: ["신나게 춤추자", "만세 부르자"],
  여운: ["잠깐 앉아서 쉬자", "하늘을 올려다보자"],
  작별: ["또 만나자고 약속하자", "꼭 안아 주자"],
};

/** 슬롯 폴백(대본 소품·팔레트 기반) — LLM 슬롯 불량/부재 시에도 턴 렌더 항상 가능. */
export function fallbackSlotsFor(
  role: TurnRole, theme: string, seed: number, sceneProps: string[],
): { optionA: Tier2Slot; optionB: Tier2Slot } {
  const props = sceneProps.map((p) => normalizeNounSlot(p)).filter((p): p is string => Boolean(p));
  const bgs = paletteV2For(theme).backgrounds;
  const nounA = props[0] ?? pick(bgs, seed);
  let nounB = props[1] && props[1] !== nounA ? props[1] : pick(bgs, seed + 1);
  if (nounB === nounA) nounB = pick(bgs, seed + 2); // prop가 배경과 충돌해도 항상 서로 다른 두 슬롯
  if (NOUN_ROLES.has(role)) {
    return { optionA: { text: nounA, emoji: "👀" }, optionB: { text: nounB, emoji: "✨" } };
  }
  const [va, vb] = VERB_FALLBACK[role] ?? VERB_FALLBACK.전진;
  return { optionA: { text: va, emoji: "🌈" }, optionB: { text: vb, emoji: "⭐" } };
}

// ── [완전저작 spec 2026-07-07 §③] renderAuthoredTurn — 저작 팔레트 결정론 조립 ──
// 계약: spec §② 턴별 버블 소스 맵. 챗 턴의 모든 문장이 여기서 나온다 (LLM 0콜).

export type AuthoredTurnInput = {
  q: number; theme: string; seed: number;
  childName: string; heroName: string;
  state: { goalId?: string; lastChoice?: string; lastOptionId?: string };
};
export type AuthoredTurn = { say: string[]; questionBubble: string; choices: [RenderedChoice, RenderedChoice] };

/** 직전 선택의 저작 결과문 — optionId 조회 실패(레거시)면 -기→-니까 결정론 변환. */
function resultBubble(state: AuthoredTurnInput["state"]): string {
  if (state.lastOptionId) {
    const opt = optionById(state.lastOptionId) as { value: string; result?: string } | undefined;
    if (opt) return resultOf(opt);
  }
  const last = (state.lastChoice ?? "").trim();
  if (!last) return "우리의 모험이 두근두근 이어지고 있어!";
  const causal = kiToNikka(last) ?? `${last} 하니까`;
  return `우리가 ${causal}, 이야기가 한 걸음 나아갔어!`;
}

const toChoice = (o: AuthoredOption | AuthoredSolution | ExploreNoun): RenderedChoice =>
  ({ display: o.display, value: o.value, id: o.id });

export function renderAuthoredTurn(input: AuthoredTurnInput): AuthoredTurn {
  const { q, theme, seed, childName, heroName, state } = input;
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
  const say: string[] = [q === 1 ? greetingFor(theme, seed) : resultBubble(state)];
  let questionBubble = "";
  let pair: [RenderedChoice, RenderedChoice];

  const verbTurn = (kind: "play" | "advance" | "celebrate" | "rest", skeleton: (qA: string, qB: string) => string) => {
    const [A, B] = rotatedPairV2(poolFor(theme, kind), seed);
    questionBubble = skeleton(qFragOf(A), qFragOf(B));
    pair = [toChoice(A), toChoice(B)];
  };

  switch (q) {
    case 1:
      verbTurn("play", (a, b) => `{이름:호격}! 우리 여기서 신나게 놀자! ${a}, ${b}?`);
      break;
    case 2: {
      const { a, b } = explorePairFor(theme, seed);
      questionBubble = `어, 뭐지? ${josa(a.noun, "이네/네")}! ${b.noun}도 있어! 우리 어디로 먼저 뛰어갈까?`;
      pair = [toChoice(a), toChoice(b)];
      break;
    }
    case 3: {
      const [A, B] = goalPairForSeed(theme, seed);
      questionBubble = `{이름:호격}, 우리 ${qFragOf(A)}, ${qFragOf(B)}?`;
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 4: {
      const [A, B] = helperPairForSeed(theme, seed);
      questionBubble = `${qFragOf(A)}, ${qFragOf(B)}?`;
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 5:
    case 7: {
      const set = challengeSetV2For(theme, gi, q === 5 ? 0 : 1);
      say.push(transitionFor(theme, q === 5 ? "S3" : "S4"));
      const intro = crisisIntroFor(set);
      if (intro) say.push(intro);
      questionBubble = set.crisisQuestion;
      pair = [toChoice(set.solutions[0]), toChoice(set.solutions[1])];
      break;
    }
    case 6:
      verbTurn("advance", (a, b) => `자, 출발! ${a}, ${b}?`);
      break;
    case 8:
      say.push(climaxLineFor(theme, gi));
      verbTurn("celebrate", (a, b) => `우리가 해냈어! {이름} 너 덕분이야! 너무 행복해! ${a}, ${b}?`);
      break;
    case 9:
      say.push(transitionFor(theme, "S5"));
      verbTurn("rest", (a, b) => `휴우, 신나게 모험했더니 조금 졸려… ${a}, ${b}?`);
      break;
    default: { // Q10 작별
      say.push(farewellLineFor(theme, gi));
      questionBubble = "벌써 갈 시간이야? 너무 아쉽다! 헤어지기 전에 우리 뭘 할까?";
      const pool = poolFor(theme, "farewell");
      pair = [toChoice(pool[0]), toChoice(pool[1])];
    }
  }

  // {이름:호격}은 받침 판정이 필요해 치환 시점에 josa 적용 (토큰에 josa 선적용 금지).
  const sub = (s: string) =>
    s.replace(/\{이름:호격\}/g, josa(childName, "아/야"))
      .replace(/\{이름\}/g, childName)
      .replace(/\{주인공\}/g, heroName);
  return {
    say: say.map(sub),
    questionBubble: sub(questionBubble),
    choices: [
      { ...pair![0], display: sub(pair![0].display), value: sub(pair![0].value) },
      { ...pair![1], display: sub(pair![1].display), value: sub(pair![1].value) },
    ],
  };
}
