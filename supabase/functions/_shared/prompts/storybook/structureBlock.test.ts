import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStructureBlock } from "./structureBlock.ts";

const base = {
  level: "strong" as const,
  theme: "family" as const,
  openingPatternsResolved: ["옛날 옛날에"],
  closingPatternsResolved: ["그렇게 오래오래"],
  characterNameSubjective: "별이가",
};

test("v2=true면 테마 관통·circle-back 블록 포함", () => {
  const out = buildStructureBlock({ ...base, v2: true });
  assert.match(out, /테마 관통|circle-back|되울리/);
});
test("v2 미지정/false면 미포함 (OFF byte-동일 방향)", () => {
  const off = buildStructureBlock(base);
  assert.doesNotMatch(off, /테마 관통 \+ 결말 여운/);
  assert.equal(off, buildStructureBlock({ ...base, v2: false }));
});
