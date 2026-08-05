/**
 * 페이지 스트립의 순수 계산 계층 — 책을 **칸(cell) 목록**으로 편다.
 *
 * ## 왜 바가 아니라 칸인가 (2026-08-04 재설계)
 * 앞선 구조는 12px 알약 바 셋(삽화 진행 · 본문 위치 · 부록 위치)이었다. 문제는 색도 거리도
 * 아니었다 — **얇은 선을 탭하면 페이지가 바뀐다는 신호가 아이에게 없다.** 그건 비디오
 * 스크러버를 아는 성인의 유추다. 그리고 목적지가 숫자(`7쪽`)라 어디로 가는지도 모른다.
 * 아이는 "7쪽"이 아니라 **"공룡 나오는 데"**로 기억한다.
 *
 * 그래서 목적지를 **그림**으로 만든다. 칸 하나 = 페이지 하나, 탭하면 거기로. 설명이 필요 없다.
 * 덤으로 진행(지나온 칸)·생성(빈 칸이 채워짐)·잠금(접힌 칸)·부록(다른 칸)이 **한 줄**에 다 산다
 * — 바 3개와 안내 텍스트 1줄이 이 하나로 대체된다.
 *
 * ## 잠긴 쪽을 접는 이유
 * 미결제는 그려진 그림이 무료 4장뿐이라, 26칸을 다 늘어놓으면 21칸이 자물쇠다. 그 "자물쇠 벽"은
 * 아이에겐 좌절이고 화면은 다시 복잡해진다. 잠긴 구간을 **한 칸**으로 접으면 미결제 스트립은
 * 8칸 = 스크롤 0이 되고, 결제하면 칸이 펼쳐진다.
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

/**
 * 스트립의 한 칸.
 *
 * `page`가 있는 칸은 그 스토리 페이지로 **이동한다**. `locked-appendix`만 page가 없다 —
 * 잠긴 낱말놀이는 이동이 아니라 안내를 여는 자리이기 때문이다(결정 A-1).
 */
export type StripCell =
  /** 표지 — 스토리 페이지 0. */
  | { kind: "cover"; page: 0 }
  /** 열려 있는 본문 한 쪽. */
  | { kind: "page"; page: number }
  /** 접힌 잠긴 본문 `count`장. `page` = 실제로 보낼 곳 = 첫 잠긴 쪽(= CTA 게이트). */
  | { kind: "locked-pages"; page: number; count: number }
  /** 열려 있는 낱말놀이 한 칸. */
  | { kind: "appendix"; page: number; slot: number }
  /** 접힌 잠긴 낱말놀이 `count`칸 — 이동하지 않는다. */
  | { kind: "locked-appendix"; count: number };

export type StripInput = {
  storyPageCount: number;
  freePreviewPages: number;
  hasPaid: boolean;
  /** 0이거나 `appendixEntry`가 없으면 낱말놀이 칸 자체가 안 생긴다. */
  appendixCount?: number;
  /** 낱말놀이가 시작되는 스토리 페이지(= storyPageCount + 1). */
  appendixEntry?: number;
  /** 무료로 열려 있는 낱말놀이 칸 수(스펙 D8 = 1). */
  freeAppendixSlots?: number;
};

/**
 * 책 → 칸 목록. 왼쪽부터 표지 · 열린 본문 · (접힌 잠긴 본문) · 열린 낱말놀이 · (접힌 잠긴 낱말놀이).
 *
 * 불변식: `page`를 가진 칸은 **왼쪽에서 오른쪽으로 단조 증가**한다. `activeCellIndex`의 스캔이
 * 이 순서에 기댄다.
 */
export function buildStrip(input: StripInput): StripCell[] {
  const storyPageCount = Math.max(0, input.storyPageCount);
  const appendixCount = Math.max(0, input.appendixCount ?? 0);
  const freeAppendixSlots = clamp(input.freeAppendixSlots ?? 0, 0, appendixCount);

  const cells: StripCell[] = [{ kind: "cover", page: 0 }];

  const openPages = input.hasPaid
    ? storyPageCount
    : clamp(input.freePreviewPages, 0, storyPageCount);
  for (let p = 1; p <= openPages; p++) cells.push({ kind: "page", page: p });

  const lockedPages = storyPageCount - openPages;
  if (lockedPages > 0) {
    // 보낼 곳은 첫 잠긴 쪽 — `resolveJumpTarget`·`shouldOpenPaywallOnNext`와 같은 자리(CTA 게이트).
    cells.push({ kind: "locked-pages", page: openPages + 1, count: lockedPages });
  }

  if (appendixCount > 0 && input.appendixEntry !== undefined) {
    const entry = input.appendixEntry;
    const openSlots = input.hasPaid ? appendixCount : freeAppendixSlots;
    for (let s = 1; s <= openSlots; s++) {
      cells.push({ kind: "appendix", page: entry + s - 1, slot: s });
    }
    const lockedSlots = appendixCount - openSlots;
    if (lockedSlots > 0) cells.push({ kind: "locked-appendix", count: lockedSlots });
  }

  return cells;
}

/**
 * 지금 읽는 쪽이 어느 칸인가. 접힌 칸 안에 있으면 그 접힌 칸을 가리킨다
 * (미결제가 CTA 게이트 쪽에 서 있는 경우 = "여기부터 잠김" 자리).
 *
 * 어느 칸에도 못 미치면 0(표지) — 칸 목록은 항상 표지로 시작하므로 빈 결과가 없다.
 */
export function activeCellIndex(cells: readonly StripCell[], currentPage: number): number {
  let active = 0;
  /** 마지막으로 받아들인 **열린 낱말놀이** 칸의 쪽 — 접힌 잠금 칸의 구간을 여기서 역산한다. */
  let lastOpenAppendixPage: number | null = null;
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    if (cell.kind === "locked-appendix") {
      /*
        🔴 접힌 잠금 칸에는 `page`가 없지만, **그 뒤 쪽에 서 있을 수는 있다**(2026-08-05).
           탭으로는 못 가도 `다음`·스와이프로 잠긴 슬롯에 도달하기 때문이다. 종전엔 그냥
           건너뛰어서, 잠긴 슬롯 2를 펼치고 있는데 스트립은 **슬롯 1**을 눌린 것으로 표시했다
           — 아이가 보는 위치와 스트립이 말하는 위치가 달랐다. `locked-pages`는 이미
           같은 상황을 "여기부터 잠김" 칸으로 표시한다(이 함수 머리말) — 그 규칙을 맞춘다.

        ⚠️ **구간 밖까지 삼키지는 않는다.** 잠긴 슬롯은 열린 마지막 낱말놀이 쪽 다음부터
           `count`장뿐이다. 범위를 안 두면 책 밖의 쪽 번호(계산 사고·복원 중간 상태)까지
           이 칸으로 빨려 들어가 "마지막 page 칸에 머문다"는 기존 계약이 깨진다.
        ⚠️ 열린 낱말놀이 칸이 하나도 없으면(무료 슬롯 0) 역산할 근거가 없어 종전대로 건너뛴다.
           제품값은 `FREE_APPENDIX_SLOT = 1`이라 이 갈래는 라이브에서 나지 않는다.
      */
      if (lastOpenAppendixPage !== null &&
          currentPage > lastOpenAppendixPage &&
          currentPage <= lastOpenAppendixPage + cell.count) {
        active = i;
      }
      continue;
    }
    if (cell.page > currentPage) break;
    active = i;
    if (cell.kind === "appendix") lastOpenAppendixPage = cell.page;
  }
  return active;
}

/**
 * 탭한 쪽으로 실제로 보낼 곳.
 *
 * 미결제가 잠긴 쪽을 요청하면 **본문 깊숙이 밀어넣지 않고 CTA 게이트 쪽**으로 보낸다 —
 * 기존 `shouldOpenPaywallOnNext` 정책(마지막 무료 다음 장이 CTA)과 같은 자리다.
 *
 * 스트립의 칸은 이미 안전한 목적지만 갖고 있어 보통은 통과 함수지만, 결제 상태가 렌더 사이에
 * 뒤집히는 창(결제 직후 등)에서 마지막 방어선이 된다.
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
