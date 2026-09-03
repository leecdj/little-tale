/**
 * bookTypeScale.ts — 책 본문 조판 치수의 단일소스.
 *
 * ## 왜 «비율»인가 (편집장 결정 2026-09-03 · N1)
 *
 * 요구는 «데스크톱에서는 글을 보기 위해 스크롤이 **절대** 필요 없어야 한다»였다.
 * 그런데 책 종이 크기가 **고정이 아니다** — `computeSquareFlipDims`가 창 너비·높이에서
 * 매번 계산해서 리프가 576px에서 336px까지 움직인다(창 높이 640 미만이거나 너비 1010
 * 미만이면 즉시 줄어든다). 글자만 24px로 고정해 두면 종이가 줄어드는 만큼 글이 넘친다.
 *
 * 480쪽 × 2언어 × 3단계(중앙값·p90·**최악 입력**) 전수 렌더 실측 — 고정 px 조판:
 *
 * | 리프 | 본문 상자 | 한국어 넘침 | 영어 넘침 |   ← 상자 폭은 2026-09-04 여백 개정 반영
 * |---|---|---|---|
 * | 576 | 492×512 | 0%    | 0%    |
 * | 540 | 461×480 | 0.42% | 0.42% |
 * | 508 | 434×452 | 2.71% | 3.13% |
 * | 440 | 376×392 | 24.2% | 39.0% |
 * | 400 | 342×356 | 69.8% | 67.1% |
 *
 * 같은 코퍼스를 **비율 조판**으로 다시 재면 리프 360~576 전 구간에서 넘침 **0%**이고,
 * 남는 여유가 상자 높이의 **3.7%로 일정**하다. 즉 «절대»는 치수를 키워서가 아니라
 * 조판을 리프에 묶어서만 성립한다.
 *
 * 덤이 하나 더 있다: 글자와 여백이 같은 비율로 커지므로 **줄바꿈이 창 크기와 무관하게
 * 완전히 같다.** 저작된 「한 줄 = 한 호흡」이 어디서 보든 같은 자리에서 끊긴다는 뜻이고,
 * 조판 검수를 창 크기마다 반복할 필요가 없다는 뜻이다.
 *
 * ⚠️ **데스크톱 전용이다.** 모바일(`SpreadPage`)은 리프가 정사각이 아니고(위 그림 + 아래 글)
 *    스크롤이 허용된 화면이라(편집장: 「모바일은 스크롤이 필요하다 하더라도」) 고정 px를 쓴다.
 *    그 값도 여기 둔다 — 두 화면의 숫자가 서로 다른 파일에 살면 한쪽만 바뀐다.
 *
 * ⚠️ 최악 입력 = 아이 이름 **12자**(`NAME_MAX`, `BookCreationCard.tsx`) + 팔레트 최장 카드.
 *    이름 상한을 올리면 이 보장이 깨진다 — 그때 이 표를 다시 재야 한다.
 */

/** 비율의 기준이 되는 리프 폭(px). 이 크기에서 한국어 본문이 24px이 된다. */
export const LEAF_REF = 576;

/**
 * 리프 폭에 대한 비율. 분자가 «리프 576일 때의 px»이라 읽는 사람이 값을 바로 검산할 수 있다.
 * 쪽번호 줄(`foot`)까지 비율인 이유: 하나라도 고정 px로 남으면 상자 높이가 리프에
 * 비례하지 않게 되고, 그 순간 위 표의 보장이 깨진다.
 */
export const BOOK_RATIO = {
  /** 한국어 본문 24/576 */
  fontKo: 24 / LEAF_REF,
  /** 영어 본문 22/576 — 영어 줄이 한국어의 1.7배로 길다(중앙값 33자 vs 19자) */
  fontEn: 22 / LEAF_REF,
  /**
   * 좌우 여백 — **비대칭이다** [편집장 판정 2026-09-04 «너무 왼쪽으로 붙어 답답해»].
   *
   * `TextPage`는 펼침의 **오른쪽 종이**라 왼쪽 변이 곧 책등(gutter)이다. 실물 책은 책등 쪽
   * 여백을 바깥보다 넓게 잡는다 — 펼쳤을 때 안쪽이 말려 들어가 좁아 보이기 때문이다.
   * 종전 24/24(4.2%)는 그 관습과도, 그림책 여백(보통 8~12%)과도 멀었다.
   *
   * 실측 대가(480쪽 KO): 좌우 24 → 52/32로 넓히면 접히는 줄 0.8% → **1.8%**,
   * 접히는 쪽 4.6% → 9.8%. 개편 전이 13.9% / 59.4%였으니 여전히 한 자리 수다.
   * 최악 입력에서도 넘침 0%(여유 19px)는 유지된다.
   *
   * ⚠️ **모바일에는 이 값을 쓰지 않는다.** 폰은 리프가 371px이라 여백 4px이 곧 글줄이다 —
   *    16 → 20px만 올려도 접히는 줄이 3% → 12.8%로 뛴다(실측). 폰은 `px-4` 고정.
   */
  padLeft: 52 / LEAF_REF,
  padRight: 32 / LEAF_REF,
  /** 상하 여백 16/576 (종전 `py-6` = 24px) */
  padY: 16 / LEAF_REF,
  /** 쪽번호 줄 높이 32/576 (실측 42px에서 낮춘 값 — 그만큼 본문 상자가 커진다) */
  foot: 32 / LEAF_REF,
} as const;

export type BookProseScale = {
  /** 본문 글자 크기(px) */
  fontPx: number;
  /** 책등(안쪽) 여백(px) — `TextPage`는 오른쪽 종이라 **왼쪽**이 책등이다 */
  padLeftPx: number;
  /** 바깥쪽 여백(px) */
  padRightPx: number;
  /** 상하 여백(px) */
  padYPx: number;
  /** 쪽번호 줄 높이(px) */
  footPx: number;
  /** 쪽번호 글자 크기(px) */
  footFontPx: number;
};

/** 그 책이 영어판인가 — 프로젝트 규약은 `language === "en"` 하나다. */
export const isEnBook = (language?: string): boolean => language === "en";

/**
 * 데스크톱(`TextPage`) 조판 치수 — 리프 폭에서 계산한다.
 *
 * `leafPx`를 못 받으면 기준값(576)으로 떨어진다. 즉 prop을 안 넘긴 호출부가 생겨도
 * 종전과 같은 크기로 렌더되고 조용히 깨지지 않는다 — 다만 그 호출부는 위 표의 보장을
 * 못 받으므로, 새 소비자를 붙일 때 `leafPx`를 넘기는 것이 계약이다.
 */
export function deskProseScale(leafPx?: number, language?: string): BookProseScale {
  const leaf = leafPx && leafPx > 0 ? leafPx : LEAF_REF;
  const fontRatio = isEnBook(language) ? BOOK_RATIO.fontEn : BOOK_RATIO.fontKo;
  const footPx = Math.round(BOOK_RATIO.foot * leaf);
  return {
    // 소수점을 살린다 — 반올림하면 비율이 어긋나 리프별로 줄바꿈이 달라진다(그게 이 파일의 요점).
    fontPx: +(fontRatio * leaf).toFixed(2),
    padLeftPx: Math.round(BOOK_RATIO.padLeft * leaf),
    padRightPx: Math.round(BOOK_RATIO.padRight * leaf),
    padYPx: Math.round(BOOK_RATIO.padY * leaf),
    footPx,
    // 쪽번호는 줄 높이의 36% — 리프 576에서 11.5px(종전 `text-xs` 12px와 사실상 같다)
    footFontPx: Math.max(9, +(footPx * 0.36).toFixed(2)),
  };
}

/**
 * 모바일(`SpreadPage`) 본문 글자 크기(px) — **고정값**이다(위 ⚠️ 참조).
 * 영어가 1px 작은 이유는 데스크톱과 같다: 같은 상자에서 영어 줄이 더 길다.
 * 실측(본문 상자 337×319 = 그림 4:3 + 「크게 보기」 기본): 한국어 넘침 0%(여유 49px),
 * 영어 16px 0.21%. 남는 것은 D6 「더 있어요」 신호가 받는다.
 */
export function phoneProseFontPx(language?: string): number {
  return isEnBook(language) ? 16 : 17;
}

/** 본문 줄간격 — 두 화면 공통. 리듬은 줄간격이 아니라 저작된 줄바꿈이 만든다(DESIGN.md §2). */
export const PROSE_LINE_HEIGHT = 1.55;

/** 저작된 줄 사이 여백(em) — 자동 줄바꿈(wrap)과 저작 줄바꿈을 눈으로 구분시키는 장치. */
export const PROSE_LINE_GAP_EM = 0.28;
