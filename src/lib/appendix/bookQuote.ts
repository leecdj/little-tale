/**
 * 책에서 그 낱말이 나온 **문장 한 줄**을 뽑는다.
 *
 * 왜 필요한가 — 부록은 "○○이의 책에서 다섯 낱말이 걸어 나왔어요"라고 **주장**하지만,
 * 아이가 보는 것은 낱말·그림·뜻풀이뿐이라 **증거가 없었다**(편집장 질문 2026-08-04:
 * "동화책에 있는 문장이 부록에 그대로 나오나?"). 낱말이 책에 실재한다는 것 자체는
 * `scripts/check_book_prose.ts`의 차단 게이트가 이미 강제한다 — 없는 것은 **보여주는 쪽**이었다.
 *
 * ⚠️ 못 찾으면 `null`을 낸다. 지어내지 않는다 — 책에 없는 문장을 "네 책 4쪽"이라고
 *    붙이면 부록 전체의 주장이 거짓이 된다. 호출부는 뜻풀이로 물러선다.
 */

/** 문장 끝으로 끊는다. 산문은 줄바꿈이 호흡 단위라(`check_book_prose`의 `linesOf`) 줄부터 가른다. */
function segmentsOf(content: string): string[] {
  return content
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.!?…。])\s+/))
    .map((s) => s.trim())
    .filter(Boolean);
}

export interface BookQuote {
  /** 책에 적힌 그대로. 다듬지 않는다. */
  sentence: string;
  page: number;
}

/**
 * 낱말이 **처음** 나온 쪽의, 그 낱말이 든 문장.
 * 쪽 번호 순으로 훑는다 — 배열 순서가 곧 쪽 순서라는 보장이 없다.
 */
export function bookQuoteFor(
  pages: readonly { number: number; content?: string }[],
  word: string,
): BookQuote | null {
  if (!word) return null;
  for (const p of [...pages].sort((a, b) => a.number - b.number)) {
    if (typeof p.content !== "string" || !p.content.includes(word)) continue;
    const hit = segmentsOf(p.content).find((s) => s.includes(word));
    if (hit) return { sentence: hit, page: p.number };
  }
  return null;
}
