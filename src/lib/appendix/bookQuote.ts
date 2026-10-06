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

/** 인용 문장을 낱말 자리 기준으로 셋으로 가른다. 앞·뒤 중 한쪽은 비어 있을 수 있다. */
export interface BookCloze {
  before: string;
  word: string;
  after: string;
  page: number;
}

/**
 * 문장에서 그 낱말의 **자리를 판다**(슬롯 2 — 맞힌 낱말이 제 문장으로 돌아가 앉는다).
 *
 * ⚠️ **낱말을 빼고 글자가 한 자도 안 남으면 `null`이다.** 책에는 낱말 하나가 통째로
 *    한 문장인 자리가 있다("해냈다!" · "짝짝짝!" · "고마워!"). 거기에 빈칸을 뚫으면 화면에
 *    남는 것이 `___!` 뿐이라 채울 자리에 아무 맥락이 없다 — 그건 인용도 문제도 아니다.
 *    호출부는 이 `null`을 받아 **문장을 그대로** 보여준다(슬롯 1과 같은 형태).
 *
 * 🔴 **[2026-10-07] 그 «글자»가 한글만이었다 — 영어 책에서 빈칸이 통째로 죽어 있었다.**
 *    가드가 `/[가-힣]/`라서, 영어 문장은 낱말을 빼도 한글이 남을 수가 없어 **언제나 `null`**
 *    이었다. 즉 영어 책의 「뜻 알기」 장은 아이가 빈칸을 채우는 활동이 아니라 문장을 읽기만
 *    하는 장이었다(2026-10-07 실측: `adventure-s3B`의 다섯 낱말 전건 null). 랜딩 영어 시연이
 *    빈칸을 보여 주면서 제품은 안 보여 주던 간극의 원인도 이것이다.
 *    고침은 **가드의 원래 뜻을 언어 중립으로 적는 것**뿐이다 — 묻는 것은 「한글이 남는가」가
 *    아니라 「읽을 글자가 남는가」였다. `\p{L}`(유니코드 Letter)는 한글·로마자를 한 번에
 *    덮고, 다음에 열 언어도 따로 손댈 필요가 없다.
 *    ⚠️ 한국어 동작은 **안 바뀐다** — 한글은 `\p{L}`의 부분집합이다. 「해냈다!」류가 여전히
 *       `null`인 것도 그대로다(남는 것이 `!` 하나라 Letter가 0개다).
 *
 * 실측(2026-08-05 · 48경로 × 5낱말 = 240건): 문장 성립 240/240 · **빈칸 성립 206(85.8%)**
 * · 낱말이 곧 문장 34건(14.2%). 문맥이 있는 다른 문장을 우선 고르는 규칙도 재봤으나
 * 52건 중 8건만 회복돼 `bookQuoteFor`의 "가장 앞 쪽" 규칙을 건드릴 값어치가 없었다.
 *
 * ⚠️ **첫 번째 자리만 판다**(`indexOf`). 같은 문장에 그 낱말이 두 번 나오면 뒤엣것은 글자로 남는다.
 *    고치지 않은 이유는 게으름이 아니라 실측이다 — 저작된 48경로 240건에서 **해당 0건**이다
 *    (2026-08-05). 저작이 바뀌어 생기면 그때 `replaceAll` 계열로 바꾸면 되고, 그 전에는
 *    "여러 빈칸 중 어디에 앉히나"라는 없는 문제를 푸는 코드가 된다.
 */
export function clozeFor(quote: BookQuote, word: string): BookCloze | null {
  const at = quote.sentence.indexOf(word);
  if (at < 0) return null;
  const before = quote.sentence.slice(0, at);
  const after = quote.sentence.slice(at + word.length);
  // 🔴 `\p{L}` = 유니코드 Letter. 한글만 보던 종전 가드의 경위는 머리 주석.
  if (!/\p{L}/u.test(before + after)) return null;
  return { before, word, after, page: quote.page };
}
