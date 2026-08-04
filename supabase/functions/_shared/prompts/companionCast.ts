/**
 * companionCast.ts — 조연(helper/helpee) 정체 파생 **단일 소스**.
 *
 * 왜 분리했나: 같은 값을 두 곳이 필요로 한다.
 *   ① `companionBook.ts` — factPack.keyCharacters (책 저작용, 전체 Q&A 후)
 *   ② `story-questions/index.ts` — 프론트 초상 **선생성**용 응답 필드 (채팅 중)
 * 두 곳이 각자 계산하면 값이 갈릴 수 있고, 갈리면 **미리 그려둔 조연 초상이
 * 실제 책의 조연과 달라진다**(캐릭터 일관성 = 절대룰 #8). 그래서 파생을 한 곳에 두고
 * 양쪽이 이 함수만 부른다 — 일치를 규약이 아니라 구조로 보장한다.
 *
 * 설계: `docs/superpowers/specs/2026-07-20-preview-latency-design.md` §4-A
 *
 * ⚠️ 순수 함수 — 같은 입력이면 항상 같은 출력(팔레트 결정론). LLM 0콜.
 */

import {
  paletteV2For, goalPairForSeed, helperPairForSeed, epGoalIdx, optionById,
  type AuthoredOption,
} from "./companionPalette.ts";
import { subNameTokens } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";

/** factPack.keyCharacters의 helper/helpee 엔트리와 **같은 모양**. */
export type CastMember = {
  name: string;
  role: "helper" | "helpee";
  trait: string;
  humanForm?: string;
  traitByWorld?: Record<string, string>;
};

export interface CompanionCast {
  helper?: CastMember;
  /** 캐릭터형 goal에만 존재(사물 goal은 없음). */
  helpee?: CastMember;
}

/**
 * (theme, 답변, 시드, 주인공이름) → 조연 정체.
 * 시드 산출 규칙은 companionBook과 동일해야 한다 — 1차 = Q1 역파생 background 인덱스
 * (대화가 진실), 2차 = 클라이언트 시드.
 */
export function deriveCompanionCast(
  theme: string,
  allAnswers: QaPair[],
  variationSeed: number,
  heroName?: string,
): CompanionCast {
  const t = theme || "adventure";
  const hero = (heroName ?? "").trim() || "우리 친구";
  const state = deriveGameStateV2(allAnswers, t, variationSeed);
  const palette = paletteV2For(t);

  const bgIdx = palette.backgrounds.indexOf(state.background);
  const seed = bgIdx >= 0 ? bgIdx : ((Math.trunc(variationSeed) % 4) + 4) % 4;
  const bi = epGoalIdx(t, seed, state.goalId);

  const goalOpt: AuthoredOption =
    (state.goalId ? (optionById(state.goalId) as AuthoredOption | undefined) : undefined) ??
    goalPairForSeed(t, seed)[bi];
  const helperOpt: AuthoredOption =
    (state.helperId ? (optionById(state.helperId) as AuthoredOption | undefined) : undefined) ??
    helperPairForSeed(t, seed)[0];

  const sub = (s: string) => subNameTokens(s, hero, hero);
  const helperLabel = state.helper ?? helperOpt.label;

  return {
    helper: {
      name: helperLabel,
      role: "helper",
      // [미술 지시 2026-08-04] 초상은 **외형**을 봐야 한다 — value는 챗 카드 문장이라
      //   나이·체구·복장이 없어 모델이 지어낸다("엄마가 공주로"). art가 있으면 그걸 쓴다.
      trait: sub(helperOpt.art ?? helperOpt.value),
      ...(helperOpt.humanForm ? { humanForm: helperOpt.humanForm } : {}),
    },
    ...(goalOpt.helpee
      ? {
          helpee: {
            name: goalOpt.helpee.name,
            role: "helpee" as const,
            trait: sub(goalOpt.helpee.trait),
            ...(goalOpt.helpee.traitByWorld ? { traitByWorld: goalOpt.helpee.traitByWorld } : {}),
          },
        }
      : {}),
  };
}
