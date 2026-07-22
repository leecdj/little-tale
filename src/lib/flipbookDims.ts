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
  // 가로 폰(짧은 뷰포트): 헤더는 떠 있고(§7.13 short) 여백도 접히므로 크롬 예산을 줄인다.
  // 정상 뷰포트는 spreadH = availableH(직접), 짧은 뷰포트는 고정값으로 clamp — 책이 화면 밖 나가는 것 방지.
  const shortViewport = vh < 520;
  const headerPx = opts?.headerPx ?? (shortViewport ? 0 : 56);
  // 모바일 경로는 하단 컨트롤이 fixed 바(읽어줄게+페르소나) — 실측 ~84px, 56은 과소 계상이라
  // 책 상단이 뷰포트 밖으로 12px 잘렸다(667×375 실측)
  const bottomBarPx = opts?.bottomBarPx ?? (shortViewport ? 84 : 108);
  const mainPaddingPx = opts?.mainPaddingPx ?? (shortViewport ? 16 : 40);
  const minTextH = shortViewport ? 72 : 120;
  const maxW = 480;
  const minW = shortViewport ? 180 : 280;
  const availableH = vh - headerPx - bottomBarPx - mainPaddingPx;

  let spreadW = Math.max(Math.min(Math.round(vw * 0.95), maxW), minW);
  if (spreadW + minTextH > availableH) {
    spreadW = Math.max(minW, availableH - minTextH);
  }

  // 짧은 뷰포트에서는 화면 밖으로 나가지 않도록 가용 높이를 상한으로 유지
  // 정상 뷰포트 = 가용 높이 그대로: 뷰포트 밖으로 안 나가고(스크롤/클립 방지), 남기지도 않음(꽉 채움)
  const spreadH = shortViewport
    ? Math.max(Math.min(availableH, vh), minW)
    : availableH;
  return { spreadW, spreadH };
}

/** 데스크탑 경로 책 확대 배율 — PreviewStory 렌더와 아래 세로 캡 계산이 공유 */
export const DESKTOP_BOOK_SCALE = 1.2;

/**
 * 가로 폰에서 책 위아래로 남겨야 하는 크롬 예산(px).
 * 상단 여백 + 하단 상태줄(무료 미리보기 안내) + 읽어주기 클러스터 + 여백.
 * 실측(932×430)으로 잡은 값 — 이보다 작으면 스크롤이 생긴다.
 */
export const SHORT_CHROME_PX = 165;

/** react-pageflip 단면 크기 — 1:1 정사각 (Option A: spread 좌그림/우글 유지) */
export function computeSquareFlipDims(
  vw: number,
  vh: number,
  isMobile: boolean,
  opts?: { shortChromePx?: number },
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
  // 가로 폰(짧은 뷰포트): "스크롤 없이 책+읽어주기 컨트롤이 한 화면"이 요구사항이라
  // 하단 크롬(상태줄+읽어주기 클러스터+여백 ≈ SHORT_CHROME_PX)을 빼고 1.2 스케일까지 역산한다.
  // 기존 440 floor·minSide 280은 vh<520에서 화면보다 큰 책을 만들던 원인
  const shortViewport = vh < 520;
  // 컨트롤을 숨기면(읽기 몰입) 예산이 줄어 책이 커진다 — 호출부가 값을 넘긴다
  const shortChrome = opts?.shortChromePx ?? SHORT_CHROME_PX;
  const vhCap = shortViewport
    ? Math.floor((vh - shortChrome) / DESKTOP_BOOK_SCALE)
    : Math.max(Math.round(vh * 0.75), 440);
  const side = Math.min(halfSpread, vhCap, maxSide);
  const clamped = Math.max(side, shortViewport ? 180 : minSide);
  return { pageW: clamped, pageH: clamped };
}
