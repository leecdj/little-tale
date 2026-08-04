/**
 * 읽기 위치 바의 순수 계산 계층.
 *
 * 슬롯 모델 — 표지(0) · 본문(1..N) · 부록(N+1..N+A)이 각각 같은 폭의 슬롯 하나를 갖는다.
 * 부록이 있으면 본문과 부록 사이에 `APPENDIX_GAP_RATIO`만큼 간극을 넣어 "떨어져 붙어 있다"를
 * 시각으로 만든다(부록 스펙 §8.4).
 *
 * ⚠️ 여기 나오는 페이지 번호는 **스토리 페이지**다 — flip 인덱스가 아니다.
 *    데스크탑은 본문 1페이지 = 2리프이므로 변환은 `previewFlipIndex.ts`가 한다.
 *
 * ⚠️ 본문 페이지 수는 **인자**다. 상수를 읽지 않는다 — 본문이 20장이든 15장이든
 *    같은 식이 성립해야 한다(부록 스펙 S11 "부록 코드에 본문 페이지 수 하드코딩 0건").
 */

/** 본문과 부록 사이 시각적 간극 — 바 전체 폭 대비 비율. */
export const APPENDIX_GAP_RATIO = 0.04;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 한 페이지가 바에서 차지하는 폭(0~1). 표지도 한 슬롯을 갖는다. */
export function barSlotWidth(storyPageCount: number, appendixCount: number): number {
  const slots = 1 + storyPageCount + appendixCount;
  const gap = appendixCount > 0 ? APPENDIX_GAP_RATIO : 0;
  return (1 - gap) / slots;
}

/** 스토리 페이지 → 바 위치(%). 슬롯의 **중심**을 반환한다. */
export function pageToBarPercent(page: number, storyPageCount: number, appendixCount: number): number {
  const w = barSlotWidth(storyPageCount, appendixCount);
  const gap = appendixCount > 0 && page > storyPageCount ? APPENDIX_GAP_RATIO : 0;
  return ((page + 0.5) * w + gap) * 100;
}

/** 바 위치(%) → 스토리 페이지. `pageToBarPercent`의 역함수(왕복 보존). */
export function barPercentToPage(percent: number, storyPageCount: number, appendixCount: number): number {
  const w = barSlotWidth(storyPageCount, appendixCount);
  const x = clamp(percent / 100, 0, 1);
  const storyEnd = (1 + storyPageCount) * w;
  if (appendixCount > 0 && x >= storyEnd + APPENDIX_GAP_RATIO / 2) {
    const page = Math.floor((x - APPENDIX_GAP_RATIO) / w);
    return clamp(page, storyPageCount + 1, storyPageCount + appendixCount);
  }
  return clamp(Math.floor(x / w), 0, storyPageCount);
}

/** 부록 구간이 시작되는 위치(%). 부록이 없으면 null. */
export function appendixStartPercent(storyPageCount: number, appendixCount: number): number | null {
  if (appendixCount <= 0) return null;
  const w = barSlotWidth(storyPageCount, appendixCount);
  return ((1 + storyPageCount) * w + APPENDIX_GAP_RATIO) * 100;
}

/**
 * 잠금 구간이 시작되는 위치(%). 결제자는 null(잠긴 구간 없음).
 * 무료 마지막 페이지 슬롯의 **오른쪽 끝** = 첫 잠금 페이지 슬롯의 왼쪽 끝.
 */
export function lockZoneStartPercent(
  freePreviewPages: number,
  storyPageCount: number,
  appendixCount: number,
  hasPaid: boolean,
): number | null {
  if (hasPaid) return null;
  const w = barSlotWidth(storyPageCount, appendixCount);
  return (1 + freePreviewPages) * w * 100;
}

/**
 * 탭한 페이지로 실제로 보낼 곳.
 * 미결제가 잠긴 페이지를 요청하면 **본문 깊숙이 밀어넣지 않고 CTA 게이트 페이지**로 보낸다
 * — 기존 `shouldOpenPaywallOnNext` 정책(마지막 무료 다음 장이 CTA)과 같은 자리다.
 */
export function resolveJumpTarget(
  requestedPage: number,
  freePreviewPages: number,
  hasPaid: boolean,
  opts: { appendixEntry?: number } = {},
): number {
  if (hasPaid) return requestedPage;
  const { appendixEntry } = opts;
  // 부록 티저(스펙 D8 · §7.2 ⑥) — 무료 유저도 **슬롯 1에는** 갈 수 있어야 한다.
  // 이게 없으면 본문 잠금(무료 N쪽 이후)에 막혀 티저에 **도달할 경로가 0**이다(실측 2026-08-04).
  // 부록 안쪽(슬롯 2~5)을 눌러도 슬롯 1로 모은다 — 잠긴 곳으로 보내지 않는다.
  if (appendixEntry !== undefined && requestedPage >= appendixEntry) return appendixEntry;
  if (requestedPage > freePreviewPages) return freePreviewPages + 1;
  return requestedPage;
}
