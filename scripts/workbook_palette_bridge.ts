/**
 * workbook_palette_bridge.ts — 워크북 도구가 쓰는 팔레트/렌더러 재수출.
 * 목적: 스크립트가 `_shared` 내부 경로를 여기저기 박지 않게 한 곳으로 모은다
 *      (팔레트 파일이 옮겨져도 고칠 곳이 여기 하나).
 */
export {
  BUBBLE_SPLIT,
  PALETTES_V2,
  paletteV2For,
  episodeFor,
  poolFor,
  rotatedPairV2,
  goalPairForSeed,
  helperPairForSeed,
  epGoalIdx,
  epHelperIdx,
  solutionsForHelper,
  optionById,
  challengeSetV2For,
  crisisIntroFor,
  transitionFor,
  inviteFor,
  explorePairFor,
  greetingFor,
  farewellSignalFor,
  goalIndexFromId,
  resultOf,
} from "../supabase/functions/_shared/prompts/companionPalette.ts";

export { renderAuthoredTurn, subNameTokens, framesRestQuestion } from "../supabase/functions/_shared/prompts/companionTemplates.ts";

import { framesRestQuestion } from "../supabase/functions/_shared/prompts/companionTemplates.ts";

/** Q9 폴백 질문(restLead + restTail 조립) — 워크북에서는 읽기전용으로 노출. */
export function framesRestQuestionRef(theme: string): { text: string } {
  return { text: framesRestQuestion(theme) };
}
