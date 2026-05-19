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
