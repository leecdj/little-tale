import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOutlineSection } from "./outlineBlock.ts";

const outline = [
  { page: 1, phase: "A", beat: "도입", emotion: "peaceful", storyAct: 1, pageRole: "exposition", causalLink: "", thematicElement: "가족 아침" },
  { page: 15, phase: "D", beat: "절정", emotion: "brave", storyAct: 4, pageRole: "climax", causalLink: "용기를 냈기에", thematicElement: "가족 화해" },
] as never;

test("v2=true면 role/causal/theme 렌더", () => {
  const out = buildOutlineSection({ outline20: outline, v2: true });
  assert.match(out, /role:climax/);
  assert.match(out, /causal:용기를 냈기에/);
  assert.match(out, /theme:가족 화해/);
  assert.match(out, /STORY_GEN_V2/);
});
test("v2 미지정이면 미렌더 (OFF byte-동일 방향)", () => {
  const out = buildOutlineSection({ outline20: outline });
  assert.doesNotMatch(out, /role:|causal:|STORY_GEN_V2/);
  assert.equal(out, buildOutlineSection({ outline20: outline, v2: false }));
});
