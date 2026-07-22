import { STORYBOOK_PAGE_COUNT } from "./storyConstants.ts";

/** flip 인덱스 → 스토리 페이지 번호 (표지=0, 본문 1..N) */
export function flipIndexToStoryPage(
  flipIndex: number,
  totalFlipPages: number,
  spreadMode: boolean,
): number {
  if (flipIndex <= 0) return 0;
  if (flipIndex >= totalFlipPages - 1) return STORYBOOK_PAGE_COUNT;
  if (spreadMode) return flipIndex;
  return Math.ceil(flipIndex / 2);
}

/** 읽어주기 등 — 스토리 페이지 → flip 인덱스 */
export function storyPageToFlipIndex(storyPage: number, spreadMode: boolean): number {
  if (spreadMode) return storyPage;
  return storyPage * 2 - 1;
}

export function computeTotalFlipPages(storyPageCount: number, spreadMode: boolean): number {
  return spreadMode ? storyPageCount + 2 : storyPageCount * 2 + 2;
}

export function computeLastFreeFlipIndex(freePreviewPages: number, spreadMode: boolean): number {
  return spreadMode ? freePreviewPages : freePreviewPages * 2;
}

/**
 * '다음' 버튼을 눌렀을 때 결제 유도 모달을 열어야 하는가.
 *
 * 정책(2026-07-22 사용자 확정): 마지막 무료 페이지(lastFreeFlipPage)에서는 **넘겨서**
 * 다음 페이지 = 캐릭터 CTA 게이트 페이지("남은 여정…끝까지 읽어주기")를 보여준다.
 * 이미 그 CTA 페이지(lastFreeFlipPage 초과)에 도달해 더 넘기려 할 때만 모달을 연다.
 * (과거엔 마지막 무료 페이지에서 바로 모달을 열어 CTA 페이지를 건너뛰었다.)
 *
 * ⚠️ actualFlipPage는 반드시 react-pageflip 엔진의 getCurrentPageIndex() 실측값을 넘긴다 —
 * 낙관적으로 갱신되는 currentPage(미러)는 연타·왕복 시 실제와 어긋나(desync) 게이트가
 * 엉뚱한 페이지에서 발화하던 버그의 원인이었다.
 */
export function shouldOpenPaywallOnNext(
  actualFlipPage: number,
  lastFreeFlipPage: number,
  hasPaidDigital: boolean,
): boolean {
  if (hasPaidDigital) return false;
  return actualFlipPage > lastFreeFlipPage;
}
