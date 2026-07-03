/**
 * previewAsync.ts — 미리보기 async 2+18 split 순수 헬퍼 + 기능 flag.
 *
 * 흐름(spec 2026-07-03-preview-async-2page-flow):
 *   제목 선택 → PreviewStory에서 첫 N장(무료 미리보기) 포그라운드 생성 → 나머지 텍스트 백그라운드 생성
 *   → 결제 시 텍스트 즉시 해제 + 이미지 생성.
 *
 * ⚠️ flag(VITE_PREVIEW_ASYNC_FLOW)가 생성위치·트리거·pageRange·텍스트잠금 전부를 감싼다.
 *    OFF=현 플로우(StoryStudio가 20장 일괄 생성 후 navigate)로 복귀. spec §7.
 */

export interface PageRange {
  start: number;
  end: number;
}

/** 기능 flag. env VITE_PREVIEW_ASYNC_FLOW='on'에서만 새 플로우. 미설정/기타=OFF(현 플로우). */
export function isPreviewAsyncFlowEnabled(): boolean {
  // node --test 등 Vite 밖 환경에선 import.meta.env가 없다 → 안전하게 false.
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return env?.VITE_PREVIEW_ASYNC_FLOW === "on";
}

/** 포그라운드(무료 미리보기) 범위 = 1..freePreviewPages. */
export function foregroundRange(freePreviewPages: number): PageRange {
  return { start: 1, end: freePreviewPages };
}

/** 백그라운드(결제 후 공개) 범위 = (freePreviewPages+1)..total. */
export function backgroundRange(freePreviewPages: number, total: number): PageRange {
  return { start: freePreviewPages + 1, end: total };
}

/** 텍스트 잠금 여부: 무료 미리보기 범위 밖 페이지는 결제 전까지 잠금. */
export function isTextLocked(pageNumber: number, freePreviewPages: number, hasPaid: boolean): boolean {
  return pageNumber > freePreviewPages && !hasPaid;
}

/** 프론트 페이지 행({number, content})을 edge fn의 priorPages({pageNumber, storyText})로 변환. */
export function toPriorPages(
  pages: Array<{ number: number; content: string }>,
): Array<{ pageNumber: number; storyText: string }> {
  return (pages ?? []).map((p) => ({ pageNumber: p.number, storyText: p.content }));
}
