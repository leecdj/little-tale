/**
 * 부록 그림 경로 — 낱말 그림과 여정 삽화.
 *
 * 파일명이 곧 id다(`wordDictionary.ts`의 `WordEntry.id`). 사전에 경로 필드를 두지 않는 이유:
 * 250개 표제어 중 **선택기가 실제로 뽑는 138개만** 굽기 때문에(실측 2026-08-04), 필드를 두면
 * 112개가 영원히 빈 문자열로 남는다. 규칙 하나로 유도하는 편이 사전을 더럽히지 않는다.
 *
 * ⚠️ 없는 그림은 **조용히 빠진다**(컴포넌트의 onError). 낱말은 글자로 이미 화면에 있으므로
 *    활동이 막히지 않는다 — 오디오 실패를 조용히 넘기는 것과 같은 규율(`useAppendixAudio`).
 *    "빠져도 되는 것"과 "빠지면 안 되는 것"의 경계는 **게이트가 지킨다**(`wordArt.test.ts` —
 *    도달 가능한 낱말에 그림이 없으면 붉어진다).
 *
 * 저작 = `scripts/gen_appendix_art.ts`
 */

/** 낱말 그림. 사물(명사)은 단독 스티커, 그 밖은 그 아이가 연기하는 장면. */
export function wordArtSrc(wordId: string): string {
  return `/assets/appendix/${wordId}.webp`;
}

/**
 * 여정 삽화 — **테마 무관 공통**이다. 파일은 journey-1~5 다섯 장이지만 부록이 4장이 되며
 * journey-4는 안 쓴다(`appendixJourney.ts`의 `art` 주석 — 질문하기가 journey-5를 쓴다).
 * 여정 서사(`appendixJourney.ts`)가 이미 6테마 공통이라 삽화만 테마별로 둘 이유가 없다.
 */
export function journeyArtSrc(slotIndex: number): string {
  const n = Math.min(5, Math.max(1, Math.round(slotIndex)));
  return `/assets/appendix/journey-${n}.webp`;
}
