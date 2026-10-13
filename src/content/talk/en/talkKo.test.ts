import test from "node:test";
import assert from "node:assert/strict";
import { TALK_BOOKS_EN } from "./index.ts";
import { TALK_EN_KO, FOLLOW_WHEN_KO } from "./ko.ts";

const txt = (l: ReadonlyArray<string | { q: string }>) => l.map((p) => (typeof p === "string" ? p : p.q)).join("");

test("영어 대화 카드의 질문·안내·다음 질문은 모두 한국어 뜻이 있다", () => {
  const missing = new Set<string>();
  for (const b of TALK_BOOKS_EN) for (const it of b.items) {
    for (const l of it.ask) if (!TALK_EN_KO[txt(l)]) missing.add(txt(l));
    for (const t of [it.help.learn, it.help.why]) if (!TALK_EN_KO[t]) missing.add(t);
    for (const f of it.follow) {
      if (!TALK_EN_KO[f.say]) missing.add(f.say);
      if (!FOLLOW_WHEN_KO[f.when]) missing.add(f.when);
    }
  }
  assert.deepEqual([...missing], [], "ko.ts에 한 줄 더하세요");
});
