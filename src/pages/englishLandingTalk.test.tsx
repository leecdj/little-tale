import { test, expect } from "vitest";
import { L10_COPY } from "./EnglishLanding";
import { TALK_BOOKS_EN } from "@/content/talk/en";

/** 랜딩 대화 카드·주제별 질문은 지어낸 문장이 아니라 실제 영어 대화 카드(`content/talk/en`)에 있는 문장이어야 한다. */
const allAsk = new Set(TALK_BOOKS_EN.flatMap((b) => b.items.flatMap((it) => it.ask.map((l) => l.map((p) => (typeof p === "string" ? p : p.q)).join("")))));
const allSay = TALK_BOOKS_EN.flatMap((b) => b.items.flatMap((it) => it.say.map((l) => l.map((p) => (typeof p === "string" ? p : p.q)).join("").replace(/\{주인공\}/g, "Milly"))));

test("주제별 질문 여섯은 실제 카드에 있다", () => {
  for (const x of L10_COPY.themeQs) for (const q of x.q) expect(allAsk.has(q), `${x.t}: ${q}`).toBe(true);
});
