/**
 * companionTemplates.ts — 질문-선택지 페어 템플릿 렌더러 (문법은 코드가, 슬롯만 LLM).
 * spec 2026-07-06 § ③. 질문 골격은 variationSeed 로테이션 변형 2개씩.
 */
import { josa } from "../koreanJosa.ts";
import type { TurnRole } from "./companionBeats.ts";
import type { AuthoredOption, ChallengeSetV2 } from "./companionPalette.ts";
import { paletteV2For } from "./companionPalette.ts";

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
