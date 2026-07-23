/**
 * [게임화 · 성장 책] StoryBook 표지 래스터 아트 해석.
 * 완성 조각 수(completed 0~4) → /assets/covers/book-cover-{n}.webp (플랫 파스텔 그림책, 6테마 공통).
 * 조각을 모을수록 표지 풍경이 자란다(빈 첫 페이지 → 해 → 언덕·길 → 나무 → 꽃·무지개).
 * completed 0(빈 표지)은 그림 없음(null) → StoryBook이 종이색 패널만 렌더.
 * 이미지 로드 실패 시 StoryBook이 SVG CoverScene 폴백으로 그린다(choiceCardArt와 같은 안 깨짐 원칙).
 * 카드 크롬처럼, 하드커버 책 틀은 이미지에 굽지 않고 StoryBook이 CSS로 렌더.
 */
/** 표지 자산 최대 번호 = TOTAL_FRAGMENTS(5) − 1. 대화 구간 조각은 최대 4까지 차고(5번째=Q10 피날레),
 *  표지 그림도 book-cover-1..4 4장이다. storyFragments에서 import하지 않고 지역 상수로 둔다
 *  (순수·의존 없는 룩업 → node --test에서 @/ 별칭 없이 단독 실행 가능). */
const MAX_COVER = 4;

/** completed(0~5) → 표지 이미지 경로. 0이면 null(빈 표지). 5는 4로 클램프(대화 구간은 최대 4). */
export function bookCoverSrc(completed: number): string | null {
  if (completed < 1) return null;
  const n = Math.min(MAX_COVER, Math.max(1, Math.trunc(completed)));
  return `/assets/covers/book-cover-${n}.webp`;
}
