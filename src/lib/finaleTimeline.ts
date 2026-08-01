/**
 * 피날레(조각 5개 → 책 탄생) 타임라인 — 순수 계산.
 *
 * ## 왜 별도 파일인가
 * 여기가 결함의 현장이었다. 값 4개(조각 이동·스태거·책 등장·전체 길이)가 컴포넌트에
 * 흩어진 매직넘버였고 **서로의 관계가 어디에도 적혀 있지 않았다.** 그래서 조용히 어긋났다:
 *
 * - 구값: 이동 1100ms + 마지막 스태거 4×80ms → **마지막 조각은 1420ms에 도착**하는데
 *   책은 **1150ms에 태어났다.** 조각이 아직 날아오는 중에 책이 그 위를 덮었다.
 * - 그래서 "다섯 조각이 모여 책이 된다"는 이 화면의 **한 문장짜리 주제**가 시각적으로
 *   성립하지 않았다("조각이 모이는 게 잘 안 보인다" — CEO 실사용 2026-08-01).
 *
 * 관계를 함수로 못박아 두면 한 값을 바꿔도 나머지가 따라온다. 불변식은 테스트가 지킨다.
 */

/** 조각 1개가 날아와 자리에 앉기까지 */
const PIECE_TRAVEL_MS = 1700;
/** 조각 사이 간격 — 5개가 **하나씩 세어지도록**. 너무 촘촘하면 한 덩어리로 보인다. */
const PIECE_STAGGER_MS = 130;
/** 마지막 조각이 앉은 뒤 책이 태어나기까지의 숨 — "모였다" 다음에 "태어난다"가 오게 */
const BIRTH_BEAT_MS = 260;
/** 책이 스프링으로 튀어나와 안정되기까지 + 아이가 그 책을 바라보는 시간 */
const BOOK_SETTLE_MS = 1500;
/** 조각 개수(트래커와 동일) — 마지막 조각 도착 시각 계산에 쓴다 */
export const FINALE_PIECE_COUNT = 5;

/**
 * 모션 감소 사용자용 축약 타임라인. 이동 연출이 없으므로 기다릴 이유도 없다 —
 * 다만 문구를 읽을 시간은 남긴다(즉시 닫으면 무슨 일이 있었는지 알 수 없다).
 */
const REDUCED_TOTAL_MS = 2000;

export interface FinaleTimeline {
  /** 조각 1개의 이동 시간(ms) */
  pieceTravelMs: number;
  /** 조각 i의 시작 지연(ms) = i × stagger */
  pieceStaggerMs: number;
  /** 책이 등장하기 시작하는 시각(ms) — 마지막 조각이 앉은 뒤 */
  bookDelayMs: number;
  /** 두 번째 컨페티 = 책이 태어나는 바로 그 순간(첫 버스트는 0ms) */
  secondBurstMs: number;
  /** 풀스크린 전체 길이(ms) — 이후 자동으로 닫힌다 */
  totalMs: number;
}

/** 마지막(=가장 늦은) 조각이 자리에 앉는 시각. */
export function lastPieceLandsAtMs(
  pieceCount = FINALE_PIECE_COUNT,
  travelMs = PIECE_TRAVEL_MS,
  staggerMs = PIECE_STAGGER_MS,
): number {
  return Math.max(0, pieceCount - 1) * staggerMs + travelMs;
}

export function finaleTimeline(opts: { reduced: boolean }): FinaleTimeline {
  if (opts.reduced) {
    // 이동·스태거 0 — 조각은 제자리에서 나타났다 사라지고, 책은 곧바로.
    return {
      pieceTravelMs: 0,
      pieceStaggerMs: 0,
      bookDelayMs: 0,
      secondBurstMs: 0,
      totalMs: REDUCED_TOTAL_MS,
    };
  }
  // 🔴 책은 **마지막 조각이 앉은 뒤에** 태어난다. 이 순서가 이 화면의 주제 그 자체다.
  const bookDelayMs = lastPieceLandsAtMs() + BIRTH_BEAT_MS;
  return {
    pieceTravelMs: PIECE_TRAVEL_MS,
    pieceStaggerMs: PIECE_STAGGER_MS,
    bookDelayMs,
    secondBurstMs: bookDelayMs,
    totalMs: bookDelayMs + BOOK_SETTLE_MS,
  };
}
