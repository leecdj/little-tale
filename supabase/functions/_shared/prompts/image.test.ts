import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCoverImagePrompt, buildPageImagePrompt } from "./image.ts";
import type { ImageStoryBible } from "../types.ts";

const minimalBible: ImageStoryBible = {
  characterName: "루비",
  traits: ["용감함"],
  ability: "",
  visualAnchor: {
    description: "A girl with orange dress and bow",
    signatureFeatures: ["orange bow", "orange dress"],
    artStyle: "3D Pixar-style children's illustration",
    selectedImageUrl: "https://example.com/portrait.png",
  },
  consistencyRules: ["Keep orange bow visible"],
};

const character = {
  name: "루비",
  description: "A brave girl",
  personality: "curious",
  dream: "",
};

test("buildPageImagePrompt: full-bleed 1:1 square layout contract", () => {
  const prompt = buildPageImagePrompt(
    character,
    1,
    "Ruby throws a balloon in a cozy living room.",
    undefined,
    minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /1:1 square/i);
  assert.match(prompt, /full-bleed/i);
  assert.match(prompt, /no vignette/i);
  assert.match(prompt, /Do NOT copy the portrait's plain white background/i);
});

test("buildCoverImagePrompt: full-bleed + no portrait white-background copy", () => {
  const prompt = buildCoverImagePrompt(
    character,
    "adventure",
    "루비의 모험",
    "Ruby on a hill at sunset.",
    minimalBible,
    { attachedReferencePortrait: true },
  );
  assert.match(prompt, /full-bleed 1:1 square/i);
  assert.match(prompt, /Do NOT copy the portrait's plain white background/i);
});

test("buildPageImagePrompt without bible: IMAGE_STYLE_TEMPLATE includes full-bleed", () => {
  const prompt = buildPageImagePrompt(
    character,
    2,
    "A forest path.",
    undefined,
    undefined,
    { theme: "nature" },
  );
  assert.match(prompt, /full-bleed/i);
  assert.match(prompt, /no vignette/i);
});

test("buildPageImagePrompt(useBible): ART STYLE이 medium 단일 권위임을 명시(SCENE의 타 medium 무시)", () => {
  const prompt = buildPageImagePrompt(
    character,
    3,
    "Ruby in a soft watercolor meadow.",
    undefined,
    minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /SINGLE authority/i);
});

test("buildPageImagePrompt(useBible): 표정을 감정에 맞춰 과감히 + 초상 무표정 복사 금지", () => {
  const prompt = buildPageImagePrompt(
    character,
    4,
    "Ruby feels worried near the stream.",
    undefined,
    minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /EXPRESSION/);
  assert.match(prompt, /do NOT copy the neutral expression/i);
});

test("buildPageImagePrompt: 주인공 얼굴 가림 방지 가드", () => {
  const prompt = buildPageImagePrompt(
    character,
    6,
    "Ruby carries a rabbit on her back.",
    undefined,
    minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /face must stay clearly visible/i);
});

test("buildPageImagePrompt: setting 전달 시 SETTING 단일권위 앵커 주입", () => {
  const prompt = buildPageImagePrompt(
    character, 4, "Ruby at a busy playground.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure", setting: "숲속 시냇물" },
  );
  assert.match(prompt, /SETTING — SINGLE AUTHORITY/);
  assert.match(prompt, /숲속 시냇물/);
  assert.match(prompt, /IGNORE it and keep THIS setting/i);
});

test("buildPageImagePrompt: setting 없으면 SETTING 블록 없음(회귀)", () => {
  const prompt = buildPageImagePrompt(
    character, 4, "Ruby scene.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.doesNotMatch(prompt, /SETTING — SINGLE AUTHORITY/);
});

test("buildPageImagePrompt: consistency 블록이 세팅 relocate 금지로 정정됨", () => {
  const prompt = buildPageImagePrompt(
    character, 1, "scene", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /within the fixed setting/i);
  assert.doesNotMatch(prompt, /Only change: pose, expression, and scene\/background/);
});

test("buildCoverImagePrompt: setting 전달 시 앵커 주입", () => {
  const prompt = buildCoverImagePrompt(
    character, "adventure", "루비", "Ruby on a hill.", minimalBible,
    { attachedReferencePortrait: true, setting: "숲속 시냇물" },
  );
  assert.match(prompt, /SETTING — SINGLE AUTHORITY/);
  assert.match(prompt, /숲속 시냇물/);
});

test("buildPageImagePrompt: helperAnchor+참조 → 사이드 락블록+2번째 이미지 노트+단일개체 가드", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "별이 meets 아기토끼 by the stream.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helperAnchor: { name: "아기토끼", appearance: { hair: "creamy beige fur", eyes: "blue", face: "round", build: "chubby", outfit: "green scarf", accessories: "yellow flower", signature: "lop ears", fullDescription: "a lop-eared cream baby rabbit" } },
      helperReferenceAttached: true },
  );
  assert.match(prompt, /SIDE CHARACTERS \(DO NOT CHANGE\)/);
  assert.match(prompt, /아기토끼/);
  assert.match(prompt, /second attached image/i);
  assert.match(prompt, /EXACTLY ONE/);
});

test("buildPageImagePrompt: helperAnchor 없으면 사이드 블록 없음(회귀)", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "별이 walks alone.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.doesNotMatch(prompt, /SIDE CHARACTERS \(DO NOT CHANGE\)/);
  assert.doesNotMatch(prompt, /second attached image/i);
});

test("buildPageImagePrompt: helpee — helper 참조와 동시면 THIRD, 단독이면 SECOND ordinal", () => {
  const both = buildPageImagePrompt(
    character, 16, "hero with both sides.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helperAnchor: { name: "강아지" }, helperReferenceAttached: true,
      helpeeAnchor: { name: "아기 토끼" }, helpeeReferenceAttached: true },
  );
  assert.match(both, /THIRD IMAGE\).*아기 토끼/s);
  assert.match(both, /SECOND IMAGE\).*강아지/s);
  const alone = buildPageImagePrompt(
    character, 5, "hero with helpee only.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helpeeAnchor: { name: "아기 토끼" }, helpeeReferenceAttached: true },
  );
  assert.match(alone, /SECOND IMAGE\).*아기 토끼/s);
});

test("buildPageImagePrompt: helperAnchor appearance 없이도(참조만) 노트+이름 락 방출", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "scene", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helperAnchor: { name: "아기토끼" }, helperReferenceAttached: true },
  );
  assert.match(prompt, /second attached image/i);
  assert.match(prompt, /아기토끼/);
});

test("buildPageImagePrompt: NO_TEXT_BLOCK은 sceneSpec 유무와 무관하게 항상 방출(전역 가드)", () => {
  const withoutSpec = buildPageImagePrompt(character, 3, "장면", undefined, undefined, {});
  assert.ok(withoutSpec.includes("NO TEXT IN IMAGE"), "spec 없어도 방출");
});

test("buildPageImagePrompt: sceneSpec → CAST MANIFEST 대체 + 산문 SCENE 미방출", () => {
  const spec = {
    cast: [
      { ref: "hero", name: "별이", expression: "worried" },
      { ref: "helper", name: "강아지", expression: "surprised" },
      { ref: "helpee", name: "새 친구", expression: "scared", action: "정글짐에서 발이 미끄러진다" },
    ],
    action: "친구의 발이 미끄러지고 별이가 손을 뻗는다",
    place: "놀이터", crowd: "none", emotion: "excited",
  };
  const p = buildPageImagePrompt(character, 11, "이 산문은 나오면 안 됨", undefined, undefined, {
    sceneSpec: spec, helperReferenceAttached: true, helpeeReferenceAttached: true,
  });
  assert.ok(p.includes("EXACTLY 3 CHARACTERS"), "캐스트 수 명시");
  assert.ok(p.includes("새 친구"), "helpee 등재");
  assert.ok(p.includes("BACKGROUND CROWD: NONE"), "군중 기본 무인");
  assert.ok(!p.includes("이 산문은 나오면 안 됨"), "beat 산문 미방출");
});
