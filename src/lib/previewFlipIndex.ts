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
