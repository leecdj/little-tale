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
 * ⚠️ Model C(Phase 3A~): 질문은 전부 무료 — 이 상수는 **질문 결제게이트로 미사용**.
 *    결제는 PreviewStory(미리보기 후)에서. 아래 PREVIEW_AFTER_QUESTION(Q4 티저)만 유효.
 *    (구 의미: 무료 질문 한도. 호환 위해 상수/가드는 보존.)
 */
export const FREE_QUESTION_LIMIT = 5;
export const PREVIEW_AFTER_QUESTION = FREE_QUESTION_LIMIT - 1; // Q4 경계에서 채팅 내 미리보기 티저

/**
 * Model C: 무료로 일러스트를 노출하는 본문 페이지 수 (표지 = 1페이지 이미지 겸용).
 * 이 수만큼 PreviewStory에서 즉시 생성, 나머지는 결제 후 생성.
 * 비용: 무료 N장 ≈ $0.025~0.05 × N / 유저 (전환 투자).
 */
export const FREE_PREVIEW_PAGES = 4;

/**
 * v2 게이트: 실물책(BookShop)·굿즈(GoodsShop) 노출 여부.
 * MVP = 디지털 only (절대룰 #1) → false. 진입점(굿즈/주문 CTA)과 라우트가 이 플래그로 조건부 렌더.
 * v2 오픈 시 true 하나로 전부 복구 (페이지·라우트는 삭제 안 함, 숨김만).
 */
export const ENABLE_PHYSICAL_GOODS = false;

// 개발 시 즉시 위반 검출 (Sprout/Strong 비대칭·수익누수 방지). STRONG > SPROUT이라 SPROUT만 검증.
if (FREE_QUESTION_LIMIT >= SPROUT_QUESTION_COUNT) {
  throw new Error(
    `FREE_QUESTION_LIMIT(${FREE_QUESTION_LIMIT})은 SPROUT_QUESTION_COUNT(${SPROUT_QUESTION_COUNT})보다 작아야 합니다.`,
  );
}
