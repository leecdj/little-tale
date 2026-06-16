/**
 * 스토리 스튜디오 가이드 Q&A 질문 개수 (레벨별).
 * 완성 동화책 본문 페이지 수(STORYBOOK_PAGE_COUNT)와 별개.
 *
 * Phase 구간(supabase/functions/_shared/types.ts CHAT_PHASE_INFO_*):
 * - Sprout (10문항): A:1, B:1, C:2, D:3, E:2, F:1
 * - Strong (15문항): A:2, B:2, C:3, D:3, E:3, F:2
 */
export const SPROUT_QUESTION_COUNT = 10;
export const STRONG_QUESTION_COUNT = 15;

/** Backward-compat: 새 코드는 getQuestionCountForLevel(level) 사용 권장 */
export const GUIDED_STORY_QUESTION_COUNT = STRONG_QUESTION_COUNT;

export function getQuestionCountForLevel(level: 'sprout' | 'strong'): number {
  return level === 'sprout' ? SPROUT_QUESTION_COUNT : STRONG_QUESTION_COUNT;
}

/** 완성 동화책 본문 페이지 수(제품/Outline20 기준). 질문 개수와 혼동 금지 */
export const STORYBOOK_PAGE_COUNT = 20;

/**
 * 무료 질문 한도 — 이 수를 초과하면 결제 게이트(전환 후크)가 뜬다.
 * 미리보기는 한도 직전(FREE_QUESTION_LIMIT - 1)에 노출.
 * ⚠️ 반드시 두 레벨의 총 질문 수보다 작아야 함 (그래야 결제 유도가 성립 — 수익 누수 방지).
 */
export const FREE_QUESTION_LIMIT = 5;
export const PREVIEW_AFTER_QUESTION = FREE_QUESTION_LIMIT - 1; // Q4 경계에서 미리보기

// 개발 시 즉시 위반 검출 (Sprout/Strong 비대칭·수익누수 방지). STRONG > SPROUT이라 SPROUT만 검증.
if (FREE_QUESTION_LIMIT >= SPROUT_QUESTION_COUNT) {
  throw new Error(
    `FREE_QUESTION_LIMIT(${FREE_QUESTION_LIMIT})은 SPROUT_QUESTION_COUNT(${SPROUT_QUESTION_COUNT})보다 작아야 합니다.`,
  );
}
