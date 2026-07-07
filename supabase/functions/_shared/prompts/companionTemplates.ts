/**
 * companionTemplates.ts — 저작 턴 렌더러 (모든 문장 = 사전 저작물의 결정론 조립).
 * spec 2026-07-06 § ③ → [완전저작 spec 2026-07-07 §③] LLM 슬롯·Tier 렌더러 소멸, renderAuthoredTurn이 대체.
 */
import { josa, kiToNikka } from "../koreanJosa.ts";
import type { AuthoredOption, AuthoredSolution, ExploreNoun } from "./companionPalette.ts";
import {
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
  goalIntroBubble,
  helperIntroBubble,
  inviteFor,
  farewellSignalFor,
} from "./companionPalette.ts";

export type RenderedChoice = { display: string; value: string; id: string };

/** [잔존] 프론트 companionBranchFallback의 최후 안전망 문구 — export는 drift 가드 테스트용(원문 동기 검증). */
export const VERB_FALLBACK: Record<string, [string, string]> = {
  인사놀이: ["신나게 둘러보자", "숨바꼭질하자"],
  전진: ["살금살금 가 보자", "폴짝폴짝 뛰어가자"],
  절정축하: ["신나게 춤추자", "만세 부르자"],
  여운: ["잠깐 앉아서 쉬자", "하늘을 올려다보자"],
  작별: ["또 만나자고 약속하자", "꼭 안아 주자"],
};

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
    case 1: {
      // [안1 — 초대] 인사 → 초대 버블 → 짧은 출발 질문(경량 — 카드가 답을 담당). 레지스터 단어는 테마 저작.
      const inv = inviteFor(theme);
      say.push(inv.bubble);
      const [A, B] = rotatedPairV2(poolFor(theme, "play"), seed);
      questionBubble = inv.question;
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 2: {
      const { a, b } = explorePairFor(theme, seed);
      questionBubble = `어, 뭐지? ${josa(a.noun, "이네/네")}! ${b.noun}도 있어! 우리 어디로 먼저 뛰어갈까?`;
      pair = [toChoice(a), toChoice(b)];
      break;
    }
    case 3: {
      say.push(goalIntroBubble(theme, seed)); // [브릿지] 질문 대상 선등장
      const [A, B] = goalPairForSeed(theme, seed);
      questionBubble = `{이름:호격}, 우리 ${qFragOf(A)}, ${qFragOf(B)}?`;
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 4: {
      say.push(helperIntroBubble(theme, seed)); // [브릿지] 질문 대상 선등장
      const [A, B] = helperPairForSeed(theme, seed);
      questionBubble = `누구랑 같이 갈까? ${qFragOf(A)}, ${qFragOf(B)}?`;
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
      verbTurn("celebrate", (a, b) => `우리가 해냈어! {이름} 너 덕분이야! 이 기쁜 마음, 어떻게 하지? ${a}, ${b}?`);
      break;
    case 9:
      say.push(transitionFor(theme, "S5"));
      verbTurn("rest", (a, b) => `휴우, 신나게 모험했더니 조금 졸려… ${a}, ${b}?`);
      break;
    default: { // Q10 작별 — [D8] 작별 신호(세계의 저녁) → 되짚기·고마움 → 질문
      say.push(farewellSignalFor(theme));
      say.push(farewellLineFor(theme, gi));
      questionBubble = "벌써 갈 시간이라니, 너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?";
      const pool = poolFor(theme, "farewell");
      pair = [toChoice(pool[0]), toChoice(pool[1])];
    }
  }

  // {이름:호격}·{주인공:이야}는 받침 판정이 필요해 치환 시점에 josa 적용 (토큰에 josa 선적용 금지).
  const sub = (s: string) =>
    s.replace(/\{이름:호격\}/g, josa(childName, "아/야"))
      .replace(/\{주인공:이야\}/g, josa(heroName, "이야/야"))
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
