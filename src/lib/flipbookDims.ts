export type MobileSpreadLayout = {
  spreadW: number;
  spreadH: number;
  /** 1:1 삽화 한 변 길이 (= spreadW, 글 영역 minTextPx 보장 시만 축소) */
  imageSide: number;
};

/** 모바일 SpreadPage — 위 1:1 그림 + 아래 글(스크롤). spreadH = 가용 뷰포트 높이 */
export function computeMobileSpreadDims(
  vw: number,
  vh: number,
  opts?: {
    headerPx?: number;
    bottomBarPx?: number;
    mainPaddingPx?: number;
    minTextPx?: number;
    pageFooterPx?: number;
  },
): MobileSpreadLayout {
  const headerPx = opts?.headerPx ?? 56;
  const bottomBarPx = opts?.bottomBarPx ?? 120;
  const mainPaddingPx = opts?.mainPaddingPx ?? 40;
  const minTextPx = opts?.minTextPx ?? 150;
  const pageFooterPx = opts?.pageFooterPx ?? 24;
  const maxW = 480;
  const minW = 280;

  const availableH = vh - headerPx - bottomBarPx - mainPaddingPx;
  const minSpreadH = minW + minTextPx + pageFooterPx;
  const spreadH = Math.max(availableH, minSpreadH);

  const maxImageSide = spreadH - minTextPx - pageFooterPx;

  let spreadW = Math.max(Math.min(Math.round(vw * 0.95), maxW), minW);
  spreadW = Math.min(spreadW, maxImageSide);
  spreadW = Math.max(spreadW, minW);

  const imageSide = spreadW;
  return { spreadW, spreadH, imageSide };
}

/** react-pageflip 단면 크기 — 1:1 정사각 (Option A: spread 좌그림/우글 유지) */
export function computeSquareFlipDims(
  vw: number,
  vh: number,
  isMobile: boolean,
): { pageW: number; pageH: number } {
  const maxSpread = Math.min(Math.round(vw * 0.95), 1200);
  const gutter = 8;
  const maxSide = 480;
  const minSide = 280;

  if (isMobile) {
    const side = Math.min(maxSpread, maxSide);
    const clamped = Math.max(side, minSide);
    return { pageW: clamped, pageH: clamped };
  }

  const halfSpread = Math.round((maxSpread - gutter) / 2);
  const vhCap = Math.max(Math.round(vh * 0.75), 440);
  const side = Math.min(halfSpread, vhCap, maxSide);
  const clamped = Math.max(side, minSide);
  return { pageW: clamped, pageH: clamped };
}
