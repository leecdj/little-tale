import { test } from "node:test";
import assert from "node:assert/strict";
import { checkTalkBook } from "./check_talk_content.ts";
import { MAGIC_TALK } from "../src/content/talk/magic.ts";
import { readFileSync } from "node:fs";
import type { TalkBook } from "../src/lib/talk/talkTypes.ts";

const s0A = MAGIC_TALK[0];
const prose = (JSON.parse(readFileSync("docs/content/book-prose-candidates/magic-s0A-10p.json", "utf8")).pages as string[]).join("\n");

test("기준형 s0A는 0 위반", () => { assert.deepEqual(checkTalkBook(s0A, prose), []); });
test("‘왜’·«»·9어절·ask 3줄·도움말 ‘요’ 종결을 잡는다", () => {
  const bad = structuredClone(s0A) as TalkBook;
  bad.items[0].ask = [["왜 그걸 골랐어?"], ["«이거» 하나 둘 셋 넷 다섯 여섯 일곱 어절이야"]];
  bad.items[0].help.why = "이렇게 하면 좋아요";
  const v = checkTalkBook(bad, prose);
  for (const key of ["왜", "«»", "8어절", "요 종결"]) assert.ok(v.some((m) => m.includes(key)), key + " 미탐지: " + v.join(" | "));
});
test("쪽 번호가 안 늘면 위반 · 인용문이 산문에 없으면 위반", () => {
  const bad = structuredClone(s0A) as TalkBook;
  bad.items[1].scene.page = 1;
  bad.items[0].say = [[{ q: "“없는 말”" }]];
  const v = checkTalkBook(bad, prose);
  assert.ok(v.some((m) => m.includes("쪽 순서")));
  assert.ok(v.some((m) => m.includes("인용문")));
});
