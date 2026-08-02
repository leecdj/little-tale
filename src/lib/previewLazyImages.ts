/**
 * previewLazyImages — 무료 미리보기 이미지의 **지연 생성** 순수 규칙.
 *
 * 계약(2026-08-02, 전환율 작전 P0):
 * - 보여주는 장수(FREE_PREVIEW_PAGES)는 불변 — 굽는 **시점**만 도달 기반으로 늦춘다.
 * - 진입 즉시 PREVIEW_EAGER_PAGES(2)장, 이후엔 "지금 보는 페이지 +1"까지.
 * - 유료는 이 규칙의 대상이 아니다(전량 생성 경로 그대로).
 *
 * 왜 순수 함수로 뽑았나: PreviewStory는 3천 줄 컴포넌트라 경계값(표지=0번, 무료 상한,
 * 선행 1장)을 컴포넌트 테스트로 지키기 비싸다. 규칙을 여기 고정하고 배선은 소스 가드로 잡는다.
 */
import { FREE_PREVIEW_PAGES, PREVIEW_EAGER_PAGES } from "./storyConstants.ts";

/** 페이지 최소 형태 — PreviewStory의 StoryPageRow와 구조적 호환. */
export interface LazyPageLike {
  number: number;
  imagePrompt?: string;
  imageUrl?: string;
}

/**
 * 지금 시점에 생성이 허용되는 무료 페이지 상한.
 * @param currentPage 페이저 인덱스(0 = 표지, N = 본문 N쪽)
 */
export function freeImagePageCap(currentPage: number): number {
  const reach = Number.isFinite(currentPage) ? Math.max(0, Math.floor(currentPage)) : 0;
  // 표지(0)에서도 eager 몫은 항상 허용 — 진입 직후 1·2쪽이 준비돼야 첫 넘김이 즉답한다.
  return Math.min(Math.max(reach + 1, PREVIEW_EAGER_PAGES), FREE_PREVIEW_PAGES);
}

/**
 * 무료 스코프로 타깃을 자른다 — pending/재시도 **재실행 경로**가 전체 페이지 배열을 넘겨도
 * 무료 모드에서는 유료 페이지(5~)로 402를 쏘지 않게 하는 안전벽.
 * (이 재실행은 원래 "결제 후 나머지 생성"용이라 유료에서는 전량이 맞다.)
 */
export function scopeTargetsForFree<T extends LazyPageLike>(pages: T[], hasPaid: boolean): T[] {
  if (hasPaid) return pages;
  return pages.filter((p) => p.number >= 1 && p.number <= FREE_PREVIEW_PAGES);
}

/**
 * 도달 기반으로 지금 새로 구워야 할 페이지들.
 * 이미 그려졌거나 prompt가 없는 페이지는 제외 — generateAllImages의 자체 필터와 동일 술어를
 * 미리 적용해, 빈 호출(스탯 오염·single-flight 점유)을 만들지 않는다.
 */
export function lazyFreeTargets<T extends LazyPageLike>(pages: T[], currentPage: number): T[] {
  const cap = freeImagePageCap(currentPage);
  return pages.filter(
    (p) => p.number >= 1 && p.number <= cap && !!p.imagePrompt && !p.imageUrl,
  );
}
