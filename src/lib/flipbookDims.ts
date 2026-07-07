export type MobileSpreadLayout = {
  spreadW: number;
  spreadH: number;
};

/** 모바일 SpreadPage — 위 1:1 그림 + 아래 글(스크롤). spreadH = 가용 뷰포트 높이 */
export function computeMobileSpreadDims(
  vw: number,
  vh: number,
  opts?: { headerPx?: number; bottomBarPx?: number; mainPaddingPx?: number },
): MobileSpreadLayout {
  const headerPx = opts?.headerPx ?? 56;
  const bottomBarPx = opts?.bottomBarPx ?? 108;
  const mainPaddingPx = opts?.mainPaddingPx ?? 40;
  const minTextH = 120;
  const maxW = 480;
  const minW = 280;
  const availableH = vh - headerPx - bottomBarPx - mainPaddingPx;
  const minSpreadH = minW + minTextH;

  let spreadW = Math.max(Math.min(Math.round(vw * 0.95), maxW), minW);
  if (spreadW + minTextH > availableH) {
    spreadW = Math.max(minW, availableH - minTextH);
  }

  const spreadH = Math.max(availableH, minSpreadH);
  return { spreadW, spreadH };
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
