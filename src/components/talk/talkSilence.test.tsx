import { test, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
/** 부록 `appendixSilence.test.tsx`와 같은 계약 — 토론 종이는 손대기 전에 움직이지도 말하지도 않는다. */
const DIR = "src/components/talk";
const BANNED = [/autoPlay/, /auto:\s*true/, /animate-(pulse|bounce|twinkle|bob|wiggle)/, /setInterval/, /animate-pop[^\s"']*\s*["']?\s*\}/];
test("토론 소스에 자동재생·맥동·낱말 등장 흔적 0", () => {
  for (const name of readdirSync(DIR)) {
    if (!/\.tsx?$/.test(name) || name.includes(".test.")) continue;
    const text = readFileSync(join(DIR, name), "utf8");
    for (const re of BANNED) expect(text, `${name}: ${re}`).not.toMatch(re);
  }
});
test("질문 말풍선에 글자 단위 span 등장(낱말 차르륵) 없음", () => {
  const text = readFileSync(join(DIR, "TalkPage.tsx"), "utf8");
  expect(text).not.toMatch(/split\(\/\\s/);
});
