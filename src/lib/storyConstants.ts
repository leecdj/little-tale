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
export const STORYBOOK_PAGE_COUNT = 10;

/**
 * 본문 뒤에 붙는 부록 장수. 슬롯 = 듣고 찾기 · 뜻 알기 · 글자 쌓기 · 질문하기.
 * 5 → 4 (2026-08-06) — "낱말 쓰기"를 뺐다(편집장 결정). 장의 정체는 `appendixJourney.ts`가 진실이고
 * 이 값은 그 배열의 길이와 같아야 한다(`appendixJourney.test.ts`가 잡는다).
 * ⚠️ 이 값을 STORYBOOK_PAGE_COUNT에 더하지 말 것 — 저건 **본문·삽화·결제 카피**의 수다.
 *    삽화 진행바 분모가 여기 오염되면 진행률이 영영 안 찬다(부록 스펙 S7 · F8).
 */
export const APPENDIX_PAGE_COUNT = 4;

/**
 * **속마음 질문이 설 때 앞에 남는 낱말놀이 장수**(스펙 §12 — 뒤 4장 = 낱말놀이 2 + 속마음 질문 2).
 *
 * 🔴 **셋이 같은 숫자를 말해야 한다**: 리프 조립·진행 바 칸(`PreviewStory`의 `appendixSlotCount`) ·
 *    소비자 문구(`backMatterCopy`의 `backMatterCounts`) · 랜딩 시연(`AppendixDemo`의 앞 비트 수).
 *    §11(뒤 4장 전부 토론)은 이 값이 0이라 셋이 저절로 맞았는데, §12로 되돌리며 셋이 각자
 *    `2`를 박게 됐다 — 한 곳만 고치면 스트립 칸과 실제 쪽이 어긋나 아이가 누른 칸이 아닌
 *    데로 간다(그 결함의 모양은 `pageStrip.ts`의 `talk` 칸 주석에 적혀 있다). 그래서 상수 하나로 묶는다.
 * ⚠️ 이 값과 `TALK_SLOTS`의 **합이 `APPENDIX_PAGE_COUNT`**다 — 합이 깨지면 플립 인덱스가
 *    밀려 책 전체가 어긋난다. 아래 자기 정합성 가드가 로드 시점에 잡는다.
 */
export const WORDPLAY_SLOTS_WITH_TALK = 2;

/** 속마음 질문 장수 — **파생값이다**(숫자를 따로 박지 않는다). 합 = `APPENDIX_PAGE_COUNT`. */
export const TALK_SLOTS = APPENDIX_PAGE_COUNT - WORDPLAY_SLOTS_WITH_TALK;

/** 플립북 리프 계산 전용 총 페이지 수. 읽기 위치·페이지 매핑만 이걸 쓴다. */
export const TOTAL_BOOK_PAGES = STORYBOOK_PAGE_COUNT + APPENDIX_PAGE_COUNT;

/**
 * ⚠️ Model C(Phase 3A~): 질문은 전부 무료 — 이 상수는 **질문 결제게이트로 미사용**.
 *    결제는 PreviewStory(미리보기 후)에서.
 *    (구 의미: 무료 질문 한도. 호환 위해 상수/가드는 보존.)
 *
 * 🔴 **은퇴 상수. 새로 읽지 말 것** (2026-08-31, Q3 챗 페이월 Fix round 3).
 *    소비부가 0곳이다 — 아래 자기 정합성 가드만 이 값을 본다. 마지막 소비처였던
 *    `StoryStudio.tsx`의 `const freeQuestionLimit = …`는 대입만 하고 읽지 않았고,
 *    그래서 지웠다(그 자리 주석에 경위).
 *
 *    ⚠️ **무료 구간의 진실은 이제 여기가 아니다.** Q3 챗 페이월이 켜지면 경계는
 *    `supabase/functions/_shared/chatPaywallGate.ts`의 `CHAT_PAYWALL_FIRST_PAID_Q`
 *    (첫 **유료** 질문) 하나다 — 서버가 대본을 쥐고 있어 그쪽만이 집행력을 갖는다.
 *    🔴 **둘은 이제 숫자까지 같다(둘 다 5) — 그런데 여전히 다른 것이다**(2026-10-06 ADR-0063
 *    으로 경계가 4→5). 이쪽은 「무료 질문 **한도**」(은퇴, 소비부 0)이고 저쪽은 「첫 **유료**
 *    질문 **번호**」다. 지금 무료는 **네 문항**이고 다섯째가 유료다 — 즉 이 5를 한도로 읽으면
 *    한 문항을 더 준 것으로 오해한다. 숫자가 겹쳐 **헷갈릴 여지가 커졌으니** 더 조심할 것.
 *    지우지 않은 이유는 딱 하나 —
 *    가드가 sprout 문항 수와의 관계를 여전히 못박고 있어 삭제가 곧 그 가드의 삭제라서다.
 */
export const FREE_QUESTION_LIMIT = 5;

/**
 * [ADR-0045] 주인공 리빌을 **시도하는 첫 자리** — Q1에 답한 직후.
 *
 * 초상은 챗에 들어오는 즉시 백그라운드로 굽는다(`StoryStudio` 진입 effect). Q1을 읽고 답하는
 * 시간이 그 생성을 흡수하면 여기서 곧장 열린다 — 아이가 기다리는 화면을 한 번도 안 본다.
 */
export const CHARACTER_REVEAL_AFTER_QUESTION = 1;

/**
 * [ADR-0045] 리빌 **마감 자리** — Q2에 답한 직후에는 준비 여부와 무관하게 편지를 띄운다.
 *
 * 초상이 아직이면 편지가 '그리는 중' 빛으로 기다린다(결정 3-A). 마감을 두는 이유는 리빌이
 * "언제 올지 모르는 것"이 되지 않게 하기 위함이다 — 준비되는 첫 턴에 띄우면 Q5 게임 제안
 * (ADR-0042)과 자리 다툼이 생긴다.
 *
 * ⚠️ 이 값을 올리면 `gameSlots.isSlotAllowedAt`의 금지 구간도 함께 넓어진다 — 리빌이 쓰는
 *    턴에 게임이 겹치면 한 턴에 두 사건이 된다.
 */
export const CHARACTER_REVEAL_DEADLINE_QUESTION = 2;

/**
 * [ADR-0045 · 편집장 결정 2026-09-04] **표지로 쓰는 본문 쪽 번호.**
 *
 * 1 → 3. 1쪽은 «주인공이 놀고 있다»(도입)이고 3쪽은 «곤경이 드러난 자리»다 — 주인공과
 * 도움받는 인물이 처음 한 화면에 서고, 표지가 이야기를 묻는 얼굴이 된다(곤경 표지 ADR-0033).
 *
 * 🔴 **`FREE_PREVIEW_PAGES` 이하여야 한다.** 무료 구간 밖의 쪽을 가리키면 결제 전 유저의
 *    표지가 **영영 글자 표지로 남는다**(그 쪽 삽화가 안 구워진다). 아래 가드가 그걸 잡는다.
 * ⚠️ 샘플북(`src/lib/sampleBooks.ts`)도 이 수를 따른다 — 생성기가 같은 상수를 읽는다.
 */
export const COVER_SOURCE_PAGE = 3;

/**
 * Model C: 무료로 일러스트를 노출하는 본문 페이지 수 (표지 = 이 구간 안의 한 쪽).
 * 이 수만큼 PreviewStory에서 즉시 생성, 나머지는 결제 후 생성.
 * 비용: 무료 N장 ≈ $0.025~0.05 × N / 유저 (전환 투자).
 */
export const FREE_PREVIEW_PAGES = 3;  // 5 → **3** (2026-10-09 편집장 «5장은 이야기 절반을 준다 — 표지+3장 보고 4쪽에서 잠금», 무료 원가 ~350→~250원) · 4 → 3 (2026-08-04) → **5** (2026-10-09 편집장 «부모 1분 모드(A)는 그림 5장 무료 뒤 잠금» — 챗 결제벽(B) 사용자는 미결제로 책 화면에 못 오므로 A에만 닿는다). ⚠️ 서버(paymentGate)를 먼저 배포.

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

/* 🔴 자기 정합성 가드 — 뒤장 두 몫의 합이 총 장수가 아니면 플립 인덱스가 밀린다(§12). */
if (WORDPLAY_SLOTS_WITH_TALK < 1 || TALK_SLOTS < 1) {
  throw new Error(
    `뒤장 구성이 깨졌다 — 낱말놀이 ${WORDPLAY_SLOTS_WITH_TALK}장 + 속마음 질문 ${TALK_SLOTS}장 (합은 APPENDIX_PAGE_COUNT=${APPENDIX_PAGE_COUNT}, 둘 다 1장 이상이어야 한다)`,
  );
}

/* 🔴 자기 정합성 가드 — 표지 쪽이 무료 구간 밖이면 무료 유저는 표지를 영영 못 본다. */
if (COVER_SOURCE_PAGE < 1 || COVER_SOURCE_PAGE > FREE_PREVIEW_PAGES) {
  throw new Error(
    `COVER_SOURCE_PAGE(${COVER_SOURCE_PAGE})는 1..FREE_PREVIEW_PAGES(${FREE_PREVIEW_PAGES}) 안이어야 한다 — 벗어나면 결제 전 표지가 글자 표지로 굳는다`,
  );
}
