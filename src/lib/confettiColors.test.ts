import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenColorList } from "./confettiColors.ts";

test("tokenColorList: 토큰 HSL raw값 → hsl() 문자열, 누락 토큰은 스킵", () => {
  const vars: Record<string, string> = {
    "--sky": "205 65% 78%",
    "--lilac": "265 45% 78%",
    "--peach": "18 85% 72%",
    "--mint": "155 35% 68%",
    "--primary": "12 80% 60%",
  };
  const colors = tokenColorList((n) => vars[n] ?? "");
  assert.deepEqual(colors, [
    "hsl(205 65% 78%)",
    "hsl(265 45% 78%)",
    "hsl(18 85% 72%)",
    "hsl(155 35% 68%)",
    "hsl(12 80% 60%)",
  ]);
  // 토큰 하나가 없어도(테마 개편 등) 깨지지 않고 나머지로 동작
  assert.equal(tokenColorList((n) => (n === "--sky" ? "205 65% 78%" : "")).length, 1);
});
