export type MobileSpreadLayout = {
  spreadW: number;
  spreadH: number;
};

/** 모바일 SpreadPage — 위 1:1 그림 + 아래 글(스크롤). spreadH = 가용 뷰포트 높이 */
export function computeMobileSpreadDims(
  vw: number,
  vh: number,
  opts?: { headerPx?: number; bottomBarPx?: number; mainPaddingPx?: number; maxW?: number },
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
  /**
   * 그림(=리프)의 최대 폭. 폰은 480, **태블릿 세로는 600**(`TABLET_LEAF_MAX_W`)이다.
   * 🔴 이 값이 곧 «글 칸이 얼마나 남는가»다 — 세로 예산에서 그림을 뺀 나머지가 글 칸이므로.
   *    폰 값을 태블릿에 그대로 쓰면 1180px 화면에서 종이의 58%가 빈다(2026-09-04 실측).
   */
  const maxW = opts?.maxW ?? 480;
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
 * 부록 여백 분기의 **축** — 리프의 짧은 변(px).
 *
 * 🔴 **왜 함수로 뽑았나**(2026-08-14 · 브라우저 실측으로 결함 확인).
 *    `PreviewStory`는 여기에 `bookHeight`를 넘기고 있었다. 데스크탑은 리프가 정사각이라
 *    (576×576) 맞았지만 **세로 폰의 리프는 371×640**이라 640이 넘어갔고,
 *    `isRoomyPage(640) = true`가 되어 **폰이 데스크탑 여백 분기를 탔다.**
 *    실측(390×844): 스피커가 폰 설계값 44px이 아니라 **64px**, 카드 `aspect-square`,
 *    페이지 하단에 빈 종이 **100px**. 주석에 빼곡한 "폰 371px 넘침 +90px" 계열 튜닝
 *    (`roomy=false`·`narrow`)이 세로 폰에서 통째로 죽어 있었다.
 *
 * ⚠️ 그리고 그걸 막으라고 만든 게이트(`pageAxis.test.ts`)는 **프로덕션이 모바일에서 쓰지 않는**
 *    `computeSquareFlipDims`로 축을 계산해서 영원히 초록이었다 — 존재가 목표를 보증하지 않는
 *    프록시였다. 이제 앱과 테스트가 **이 함수 하나**를 함께 쓴다(계약).
 *
 * 짧은 변인 이유: 카드 폭·그림 크기를 쥐는 것은 항상 좁은 쪽이다.
 */
export function leafShortSide(bookWidth: number, bookHeight: number): number {
  return Math.min(bookWidth, bookHeight);
}

/**
 * 가로 폰에서 책 위아래로 남겨야 하는 크롬 예산(px).
 * 상단 여백 + 하단 상태줄(무료 미리보기 안내) + 읽어주기 클러스터 + 여백.
 * 실측(932×430)으로 잡은 값 — 이보다 작으면 스크롤이 생긴다.
 */
export const SHORT_CHROME_PX = 165;

/**
 * **크게 보기**(읽기 몰입 · 세로 폰)의 크롬 예산.
 *
 * 🔴 왜 여기 있나(2026-08-15): 이 세 숫자는 `PreviewStory`가 `computeMobileSpreadDims`에
 *    넘기는 값인데 그 파일 안에만 있었다. 그래서 **QA 하네스가 같은 화면을 못 그렸고**,
 *    편집장이 "크게 보기에서는 스크롤 없이 다 보여야 한다"는 제약을 걸었을 때 그 치수를
 *    잴 수단이 없었다. 요구가 걸린 화면을 못 재면 판정은 영영 어긋난다.
 *
 * ⚠️ `PreviewStory`의 `IMMERSIVE_PILL_PX`·`IMMERSIVE_PADDING_PX`와 **같은 값이어야 한다.**
 *    그 파일은 검수 게이트 경로라 이번에 안 건드렸다 — 대신 `flipbookDims.test.ts`가
 *    두 곳의 숫자를 대조해 어긋나면 붉는다. 언젠가 그 파일을 열 일이 있으면 이쪽을 import하게
 *    바꾸고 그 테스트를 지운다.
 */
/** 크게 보기(세로 폰) 위 바 높이 — `PreviewStory`의 `IMMERSIVE_BAR_PX`와 같은 값(2026-10-08 52px → 2026-10-11 바를 걷어 0). */
/* [2026-10-11] 제목 줄을 걷었다(X만 모서리에 뜬다) → 0. */
export const IMMERSIVE_CHROME = { headerPx: 0, bottomBarPx: 70, mainPaddingPx: 8 } as const;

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

  /**
   * 🔴 **`DESKTOP_BOOK_SCALE`까지 역산한다** [수정 2026-09-04 · 편집장 판정 A].
   *
   * 이 함수는 화면 폭에 맞는 «단면»을 돌려주는데, 호출부(`PreviewStory`·`SharedStory`)가
   * 그 결과에 `DESKTOP_BOOK_SCALE`(1.2)을 **한 번 더 곱한다.** 즉 맞춰 놓고 키웠다 —
   * 그래서 펼침이 항상 화면보다 20% 넓었고, **가로 스크롤도 없어서**(`body.scrollWidth`가
   * 뷰포트와 같다) 잘린 오른쪽 글 페이지에 닿을 방법이 아예 없었다.
   *
   * 실측(잘려 나가던 양): 768폭 98px · 820폭 106px · 834폭 106px · 1024폭 128px · 1100폭 52px.
   * **아이패드 세로는 전 기종**이 이 구간이고, 잘리는 쪽이 하필 **글 페이지**다(왼쪽은 그림).
   * 1152px 이상에서만 우연히 들어맞았다.
   *
   * 바로 아래 `vhCap`은 짧은 뷰포트에서 **이미 같은 역산을 하고 있었다**(`/ DESKTOP_BOOK_SCALE`).
   * 세로 축만 맞고 가로 축이 빠져 있던 것이므로, 이 한 줄이 그 비대칭을 없앤다.
   *
   * ⚠️ 세로는 일부러 안 건드린다 — 책이 화면보다 길면 **페이지가 스크롤돼 닿을 수 있다.**
   *    가로는 스크롤이 없어서 못 닿는다. 고칠 것은 «닿을 수 없는» 쪽이다.
   */
  const halfSpread = Math.round((maxSpread - gutter) / 2 / DESKTOP_BOOK_SCALE);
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
