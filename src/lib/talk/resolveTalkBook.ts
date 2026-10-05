import type { TalkBook } from "./talkTypes.ts";
import { TALK_BOOKS } from "../../content/talk/index.ts";

/**
 * 이 권을 **식별하는 열쇠** = `items`의 책 인용문 전부(`spare`는 렌더되지 않으니 세지 않는다).
 *
 * 🔴 **export한다** — 저작 게이트(`scripts/check_talk_content.ts`의 분기 모호성 검사)가 «이
 *    열쇠로 정말 한 권이 특정되는가»를 묻는데, 거기서 인용문을 **다시 긁으면** 두 셈이 갈리는
 *    날 게이트가 초록인 채 런타임만 못 고른다. 판정의 분자는 한 함수여야 한다.
 */
export const talkQuotesOf = (b: TalkBook): string[] =>
  b.items.flatMap((it) => [...it.say, ...it.ask].flatMap((ln) => ln.filter((p): p is { q: string } => typeof p !== "string").map((p) => p.q)));

/**
 * “ ” 안쪽만 비교 — 산문 쪽은 따옴표 모양이 다를 수 있다(저작 JSON은 “ ”, 렌더는 그대로).
 * 게이트도 **이 함수**를 쓴다(위 `talkQuotesOf`와 같은 이유 — 비교의 정규화도 한 벌이어야 한다).
 */
export const quoteCore = (q: string) => q.replace(/[“”"]/g, "").trim();

/**
 * 그 권의 인용문이 **이 산문 안에 전부** 있는가 — 「이 산문이 이 권인가」의 판정식 하나.
 * 🔴 게이트의 분기 모호성 검사도 이 함수를 부른다 — 「형제 분기의 산문으로도 참이 되는가」가
 *    곧 「런타임이 두 권을 구분 못 한다」이므로, 그 질문은 **같은 식**으로 물어야 한다.
 */
export const talkQuotesAllIn = (b: TalkBook, prose: string): boolean =>
  talkQuotesOf(b).every((q) => prose.includes(quoteCore(q)));

/**
 * 이 책이 48권 중 어느 것인가 — FE는 분기(A/B)를 모른다(`selectAppendixWords`가 책을 읽어 낱말을 고르는 것과 같은 이유).
 * 테마·배경이 같은 후보 중 **인용문이 전부 산문에 있는** 것을 고른다. 없으면 null — 호출부는 끼우지 않는다.
 */
export function resolveTalkBook(
  args: { theme: string; background: string; pages: ReadonlyArray<{ number: number; content?: string }> },
  books: readonly TalkBook[] = TALK_BOOKS,
): TalkBook | null {
  const prose = args.pages.map((p) => p.content ?? "").join("\n");
  const hits = books.filter((b) => b.theme === args.theme && b.background === args.background)
    .filter((b) => talkQuotesAllIn(b, prose));
  return hits.length === 1 ? hits[0] : null;
}
