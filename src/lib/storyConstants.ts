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

/** 완성 동화책 본문 페이지 수. 질문 개수와 혼동 금지.
 *  20 → 15 (2026-08-04) — 20장은 배경이 반복돼 그림이 비슷해졌고, 챗에서 얻은 뼈대로는
 *  분량이 늘수록 내용이 옅어졌다. 48경로 산문을 15장 규격으로 전량 재저작한 뒤 바꾼다. */
export const STORYBOOK_PAGE_COUNT = 15;

/**
 * 본문 뒤에 붙는 부록 장수. 슬롯 = 듣고 찾기 · 뜻 알기 · 글자 쌓기 · 질문하기.
 * 5 → 4 (2026-08-06) — "낱말 쓰기"를 뺐다(편집장 결정). 장의 정체는 `appendixJourney.ts`가 진실이고
 * 이 값은 그 배열의 길이와 같아야 한다(`appendixJourney.test.ts`가 잡는다).
 * ⚠️ 이 값을 STORYBOOK_PAGE_COUNT에 더하지 말 것 — 저건 **본문·삽화·결제 카피**의 수다.
 *    삽화 진행바 분모가 여기 오염되면 진행률이 영영 안 찬다(부록 스펙 S7 · F8).
 */
export const APPENDIX_PAGE_COUNT = 4;

/** 플립북 리프 계산 전용 총 페이지 수. 읽기 위치·페이지 매핑만 이걸 쓴다. */
export const TOTAL_BOOK_PAGES = STORYBOOK_PAGE_COUNT + APPENDIX_PAGE_COUNT;

/**
 * ⚠️ Model C(Phase 3A~): 질문은 전부 무료 — 이 상수는 **질문 결제게이트로 미사용**.
 *    결제는 PreviewStory(미리보기 후)에서. 아래 PREVIEW_* 두 경계만 유효.
 *    (구 의미: 무료 질문 한도. 호환 위해 상수/가드는 보존.)
 */
export const FREE_QUESTION_LIMIT = 5;

/**
 * 티저 **내용/프리페치 경계**: Q3에 답한 직후(=Q4 요청 시점) Q1~Q3 답변으로 생성을 착수한다.
 * 티저 내용은 항상 앞 3개 답변(`previewSampleKey`)이므로 이보다 이른 착수는 불가능하다.
 */
export const PREVIEW_AFTER_QUESTION = FREE_QUESTION_LIMIT - 1;

/**
 * 티저 **오퍼 표시 경계**: Q4에 답한 직후(=Q5 요청 시점) 오퍼 카드를 띄우고 Q5를 보류한다.
 * 프리페치(위)와 한 턴 벌린 이유 — 아이가 Q4를 읽고 답하는 시간이 생성(~18-23초)을 흡수해
 * 오퍼 탭 시 즉시 공개된다. 같은 턴에 띄우면 흡수 시간이 "카드 읽는 몇 초"뿐이라 진행바를 그대로 본다.
 * (설계: docs/superpowers/specs/2026-07-22-preview-teaser-timing-and-scenespec-design.md §1)
 * ⚠️ 이 턴(Q4에 답한 직후)은 `gameSlots.isSlotAllowedAt`가 게임 금지 구간으로 보호한다.
 */
export const PREVIEW_OFFER_AFTER_QUESTION = PREVIEW_AFTER_QUESTION + 1;

/**
 * Model C: 무료로 일러스트를 노출하는 본문 페이지 수 (표지 = 1페이지 이미지 겸용).
 * 이 수만큼 PreviewStory에서 즉시 생성, 나머지는 결제 후 생성.
 * 비용: 무료 N장 ≈ $0.025~0.05 × N / 유저 (전환 투자).
 */
export const FREE_PREVIEW_PAGES = 3;  // 4 → 3 (2026-08-04, 15장 전환과 한 묶음)

/**
 * [lazy 2026-08-02] 미리보기 진입 즉시 굽는 무료 페이지 수. 나머지 무료 페이지(3·4)는
 * **독자가 그 근처 페이지에 도달할 때** 굽는다(도달 페이지 +1 선행 프리페치).
 *
 * 왜: 무료 4장을 전부 선생성하면 표지·1쪽에서 이탈한 사람 몫의 3·4쪽(≈102원)이 전액
 * 낭비다. 끝까지 넘기는 사람은 페이지를 읽는 동안 다음 장이 준비되므로 보는 경험은 같다
 * (미완성 페이지의 점진 로딩 UI는 원래 있던 경로다). 보여주는 장수(FREE_PREVIEW_PAGES)는
 * 바뀌지 않는다 — 굽는 **시점**만 늦춘다.
 */
export const PREVIEW_EAGER_PAGES = 2;

/**
 * 조연 초상 **선생성**을 착수하는 질문 번호.
 * 미리보기에서 조연 등장 페이지는 조연 초상을 기다리므로 이미지 생성이 2번 직렬이 된다(~36초).
 * 채팅 중 미리 그려두면 미리보기 진입 시 이미 준비돼 전부 동시 출발한다.
 *
 * 왜 하필 8인가 — 리드타임 vs 비용의 절충:
 *   더 이르면(조력자 확정 Q4) 리드타임은 길지만 **중도 이탈자 몫까지** 초상을 생성한다.
 *   Q8(절정)까지 온 사용자는 대부분 완주하므로 낭비가 적고, 남은 2문항이면 ~18초 생성에 충분하다.
 * 설계: `docs/superpowers/specs/2026-07-20-preview-latency-design.md` §4-A
 */
export const PORTRAIT_PREFETCH_AFTER_QUESTION = 8;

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
