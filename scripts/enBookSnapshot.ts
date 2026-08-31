/**
 * enBookSnapshot.ts — 번역본이 «지금 한국어»를 옮긴 것인지 판정한다.
 *
 * ## 왜 (2026-08-31 · 챗 영어화 세션 실사고에서 이식)
 * 번역본은 한국어 원문에 **붙어 있는** 것이지 독립 저작이 아니다. 한국어가 뒤에 바뀌면 옛 영어가
 * 새 한국어에 조용히 재부착된다 — 아이에게는 «확신에 찬 오역»이고, orphan(빈칸)보다 나쁘다.
 * 그래서 `translate_book_prose.ts`가 쪽별 `sourceKo`(번역 당시 한국어)를 함께 저장하고,
 * 생성기는 여기서 현행 한국어와 대조해 **다르면 그 권을 버리고 stale로 보고**한다.
 * 조용히 버리지 않는 것이 요점이다 — 버린 목록이 곧 「다시 옮길 것」이다.
 *
 * 챗 쪽 `chatI18nFilter.classifyEntry`와 같은 분류를 쓴다(alive · stale). 책은 쪽이 아니라
 * **권 단위**로 버린다 — 조립부(`bookBodyProseEn`)가 권 단위로 폴백하기 때문이다.
 */

export type EnBook = { pages: string[]; sourceKo?: string[] };

export type SnapshotVerdict =
  /** 스냅샷이 현행 한국어와 같다 — 그대로 굽는다. */
  | { kind: "alive" }
  /** 스냅샷이 없다(2026-08-31 이전 15쪽 판). 굽되 경고 — 한국어가 바뀌어도 못 잡는다. */
  | { kind: "unsnapshotted" }
  /** 한국어가 바뀌었다 — 이 권은 굽지 않는다. 바뀐 쪽 번호(1-based). */
  | { kind: "stale"; pages: number[] };

export function classifyEnBook(en: EnBook, currentKo: string[]): SnapshotVerdict {
  if (!Array.isArray(en.sourceKo)) return { kind: "unsnapshotted" };
  const stale: number[] = [];
  const n = Math.max(en.sourceKo.length, currentKo.length);
  for (let i = 0; i < n; i++) {
    if ((en.sourceKo[i] ?? "") !== (currentKo[i] ?? "")) stale.push(i + 1);
  }
  return stale.length ? { kind: "stale", pages: stale } : { kind: "alive" };
}
