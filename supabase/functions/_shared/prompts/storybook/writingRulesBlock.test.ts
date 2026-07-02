import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWritingRulesBlock } from "./writingRulesBlock.ts";

test("v2=true면 문체 다양성 블록 포함", () => {
  const out = buildWritingRulesBlock({ level: "strong", bookLanguage: "ko", v2: true });
  assert.match(out, /종결어미/);
  assert.match(out, /감각 depth|1소재/);
});
test("v2 미지정/false면 미포함 (OFF byte-동일 방향)", () => {
  const off = buildWritingRulesBlock({ level: "strong", bookLanguage: "ko" });
  assert.doesNotMatch(off, /문장 리듬·문체 다양성/);
  // v2:false와 인자 생략이 동일 문자열
  assert.equal(off, buildWritingRulesBlock({ level: "strong", bookLanguage: "ko", v2: false }));
});
