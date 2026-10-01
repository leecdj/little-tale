import type { TalkBook } from "./talkTypes.ts";
import { TALK_BOOKS } from "../../content/talk/index.ts";

const quotesOf = (b: TalkBook): string[] =>
  b.items.flatMap((it) => [...it.say, ...it.ask].flatMap((ln) => ln.filter((p): p is { q: string } => typeof p !== "string").map((p) => p.q)));

/** “ ” 안쪽만 비교 — 산문 쪽은 따옴표 모양이 다를 수 있다(저작 JSON은 “ ”, 렌더는 그대로). */
const core = (q: string) => q.replace(/[“”"]/g, "").trim();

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
    .filter((b) => quotesOf(b).every((q) => prose.includes(core(q))));
  return hits.length === 1 ? hits[0] : null;
}
