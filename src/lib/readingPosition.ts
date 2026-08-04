/**
 * 읽기 위치 바의 순수 계산 계층.
 *
 * ## 트랙이 둘이다 (2026-08-04 재설계)
 * 본문과 부록은 **각자의 트랙**을 갖는다. 예전에는 한 바 안에 표지·본문·부록을 다 담고
 * 사이에 간극(구 `APPENDIX_GAP_RATIO`)을 넣어 구분했는데, 그 구조에는 고칠 수 없는 결함이
 * 하나 있었다 — **잠금 구간이 본문 기준으로 계산돼 바 오른쪽 끝까지 덮으므로, 무료로 갈 수
 * 있는 부록 슬롯 1까지 잠금색 아래 있었다**(`FREE_APPENDIX_SLOT`과 정면으로 모순).
 * 바가 "여긴 못 간다"고 말하는 곳에 실제로는 갈 수 있었다.
 *
 * 트랙을 가르면 잠금이 **트랙마다 따로** 계산돼 그 모순이 구조적으로 사라진다. 덤으로 두
 * 구간에 각자 이름표를 붙일 수 있어(우리 책 / 낱말놀이) 구분이 색이 아니라 글자의 일이 된다.
 *
 * ⚠️ 여기 나오는 페이지 번호는 **스토리 페이지**다 — flip 인덱스가 아니다.
 *    데스크탑은 본문 1페이지 = 2리프이므로 변환은 `previewFlipIndex.ts`가 한다.
 *
 * ⚠️ 본문 페이지 수·부록 장수는 **인자**다. 상수를 읽지 않는다 — 본문이 20장이든 15장이든
 *    같은 식이 성립해야 한다(부록 스펙 S11 "부록 코드에 본문 페이지 수 하드코딩 0건").
 */

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/* ── 본문 트랙 — 표지(0) + 본문(1..N) ───────────────────────── */

/** 한 페이지가 본문 트랙에서 차지하는 폭(0~1). 표지도 한 슬롯을 갖는다. */
export function barSlotWidth(storyPageCount: number): number {
  return 1 / (1 + storyPageCount);
}

/** 스토리 페이지 → 본문 트랙 위치(%). 슬롯의 **중심**을 반환한다. */
export function pageToBarPercent(page: number, storyPageCount: number): number {
  return (page + 0.5) * barSlotWidth(storyPageCount) * 100;
}

/** 본문 트랙 위치(%) → 스토리 페이지. `pageToBarPercent`의 역함수(왕복 보존). */
export function barPercentToPage(percent: number, storyPageCount: number): number {
  const w = barSlotWidth(storyPageCount);
  const x = clamp(percent / 100, 0, 1);
  return clamp(Math.floor(x / w), 0, storyPageCount);
}

/**
 * 본문 잠금 구간이 시작되는 위치(%). 잠긴 본문이 없으면 null.
 * 무료 마지막 페이지 슬롯의 **오른쪽 끝** = 첫 잠금 페이지 슬롯의 왼쪽 끝.
 */
export function lockZoneStartPercent(
  freePreviewPages: number,
  storyPageCount: number,
  hasPaid: boolean,
): number | null {
  if (hasPaid || freePreviewPages >= storyPageCount) return null;
  return (1 + freePreviewPages) * barSlotWidth(storyPageCount) * 100;
}

/**
 * 본문에서 탭한 페이지로 실제로 보낼 곳.
 * 미결제가 잠긴 페이지를 요청하면 **본문 깊숙이 밀어넣지 않고 CTA 게이트 페이지**로 보낸다
 * — 기존 `shouldOpenPaywallOnNext` 정책(마지막 무료 다음 장이 CTA)과 같은 자리다.
 *
 * 부록은 이 함수를 지나지 않는다 — 자기 트랙에서 `percentToAppendixSlot`으로 판정한다.
 */
export function resolveJumpTarget(
  requestedPage: number,
  freePreviewPages: number,
  hasPaid: boolean,
): number {
  if (hasPaid) return requestedPage;
  if (requestedPage > freePreviewPages) return freePreviewPages + 1;
  return requestedPage;
}

/* ── 부록 트랙 — 슬롯(1..A). 표지 슬롯이 없다 ───────────────── */

/** 부록 슬롯(1..A) → 부록 트랙 위치(%). 슬롯의 **중심**. */
export function appendixSlotToPercent(slot: number, appendixCount: number): number {
  if (appendixCount <= 0) return 0;
  return ((clamp(slot, 1, appendixCount) - 0.5) / appendixCount) * 100;
}

/** 부록 트랙 위치(%) → 슬롯(1..A). `appendixSlotToPercent`의 역함수(왕복 보존). */
export function percentToAppendixSlot(percent: number, appendixCount: number): number {
  if (appendixCount <= 0) return 1;
  const x = clamp(percent / 100, 0, 1);
  return clamp(Math.floor(x * appendixCount) + 1, 1, appendixCount);
}

/**
 * 부록 잠금 구간이 시작되는 위치(%). 잠긴 슬롯이 없으면 null.
 *
 * 🔴 이 함수가 재설계의 핵심이다 — 부록 잠금이 **부록 장수** 기준으로 계산된다.
 *    본문 기준으로 계산해 오른쪽 끝까지 덮던 옛 구조에서는 무료 슬롯이 잠겨 보였다.
 */
export function appendixLockStartPercent(
  freeAppendixSlots: number,
  appendixCount: number,
  hasPaid: boolean,
): number | null {
  if (hasPaid || appendixCount <= 0) return null;
  const free = clamp(freeAppendixSlots, 0, appendixCount);
  if (free >= appendixCount) return null;
  return (free / appendixCount) * 100;
}
