/**
 * 스토리 스튜디오 가이드 Q&A 질문 개수.
 * 완성 동화책 본문 페이지 수(STORYBOOK_PAGE_COUNT)와 별개 — API/Edge의 DEFAULT_GUIDED_QUESTION_COUNT와 동일 값 유지.
 *
 * Phase 구간(`supabase/functions/_shared/types.ts` CHAT_PHASE_INFO + getChatPhase):
 * A Q1–2, B Q3–4, C Q5–7, D Q8–10, E Q11–13, F Q14–15
 */
export const GUIDED_STORY_QUESTION_COUNT = 15;

/** 완성 동화책 본문 페이지 수(제품/Outline20 기준). 질문 개수와 혼동 금지 */
export const STORYBOOK_PAGE_COUNT = 20;
