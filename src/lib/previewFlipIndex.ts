
// 데스크톱(가로 펼침)은 표지를 본문과 동일한 soft 넘김으로 만들기 위해 showCover=false +
// 앞/뒤 블랭크 페이지를 쓴다(라이브러리가 showCover=true일 때 표지·뒤표지를 hard로 강제하기 때문).
// 그 결과 리프가 한 칸 밀린다: blank(0) · cover(1) · p_k=[2k, 2k+1] · backCover(2N+2) · blank(2N+3).
// 모바일(세로 단일페이지, spreadMode=true)은 블랭크 없이도 표지·뒤표지가 낱장이 안 돼(짝수 총수)
// soft로 넘어가므로 오프셋이 없다.

/**
 * 총 리프 수에서 페이지 수를 역산한다.
 * `computeTotalFlipPages`의 역함수 — 모바일 `n+2`, 데스크탑 `n*2+4`.
 *
 * 왜 인자를 새로 받지 않는가: 이미 `totalFlipPages`를 받고 있고 거기에 답이 들어 있다.
 * 상수를 직접 읽으면 **부록이 붙은 책에서 마지막 페이지가 본문 끝으로 잘린다.**
 */
function pageCountFromFlipTotal(totalFlipPages: number, spreadMode: boolean): number {
  return spreadMode ? totalFlipPages - 2 : (totalFlipPages - 4) / 2;
}

/** flip 인덱스 → 스토리 페이지 번호 (표지=0, 본문 1..N, 부록 N+1..) */
export function flipIndexToStoryPage(
  flipIndex: number,
  totalFlipPages: number,
  spreadMode: boolean,
): number {
  const lastPage = pageCountFromFlipTotal(totalFlipPages, spreadMode);
  if (spreadMode) {
    if (flipIndex <= 0) return 0;
    if (flipIndex >= totalFlipPages - 1) return lastPage;
    return flipIndex;
  }
  // 데스크톱: 리프 0(앞 블랭크)·1(표지) → 표지, 마지막 2칸(뒤표지·뒤 블랭크) → 마지막 페이지
  if (flipIndex <= 1) return 0;
  if (flipIndex >= totalFlipPages - 2) return lastPage;
  return Math.floor(flipIndex / 2);
}

/** 읽어주기 등 — 스토리 페이지 → flip 인덱스 */
export function storyPageToFlipIndex(storyPage: number, spreadMode: boolean): number {
  if (spreadMode) return storyPage;
  // 데스크톱: 표지(0)=리프 0, 본문 k=리프 2k(그 페이지 스프레드의 왼쪽=image 리프)
  return storyPage * 2;
}

export function computeTotalFlipPages(storyPageCount: number, spreadMode: boolean): number {
  // 데스크톱은 앞/뒤 블랭크 2장이 더 붙는다(+4), 모바일은 표지+뒤표지만(+2)
  return spreadMode ? storyPageCount + 2 : storyPageCount * 2 + 4;
}

export function computeLastFreeFlipIndex(freePreviewPages: number, spreadMode: boolean): number {
  // 데스크톱은 앞 블랭크 오프셋(+1) — 마지막 무료 페이지 스프레드와 CTA 스프레드 왼쪽 리프 사이 경계
  return spreadMode ? freePreviewPages : freePreviewPages * 2 + 1;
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
