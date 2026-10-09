
// 데스크톱(가로 펼침)은 표지를 본문과 동일한 soft 넘김으로 만들기 위해 showCover=false +
// 앞/뒤 블랭크 페이지를 쓴다(라이브러리가 showCover=true일 때 표지·뒤표지를 hard로 강제하기 때문).
// 그 결과 리프가 한 칸 밀린다: blank(0) · cover(1) · p_k=[2k, 2k+1] · backCover(2N+2) · blank(2N+3).
// 모바일(세로 단일페이지, spreadMode=true): cover(0) · **편지(1)** · p_k = k+1 · backCover(N+2).
// [2026-10-09 편집장 «모바일에서는 ○○ 작가님께 편지가 안 보인다 — 표지 다음에 편지, 그다음 동화»]
// 데스크탑은 편지가 표지 **왼쪽**(첫 펼침)에 있고, 폰은 한 장씩이라 표지 **다음** 장이 된다.
// 편지 리프는 스토리 페이지로는 «표지(0)»에 속한다 — 스트립·읽기 위치가 편지에서 표지 칸을 가리킨다.
/** 폰에서 표지와 본문 1쪽 사이의 리프 수(편지 1장). */
export const MOBILE_LEAD_LEAVES = 1;

/**
 * 총 리프 수에서 페이지 수를 역산한다.
 * `computeTotalFlipPages`의 역함수 — 모바일 `n+2`, 데스크탑 `n*2+4`.
 *
 * 왜 인자를 새로 받지 않는가: 이미 `totalFlipPages`를 받고 있고 거기에 답이 들어 있다.
 * 상수를 직접 읽으면 **부록이 붙은 책에서 마지막 페이지가 본문 끝으로 잘린다.**
 */
function pageCountFromFlipTotal(totalFlipPages: number, spreadMode: boolean): number {
  return spreadMode ? totalFlipPages - 2 - MOBILE_LEAD_LEAVES : (totalFlipPages - 4) / 2;
}

/** flip 인덱스 → 스토리 페이지 번호 (표지=0, 본문 1..N, 부록 N+1..) */
export function flipIndexToStoryPage(
  flipIndex: number,
  totalFlipPages: number,
  spreadMode: boolean,
): number {
  const lastPage = pageCountFromFlipTotal(totalFlipPages, spreadMode);
  if (spreadMode) {
    if (flipIndex <= MOBILE_LEAD_LEAVES) return 0; // 표지·편지
    if (flipIndex >= totalFlipPages - 1) return lastPage;
    return flipIndex - MOBILE_LEAD_LEAVES;
  }
  // 데스크톱: 리프 0(앞 블랭크)·1(표지) → 표지, 마지막 2칸(뒤표지·뒤 블랭크) → 마지막 페이지
  if (flipIndex <= 1) return 0;
  if (flipIndex >= totalFlipPages - 2) return lastPage;
  return Math.floor(flipIndex / 2);
}

/** 읽어주기 등 — 스토리 페이지 → flip 인덱스 */
export function storyPageToFlipIndex(storyPage: number, spreadMode: boolean): number {
  if (spreadMode) return storyPage <= 0 ? 0 : storyPage + MOBILE_LEAD_LEAVES;
  // 데스크톱: 표지(0)=리프 0, 본문 k=리프 2k(그 페이지 스프레드의 왼쪽=image 리프)
  return storyPage * 2;
}

export function computeTotalFlipPages(storyPageCount: number, spreadMode: boolean): number {
  // 데스크톱은 앞/뒤 블랭크 2장이 더 붙는다(+4), 모바일은 표지+뒤표지만(+2)
  return spreadMode ? storyPageCount + 2 + MOBILE_LEAD_LEAVES : storyPageCount * 2 + 4;
}

export function computeLastFreeFlipIndex(freePreviewPages: number, spreadMode: boolean): number {
  // 데스크톱은 앞 블랭크 오프셋(+1) — 마지막 무료 페이지 스프레드와 CTA 스프레드 왼쪽 리프 사이 경계
  return spreadMode ? freePreviewPages + MOBILE_LEAD_LEAVES : freePreviewPages * 2 + 1;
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
  /**
   * 무료로 열려 있는 **부록** 리프 구간(`freeAppendixFlipRange`). 없으면 종전과 동일.
   *
   * 🔴 왜 필요한가(2026-08-05 실측): 부록 리프는 전부 본문 무료 경계보다 뒤에 있어
   *    `actualFlipPage > lastFreeFlipPage`가 **무료 슬롯 1에서도 참**이 된다 —
   *    아이가 무료 낱말놀이를 하다 `다음`을 누르면 결제 모달이 떴다. 게이트가
   *    "본문 무료 경계" 하나만 알고 부록의 무료 슬롯을 몰랐던 것이다.
   *
   * 정책은 본문과 **같은 모양**으로 둔다: 무료 구간 안에서는 통과하고, 그 다음 한 장
   * (= 잠긴 첫 슬롯 = CTA 자리)까지는 넘겨서 보여준 뒤, 거기서 더 넘기면 모달.
   */
  freeAppendixFlips?: { start: number; end: number } | null,
): boolean {
  if (hasPaidDigital) return false;
  if (freeAppendixFlips && actualFlipPage >= freeAppendixFlips.start && actualFlipPage <= freeAppendixFlips.end) {
    return false;
  }
  return actualFlipPage > lastFreeFlipPage;
}

/**
 * 무료 부록 슬롯이 차지하는 **리프 인덱스 구간** — `shouldOpenPaywallOnNext`가 쓴다.
 *
 * 모바일은 슬롯 하나 = 리프 하나, 데스크탑은 슬롯 하나 = 무대+슬롯 **두 리프**다
 * (`buildAppendixLeaves`). 그 차이를 여기 한 곳에 가둔다.
 *
 * `freeSlots <= 0`이거나 부록이 없으면 `null` — 호출부가 종전 판정 그대로 간다.
 */
export function freeAppendixFlipRange(opts: {
  /** 부록이 시작되는 **스토리 페이지**(= 본문 쪽수 + 1). */
  appendixEntryPage: number;
  /** 무료로 열리는 슬롯 수(`FREE_APPENDIX_SLOT`). */
  freeSlots: number;
  spreadMode: boolean;
}): { start: number; end: number } | null {
  if (!Number.isFinite(opts.appendixEntryPage) || opts.freeSlots <= 0) return null;
  const start = storyPageToFlipIndex(opts.appendixEntryPage, opts.spreadMode);
  const lastFreePage = opts.appendixEntryPage + opts.freeSlots - 1;
  // 데스크탑은 그 슬롯의 오른쪽 면(+1)까지가 같은 슬롯이다.
  const end = storyPageToFlipIndex(lastFreePage, opts.spreadMode) + (opts.spreadMode ? 0 : 1);
  return { start, end };
}
