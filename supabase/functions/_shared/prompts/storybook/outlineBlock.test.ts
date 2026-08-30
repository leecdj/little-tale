import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOutlineSection, buildFactPackSection } from "./outlineBlock.ts";
import { anchorsFor } from "../../pipeline/storyStructure.ts";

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

const FP = {
  protagonistGoal: "a", dream: "b", keyLocations: [], keyCharacters: [],
  conflictSeed: "c", childPreferences: { likes: [], dislikes: [] }, mustInclude: [],
  storySpine: {
    goal: "엄마를 웃게", setup: "작은 집", incitingIncident: "노래하는 포도 발견",
    conflict: "가족과의 거리감", attempts: ["노래", "용기"], climax: "가족을 다시 모음",
    payoff: "함께 웃음", coda: "포근한 밤",
  },
  childElements: ["포도", "요정"], protagonistPersonality: "용감하고 다정함",
} as never;

// 앵커 쪽 번호를 박지 않는다 — 등뼈가 그 장수의 앵커를 가리키는지가 계약이지, «p11»이 계약이 아니다.
test("buildFactPackSection v2: 등뼈+씨앗+성격 + climax/inciting이 그 장수의 앵커", () => {
  const out = buildFactPackSection({ factPack: FP, v2: true });
  const A = anchorsFor();
  assert.match(out, /STORY BACKBONE/);
  assert.match(out, new RegExp(`p${A.climax}[^\\n]*가족을 다시 모음`));
  assert.match(out, new RegExp(`p${A.inciting}[^\\n]*노래하는 포도 발견`));
  assert.match(out, /STORY SEEDS/);
  assert.match(out, /포도, 요정/);
  assert.match(out, /용감하고 다정함/);
});

test("buildFactPackSection OFF: 등뼈 미렌더 = byte-동일", () => {
  const off = buildFactPackSection({ factPack: FP });
  assert.doesNotMatch(off, /STORY BACKBONE|STORY SEEDS/);
  assert.equal(off, buildFactPackSection({ factPack: FP, v2: false }));
});
