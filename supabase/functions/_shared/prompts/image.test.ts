import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCoverImagePrompt, buildPageImagePrompt, buildSceneBlock, buildCameraBlock, buildLightBlock, buildImaginationBlock, buildCritterBlock, buildScaleBlock, buildInnerVisionBlock, buildMomentBlock, buildContinuityBlock } from "./image.ts";
import { sceneColumnsFor } from "./companionSceneColumns.ts";
import type { ImageStoryBible } from "../types.ts";
// 🔴 테스트가 장수를 **따라간다**(ADR-0047 Phase 2). 15를 박아 두면 컷오버 때 이 파일이
//    한꺼번에 붉어지고, 그때 «테스트를 고치는» 작업이 진짜 결함까지 덮는다.
import { STORYBOOK_PAGE_COUNT as N } from "../storyPageCount.ts";
import { PAGE_ANCHORS } from "../pipeline/storyStructure.ts";
import { pageWithRole } from "../pageMap10.ts";



/** 아크 앵커 셋(곤경·위기·절정) — 연출이 붙는 쪽. */
const A = PAGE_ANCHORS[N]!;
/** 앵커가 아닌 쪽 표본 — «여기엔 안 붙어야 한다»를 확인할 때 쓴다. */
const NON_ANCHOR = Array.from({ length: N }, (_, i) => i + 1)
  .filter((p) => p !== A.inciting && p !== A.darkest && p !== A.climax);
/** 역할로 짚는 쪽 — 앵커가 아닌 역할(이동 등)은 쪽 번호가 장수마다 다르다. */
const P = (re: RegExp) => pageWithRole(re, N);
/** 앵커도 역할도 아닌 «아무 쪽» — «여기엔 안 붙어야 한다» 검사용. */
const PLAIN = NON_ANCHOR[NON_ANCHOR.length - 1];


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

test("buildPageImagePrompt: setting 전달 시 WORLD 단일권위 앵커 주입", () => {
  const prompt = buildPageImagePrompt(
    character, 4, "Ruby at a busy playground.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure", setting: "숲속 시냇물" },
  );
  assert.match(prompt, /WORLD — SINGLE AUTHORITY/);
  assert.match(prompt, /숲속 시냇물/);
  assert.match(prompt, /IGNORE it and keep THIS world/i);
});

// ── [L2 2026-08-04] 세계는 고정, 장소는 이동 ──
test("무대 앵커가 세계는 잠그되 장소 이동은 허용한다", () => {
  const prompt = buildPageImagePrompt(
    character, 6, "", undefined, minimalBible,
    { attachedReferencePortrait: true, setting: "숲속 시냇물",
      sceneSpec: { cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
        action: "징검다리를 건넜어요.", crowd: "none", emotion: "joyful",
        scenery: "the far bank across the stream" } as never },
  );
  assert.match(prompt, /WITHIN this world the story MOVES/);
  assert.match(prompt, /even when it differs from earlier pages/);
  assert.match(prompt, /the far bank across the stream/, "그 쪽 무대가 프롬프트에 실려야 한다");
});

test("이동을 막던 옛 문구가 남아 있지 않다 — 무대 4단계의 선행 조건", () => {
  const prompt = buildPageImagePrompt(
    character, 6, "", undefined, minimalBible,
    { attachedReferencePortrait: true, setting: "숲속 시냇물" },
  );
  for (const banned of [
    "never relocate to an unrelated place",
    "within the story's setting",
    "(same setting)",
    "keep the same setting",
  ]) {
    assert.ok(!prompt.includes(banned), `이동 금지 문구가 남아 있다: ${banned}`);
  }
});

test("buildPageImagePrompt: setting 없으면 SETTING 블록 없음(회귀)", () => {
  const prompt = buildPageImagePrompt(
    character, 4, "Ruby scene.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.doesNotMatch(prompt, /WORLD — SINGLE AUTHORITY/);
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
  assert.match(prompt, /WORLD — SINGLE AUTHORITY/);
  assert.match(prompt, /숲속 시냇물/);
});

test("buildPageImagePrompt: helperAnchor+참조 → 사이드 락블록+2번째 이미지 노트+단일개체 가드", () => {
  const prompt = buildPageImagePrompt(
    character, 7, "별이 meets 아기토끼 by the stream.", undefined, minimalBible,
    { attachedReferencePortrait: true, theme: "adventure",
      helperAnchor: { name: "아기토끼", appearance: { hair: "creamy beige fur", eyes: "blue", face: "round", build: "chubby", outfit: "green scarf", accessories: "yellow flower", signature: "upright ears", fullDescription: "an upright-eared cream baby rabbit" } },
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

test("buildPageImagePrompt: sceneSpec와 setting 동시 전달 → SETTING 블록도 함께 방출(회귀 — 사라지면 안 됨)", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "curious" }],
    action: "별이가 마을을 둘러본다",
    crowd: "none",
    emotion: "curious",
  };
  const p = buildPageImagePrompt(character, 5, "이 산문은 나오면 안 됨", undefined, undefined, {
    sceneSpec: spec,
    setting: "마법의 숲 속 작은 마을",
  });
  assert.match(p, /WORLD — SINGLE AUTHORITY/, "sceneSpec 경로에서도 WORLD 단일권위 블록이 있어야 함");
  assert.match(p, /마법의 숲 속 작은 마을/, "setting 텍스트 본문 포함");
  assert.ok(p.includes("EXACTLY 1 CHARACTER"), "캐스트 블록도 여전히 방출");
});

test("buildSceneBlock: hero 참조 미첨부 시 hero도 helper/helpee처럼 bare로 강등(첨부 안 된 초상을 있다고 주장 금지)", () => {
  const spec = {
    cast: [
      { ref: "hero", name: "별이", expression: "worried" },
      { ref: "helper", name: "강아지", expression: "calm" },
    ],
    action: "별이가 강아지 옆에 앉아있다",
    crowd: "none",
    emotion: "calm",
  };
  const p = buildPageImagePrompt(character, 8, "산문 미방출", undefined, undefined, {
    sceneSpec: spec,
    // attachedReferencePortrait 미전달 → hero 미첨부. helper는 첨부됨.
    helperReferenceAttached: true,
  });
  assert.doesNotMatch(
    p,
    /main character — matches the \w+ attached reference portrait/,
    "hero 미첨부인데 attached 주장하면 안 됨",
  );
  assert.match(p, /별이 \(main character\)/, "hero는 bare 'main character'로 강등");
});

test("buildSceneBlock: hero 미첨부 + helper 첨부 → helper가 실제 FIRST 첨부 이미지(순번은 실제 첨부 순서를 따름)", () => {
  const spec = {
    cast: [
      { ref: "hero", name: "별이", expression: "worried" },
      { ref: "helper", name: "강아지", expression: "calm" },
    ],
    action: "별이가 강아지 옆에 앉아있다",
    crowd: "none",
    emotion: "calm",
  };
  const p = buildPageImagePrompt(character, 9, "산문 미방출", undefined, undefined, {
    sceneSpec: spec,
    helperReferenceAttached: true, // hero는 미첨부, helper만 첨부 → helper가 첨부 순서상 FIRST
  });
  assert.match(
    p,
    /강아지 \(side character — matches the FIRST attached reference portrait\)/,
    "hero가 없으면 helper가 실제 첨부 순서상 FIRST여야 함(SECOND로 하드코딩 금지)",
  );
});

// ── 파일럿 육안 게이트(2026-07-18) 회귀 가드 ──

test("buildSceneBlock: cast에 action이 있으면 SUBJECT LOCK 방출 — 주객전도(남의 사건을 주인공에게) 차단", () => {
  const spec = {
    cast: [
      { ref: "hero", name: "별이", expression: "surprised" },
      { ref: "helpee", name: "새 친구", expression: "scared",
        action: "the events in SCENE ACTION happen to THIS character (NOT to the main character)" },
    ],
    action: "정글짐 중간에서 친구 발이 미끄러졌어",
    crowd: "none",
    emotion: "surprised",
  } as const;
  const p = buildPageImagePrompt(
    { name: "별이", description: "a bunny" } as never, 11, "", undefined, minimalBible,
    { attachedReferencePortrait: true, sceneSpec: spec as never },
  );
  assert.match(p, /SUBJECT LOCK/, "주체 잠금 안내가 방출되어야 한다");
  assert.match(p, /happen to THIS character/, "cast 라인에 주체 지시가 실려야 한다");
  assert.match(p, /Never transfer another character's action/, "주인공 전가 금지 문구");
});

test("buildSceneBlock: cast에 action이 없으면 SUBJECT LOCK 미방출 — 기존 프롬프트 무변경(회귀 0)", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "별이가 논다", crowd: "none", emotion: "joyful",
  } as const;
  const p = buildPageImagePrompt(
    { name: "별이", description: "a bunny" } as never, 2, "", undefined, minimalBible,
    { attachedReferencePortrait: true, sceneSpec: spec as never },
  );
  assert.ok(!p.includes("SUBJECT LOCK"), "잠금 없는 페이지엔 블록이 붙지 않는다");
});

test("buildSceneBlock: crowd=none은 배경 인물 유형을 열거해 금지한다(한 줄 금지로는 실측 4건 위반)", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "별이가 놀이터에서 논다", place: "놀이터", crowd: "none", emotion: "joyful",
  } as const;
  const p = buildPageImagePrompt(
    { name: "별이", description: "a bunny" } as never, 5, "", undefined, minimalBible,
    { attachedReferencePortrait: true, sceneSpec: spec as never },
  );
  assert.match(p, /background children/, "배경 아이 금지 명시");
  assert.match(p, /deserted apart from the listed cast/, "붐비는 장소라도 캐스트만 남기고 비우라는 지시");
  // [2026-07-18 재렌더] crowd 강화 후 cast 부재 2/40 발생 → 배제 범위를 캐스트 밖으로 한정하고
  //   "빠뜨리지도 말라"는 양성 지시를 함께 건다(금지만 강하면 모델이 캐스트까지 지운다).
  assert.match(p, /Every character ON the list must still be drawn/, "캐스트 보존 명시");
  assert.match(p, /do NOT omit anyone on this list/, "누락 금지 양성 지시");
});

// ── [T7 이미지 결정론] FIXED SCENERY/PROPS 블록 ──

test("buildSceneBlock[T7]: scenery/props 부재 시 FIXED 블록 미방출 — 기존 프롬프트 무변경(회귀 0)", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "별이가 부엌에서 논다", place: "고소한 부엌", crowd: "none", emotion: "joyful",
  } as const;
  const p = buildPageImagePrompt(
    { name: "별이", description: "a bunny" } as never, 3, "", undefined, minimalBible,
    { attachedReferencePortrait: true, sceneSpec: spec as never },
  );
  assert.ok(!p.includes("FIXED SCENERY"), "scenery 없으면 블록 없음");
  assert.ok(!p.includes("FIXED PROPS"), "props 없으면 블록 없음");
});

test("buildSceneBlock[T7]: scenery/props 전달 시 고정 디자인 블록을 PLACE와 PAGE MOOD 사이에 방출", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "별이가 냉장고 앞에서 논다", place: "고소한 부엌", crowd: "none", emotion: "joyful",
    scenery: "a cozy home kitchen in soft morning daylight",
    props: [
      "the refrigerator — one tall mint-green refrigerator with rounded corners",
      "the tiger plush doll — orange fur with dark chocolate stripes",
    ],
  } as const;
  const p = buildPageImagePrompt(
    { name: "별이", description: "a bunny" } as never, 3, "", undefined, minimalBible,
    { attachedReferencePortrait: true, sceneSpec: spec as never },
  );
  assert.match(p, /FIXED SCENERY[^\n]*a cozy home kitchen/, "scenery 한 줄 방출");
  assert.match(p, /FIXED PROPS/, "props 블록 방출");
  assert.match(p, /1\. the refrigerator — one tall mint-green refrigerator/, "번호 목록 1");
  assert.match(p, /2\. the tiger plush doll/, "번호 목록 2");
  assert.match(p, /Do NOT redesign, recolor, resize, or restyle/, "재창작 금지 지시");
  const placeIdx = p.indexOf("PLACE:"), fixedIdx = p.indexOf("FIXED SCENERY"), moodIdx = p.indexOf("PAGE MOOD");
  assert.ok(placeIdx < fixedIdx && fixedIdx < moodIdx, "블록 순서: PLACE → FIXED → PAGE MOOD");
});

test("buildSceneBlock[T7]: 공백뿐인 scenery·props 멤버는 방어적으로 걸러진다", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "joyful" }],
    action: "논다", crowd: "none", emotion: "joyful",
    scenery: "   ", props: ["  ", "the oven — a built-in oven"],
  } as const;
  const p = buildPageImagePrompt(
    { name: "별이", description: "a bunny" } as never, 3, "", undefined, minimalBible,
    { attachedReferencePortrait: true, sceneSpec: spec as never },
  );
  assert.ok(!p.includes("FIXED SCENERY"), "공백 scenery는 방출하지 않는다");
  assert.match(p, /1\. the oven — a built-in oven/, "유효 멤버만 번호를 받는다");
});

// ── [S3 2026-08-04] 샷 필드 ──
const SHOT_BASE = {
  cast: [{ ref: "hero", name: "별이", expression: "determined" }],
  action: "별이는 풀밭 앞에 쪼그려 앉았어요.",
  place: "시냇가", crowd: "none", emotion: "determined",
};

test("샷이 없으면 CAMERA 블록이 안 실린다 — 미저작 경로 무회귀", () => {
  const out = buildSceneBlock(SHOT_BASE);
  assert.doesNotMatch(out, /CAMERA/);
  assert.match(out, /face must stay\s*\nclearly visible/, "기존 표정 계약은 그대로");
});

test("샷이 있으면 '카메라만 움직인다'를 못 박는다 — 없으면 모델이 화풍까지 흔든다", () => {
  const out = buildSceneBlock({ ...SHOT_BASE, shot: "close" });
  assert.match(out, /CAMERA — THIS PAGE ONLY/);
  assert.match(out, /Only the camera changes/);
  assert.match(out, /art style, character design, palette, and setting stay EXACTLY the same/);
});

test("원경은 얼굴 대신 실루엣으로 감정을 낸다 — 얼굴 지시와 카메라가 싸우면 안 된다", () => {
  const out = buildSceneBlock({ ...SHOT_BASE, shot: "establishing" });
  assert.match(out, /SILHOUETTE and POSTURE/);
  assert.doesNotMatch(out, /face must stay/, "원경에서 '얼굴이 또렷해야 한다'는 카메라 지시와 충돌한다");
  assert.match(out, /20% of the frame height/);
});

test("사물샷 — 인물 0명이 정상이고, 명단 참조 문구가 사라진다", () => {
  const out = buildSceneBlock({ ...SHOT_BASE, cast: [], shot: "object" });
  assert.match(out, /SCENE CAST — NO CHARACTERS/);
  assert.doesNotMatch(out, /every numbered character MUST be visible/, "명단이 비었는데 '모두 그려라'는 모순");
  assert.doesNotMatch(out, /face must stay/);
  /* 🔴 「animals」를 통째로 막던 문구였다 — 그러면 같은 프롬프트의 HIDDEN FRIEND(「EVERY PAGE …
     place ○○」)와 싸운다(2026-09-02 실측: 곁가지가 이겼다). 사람·이야기 인물만 막는 쪽으로 좁혔고,
     그 문구는 CAMERA·SCENE CAST·CROWD 세 자리가 **같은 상수**를 쓴다(문자열 동일성). */
  assert.match(out, /NO people and none of the story's characters appear/);
  assert.match(out, /hidden background creature may still be tucked at an edge/);
  assert.doesNotMatch(out, /no animal|no creature/i, "「생물 금지」가 남으면 숨은 친구와 싸운다");
});

test("알 수 없는 샷 값은 CAMERA 블록을 만들지 않는다 — 조용히 이상한 문장을 넣지 않는다", () => {
  assert.equal(buildCameraBlock("zoom"), "");
  assert.equal(buildCameraBlock(undefined), "");
});

// ── 빛·상상 (2026-08-05) ──
// 실측: 15장에서 실제로 변하는 축이 감정 12·소품 11·카메라 5·장소 4인데 **빛은 1**이었다.
// storyBible 경로는 조명을 아예 안 줘서 모델 기본값(황금시간대)으로 15장이 통일됐다.
test("LIGHT — 15쪽 전부 빛이 있고 하루가 앞으로 간다", () => {
  const lines = Array.from({ length: N }, (_, i) => buildLightBlock(i + 1));
  assert.equal(lines.filter(Boolean).length, N, "빛 미지정 쪽이 있다");
  assert.match(lines[0], /morning/, "p1은 아침");
  assert.match(lines[N - 1], /evening|twilight/, "마지막 쪽은 저녁");
  // 같은 문장이 세 쪽 연속이면 시간이 멈춘 것으로 읽힌다.
  let run = 1;
  for (let i = 1; i < lines.length; i++) {
    run = lines[i] === lines[i - 1] ? run + 1 : 1;
    assert.ok(run <= 2, `p${i + 1}에서 빛이 3쪽 연속 같다`);
  }
  assert.equal(buildLightBlock(undefined), "", "쪽 없으면 현행(빈 문자열)");
});

/**
 * 기본 곡선은 "아침에 시작하는 하루"다. 밤에 시작하는 이야기에 그걸 얹으면 그림이 글과 싸운다 —
 * 가족 시드0은 "거실에 저녁빛이 길게 들어왔어요", 시드3은 "창밖 별들이 유난히 초롱초롱했어요"로 연다.
 * 전수 대조로 확인된 어긋남 = 그 4경로뿐이고, 나머지 44경로는 기본 곡선이 맞다(2026-08-05).
 */
test("LIGHT — 밤에 시작하는 이야기는 아침이라고 말하지 않는다", () => {
  for (const seed of [0, 3]) for (const br of [0, 1]) {
    const p1 = buildLightBlock(1, "family", seed);
    assert.doesNotMatch(p1, /morning/, `family s${seed} p1이 아침이라고 말한다`);
    assert.match(p1, /evening|night/, `family s${seed} p1은 저녁이거나 밤이어야 한다`);
    // 곡선을 갈아 끼워도 15쪽 전부 채워져야 한다 — 중간이 비면 그 쪽만 다른 하루가 된다.
    for (let p = 1; p <= N; p++) {
      assert.ok(buildLightBlock(p, "family", seed), `family s${seed} p${p} 빛 없음`);
    }
    assert.match(buildLightBlock(N, "family", seed), /night/, `family s${seed} 마지막 쪽은 밤`);
  }
  // 오후에 여는 이야기도 아침이라고 말하면 안 된다 — "놀이터에 오후 햇살이 내려앉았어요".
  for (const [theme, seed] of [["friendship", 0], ["growth", 2]] as const) {
    assert.match(buildLightBlock(1, theme, seed), /afternoon/, `${theme} s${seed} p1은 오후`);
    assert.match(buildLightBlock(N, theme, seed), /evening|twilight/, `${theme} s${seed} 마지막 쪽은 저녁`);
    for (let p = 1; p <= N; p++) assert.ok(buildLightBlock(p, theme, seed), `${theme} s${seed} p${p} 빛 없음`);
  }
  // 나머지는 손대지 않는다 — 기본 곡선과 완전히 같아야 한다(무회귀).
  const OVERRIDDEN = new Set(["family:s0", "family:s3", "friendship:s0", "growth:s2"]);
  for (const theme of ["nature", "adventure", "magic", "growth", "friendship", "family"]) {
    for (let seed = 0; seed < 4; seed++) {
      if (OVERRIDDEN.has(`${theme}:s${seed}`)) continue;
      for (let p = 1; p <= N; p++) {
        assert.equal(buildLightBlock(p, theme, seed), buildLightBlock(p), `${theme} s${seed} p${p} 회귀`);
      }
    }
  }
});

test("IMAGINED — 상상 쪽은 p6 하나뿐이고, 본문에 나온 것만 그린다", () => {
  assert.ok(buildImaginationBlock(6), "p6(이동)에 상상 블록");
  for (const p of [1, 5, 7, A.climax, N]) assert.equal(buildImaginationBlock(p), "", `p${p}엔 없어야 한다`);
  const b = buildImaginationBlock(6);
  assert.match(b, /translucent|transparent/, "환상은 반투명");
  assert.match(b, /copy them exactly, add nothing/, "본문 밖을 지어내지 않는다 — 그림≠본문 방지");
  // 2026-08-05 실측: 옛 문구 "like a thought made visible"이 **생각 풍선**을 불렀다(전역 가드가
  // 금지한 것). 부정으로 막는 대신 형태를 긍정으로 못박는다 — 테두리 없이 공중에 떠 있다.
  assert.match(b, /hanging free in the air/, "형태를 긍정으로 지정해야 풍선이 안 생긴다");
  assert.doesNotMatch(b, /thought made visible/, "'생각'이라는 말이 풍선을 부른다");
  // 본문이 사물을 안 꼽으면 지어내지 말고 그냥 그리라는 탈출구가 있어야 한다.
  assert.match(b, /draw no daydream at all/, "지어내기의 대안이 없으면 모델은 지어낸다");
});

// ── 곁가지 생물 (2026-08-05) — V1 ──
// 실내는 무대·빛·카메라를 다 고쳐도 조용하다(성장은 위기 4개가 전부 내면 상태).
// 사건과 무관하게 살아 있는 것을 배경에 둬서 "찾는 재미"를 만든다.
test("HIDDEN FRIEND — 곁가지 생물은 배경이지 배역이 아니다", () => {
  const b = buildCritterBlock("a small grey mouse peeking out from between the books");
  assert.match(b, /never helps, never blocks/, "사건에 관여하면 조연이 된다 — 그림≠본문");
  assert.match(b, /every page/, "15장 내내 같은 존재");
  assert.match(b, /has to look for it/, "찾는 재미가 목적");
  assert.equal(buildCritterBlock(undefined), "", "없으면 현행(빈 문자열)");
});

// ── G1·G2·G3 (2026-08-05) ──
// 성장은 위기 4개가 전부 내면 상태라 그림이 조용했다(다른 테마는 4/4가 몸으로 일어나는 사건).
// 위기를 바꾸는 대신 **내면을 보이게** 만든다 — 그게 이 테마의 정체성이다.
test("SCALE — 곤경·위기는 작게, 절정은 크게", () => {
  assert.match(buildScaleBlock(A.inciting), /small against/);
  assert.match(buildScaleBlock(A.darkest), /smallest in the whole book/);
  assert.match(buildScaleBlock(A.climax), /fills the frame/);
  for (const p of NON_ANCHOR) assert.equal(buildScaleBlock(p), "", `p${p}엔 없어야 한다`);
  assert.match(buildScaleBlock(A.climax), /not the camera distance/, "카메라와 다른 축임을 못박는다");
});

test("FEELING MADE VISIBLE — 성장 8권에 저작돼 있고, 다른 테마는 현행", () => {
  // 성장 8경로 전부 최소 한 쪽은 외화가 있다(절정 p11).
  for (let seed = 0; seed < 4; seed++) for (const br of [0, 1]) {
    assert.ok(buildInnerVisionBlock("growth", seed, br, A.climax), `growth s${seed}${br ? "B" : "A"} 절정 외화 없음`);
  }
  // 내면이 위기인 시드(도서관·무대)는 곤경·위기 쪽도 있다.
  for (const seed of [0, 1]) for (const br of [0, 1]) {
    assert.ok(buildInnerVisionBlock("growth", seed, br, A.inciting), `growth s${seed} 곤경`);
    assert.ok(buildInnerVisionBlock("growth", seed, br, A.darkest), `growth s${seed} 위기`);
  }
  // 다른 테마는 안 건드린다 — 위기가 이미 몸으로 일어난다.
  for (const theme of ["nature", "adventure", "magic", "family", "friendship"]) {
    assert.equal(buildInnerVisionBlock(theme, 0, 0, A.inciting), "", `${theme}은 대상이 아니다`);
  }
  assert.equal(buildInnerVisionBlock(undefined, undefined, undefined, undefined), "");
  assert.match(buildInnerVisionBlock("growth", 0, 0, A.inciting), /translucent/, "감정은 반투명 — 진짜와 구분");
});

/**
 * 무문자 계약은 부정으로만 걸려 있다(NO_TEXT_BLOCK = "no letters, no words").
 * 그런데 저작 지시문이 긍정으로 "the letters lift off the page"라고 말하면 **긍정이 이긴다** —
 * 2026-08-05 growth s0A p4 실렌더에 알파벳 O·D·Y·R·B가 그대로 그려졌다.
 * 부정 가드는 긍정 지시를 막지 못하므로, 저작 쪽에서 글자·문자 물체를 **지목 자체를 막는다.**
 * 대상 = 우리가 손으로 쓴 지시문(금지 문구인 NO_TEXT_BLOCK 자체는 대상 아님).
 */
const TEXT_OBJECT = /\b(letters?|words?|writing|written|handwritten|text|alphabet|handwriting|signs?|labels?|posters?)\b/i;

test("저작 지시문은 글자를 그리라고 말할 수 없다 — 부정 가드가 긍정 지시를 못 이긴다", () => {
  const offenders: string[] = [];
  const check = (where: string, s: string) => {
    const hit = s.match(TEXT_OBJECT);
    if (hit) offenders.push(`${where}: "${hit[0]}" — ${s.slice(0, 80)}`);
  };
  for (const theme of ["growth", "nature", "adventure", "magic", "family", "friendship"]) {
    for (let seed = 0; seed < 4; seed++) for (const br of [0, 1]) {
      const path = `${theme} s${seed}${br ? "B" : "A"}`;
      // 외화 지시문 — 블록 골격(translucent 등)이 아니라 저작한 한 줄만 본다.
      for (let page = 1; page <= N; page++) {
        const vision = buildInnerVisionBlock(theme, seed, br, page);
        if (vision) check(`${path} p${page} 외화`, vision.split("\n")[3] ?? "");
      }
      // 무대·소품 저작 — 무대 4단계가 계속 들어오는 중이라 여기가 다음 유입 경로다.
      const cols = sceneColumnsFor(theme, seed, br);
      for (const [page, row] of Object.entries(cols ?? {})) {
        if (row?.scenery) check(`${path} p${page} 무대`, row.scenery);
        for (const prop of row?.props ?? []) check(`${path} p${page} 소품`, prop);
        /* 🔴 [2026-09-02] `focus`(사물 샷이 담는 것)도 **저작문**이고 프롬프트에 그대로 실린다.
           신설 필드라 이 게이트가 안 보고 있었다 — 실제로 「no letters anywhere」·「handwritten
           lines」가 새로 들어왔고, 부정형이든 아니든 모델은 명사를 붙잡는다. 저작 경로가 늘면
           게이트의 «보는 목록»도 같이 늘려야 한다(안 그러면 게이트가 조용히 반쪽이 된다). */
        if (row?.focus) check(`${path} p${page} 사물`, row.focus);
      }
    }
  }
  assert.deepEqual(offenders, [], `글자를 그리라고 지시하는 저작문:\n${offenders.join("\n")}`);
});

/**
 * 2026-08-05 전수 저작 완료 — 48/48 경로가 무대를 4단계 이상 갖는다.
 * 이 가드가 없으면 조용히 되돌아간다: 무대는 한 문자열로 뭉뚱그리기 쉽고, 그렇게 되면
 * 그림이 산문과 어긋난다(가족 s0은 창고 장면을 12쪽 내내 "거실"로 그리고 있었다).
 * 하한선이지 목표가 아니다 — 실제 저작은 경로당 4~10단계다.
 *
 * 🔴 [10장 2026-09-01] **하한선은 장수에 딸린다.** 15장 밴드는 넷이지만
 * (출발 p1-5 · 이동 p6-7 · 본무대 p8-12 · 마무리 p13-15) 10장이 읽는 15장 쪽은
 * `PAGE_10_FROM_15`(2·3·4·5·7·8·9·10·11·12)라 **마무리 밴드가 10장 책엔 없다** — 셋이 하한이다.
 * 산문도 그렇게 저작돼 있다(p10 산문 48권 중 작별 표지만 있는 권 **0**, 36권이 보상 표지).
 * 이 사실이 안 적혀 있어서 예행에서 「24권이 3단계로 끝난다」는 **없는 결함**을 쫓았다.
 */
test("무대 단계 — 48경로 전부, 그리고 출발·본무대·마무리가 서로 다르다", () => {
  const thin: string[] = [];
  for (const theme of ["growth", "nature", "adventure", "magic", "family", "friendship"]) {
    for (let seed = 0; seed < 4; seed++) for (const br of [0, 1]) {
      const path = `${theme} s${seed}${br ? "B" : "A"}`;
      const cols = sceneColumnsFor(theme, seed, br);
      assert.ok(cols, `${path} 무대 테이블 없음`);
      const byPage: (string | undefined)[] = [];
      for (let p = 1; p <= N; p++) byPage.push(cols?.[p]?.scenery);
      assert.equal(byPage.filter(Boolean).length, N, `${path} 무대 미지정 쪽이 있다`);
      /* 🔴 [10장 2026-09-01] 기대치는 **장수에 딸린 것**이다. 15장 밴드는 넷이지만
         (출발 p1-5 · 이동 p6-7 · 본무대 p8-12 · 마무리 p13-15), 10장이 읽는 15장 쪽은
         `PAGE_10_FROM_15`(2·3·4·5·7·8·9·10·11·12)라 **마무리 밴드가 10장 책엔 없다** — 셋이 맞다.
         산문도 그렇게 저작돼 있다: p10 산문 48권 중 작별 표지(잘 자·침대·집으로)만 있는 권은 **0**이고
         36권이 보상 표지(해냈다·찾았다·씌워)다. 마지막 쪽은 «상을 받은 자리»에서 끝난다.
         ⚠️ 4를 그대로 두면 「24권이 3단계로 끝난다」는 **없는 결함**을 쫓게 된다(2026-09-01에 그랬다). */
      const wantStages = N === 15 ? 4 : 3;
      const stages = new Set(byPage);
      if (stages.size < wantStages) thin.push(`${path}: ${stages.size}단계 (${wantStages} 기대)`);
      // 출발(p1)과 위기(p9)가 같은 무대면 이야기가 한 자리에 멈춰 있는 것이다.
      // p15는 검사하지 않는다 — **제자리로 돌아오는 것이 이 책들의 형태**이고(가족 s3은 침실 하나로
      // 열고 닫는다), 그 쪽의 변화는 무대가 아니라 빛 곡선이 진다.
      // ⚠️ 이 검사는 `companionSceneColumns`(48권 × 쪽 무대 콘텐츠)에 걸려 있다.
      // 그 표는 **Phase 3에서 10장으로 재정렬**되므로(계획서 «무대 컬럼 48벌»), 컷오버 전
      // N=10 예행에서는 붉어지는 것이 정상이다 — 테스트를 약하게 만들지 않고 그대로 둔다.
      assert.notEqual(byPage[0], byPage[A.darkest - 1], `${path}: 출발과 위기가 같은 무대`);
    }
  }
  assert.deepEqual(thin, [], `무대가 4단계 미만인 경로:\n${thin.join("\n")}`);
});

// ── [B 이식 2026-08-22] 사건의 어느 순간을 그리나 ──
test("buildMomentBlock: 곤경·위기·절정에만 순간을 못 박는다", () => {
  for (const page of [A.inciting, A.darkest, A.climax]) {
    assert.match(buildMomentBlock(page), /MOMENT — WHICH INSTANT OF THIS PAGE/, `p${page} 순간 블록 누락`);
  }
  // 나머지 쪽은 감정·산문으로 충분하다 — 전 쪽에 순간을 못 박으면 지시끼리 싸운다.
  for (const page of NON_ANCHOR) {
    assert.equal(buildMomentBlock(page), "", `p${page}에 순간 블록이 붙었다`);
  }
  assert.equal(buildMomentBlock(undefined), "");
});

test("buildPageImagePrompt: 위기 쪽 프롬프트에 순간 지시가 실린다 — 사건이 끝난 뒤 그림 방지", () => {
  const spec = {
    cast: [
      { ref: "hero", name: "별이", expression: "worried" },
      { ref: "helper", name: "강아지", expression: "alarmed, eyes wide at the danger", action: "presses close to the main character, turned toward the danger" },
    ],
    action: "별이가 미끄러지는 친구를 붙잡는다", place: "놀이터", crowd: "none", emotion: "excited",
  };
  const p9 = buildPageImagePrompt(character, A.darkest, "산문", undefined, undefined, { sceneSpec: spec });
  assert.match(p9, /PEAK of the danger/);
  assert.match(p9, /alarmed, eyes wide at the danger/, "조력자 표정이 프롬프트에 실린다");
  assert.match(p9, /presses close to the main character/, "조력자 동작이 프롬프트에 실린다");
  const pPlain = buildPageImagePrompt(character, PLAIN, "산문", undefined, undefined, { sceneSpec: spec });
  assert.doesNotMatch(pPlain, /WHICH INSTANT OF THIS PAGE/, "앵커가 아닌 쪽엔 순간 블록 없음");
});

// ── [R2 2026-08-22] 이 쪽의 새 것 ──
test("buildContinuityBlock: 앞 쪽이 있을 때만 방출된다", () => {
  assert.equal(buildContinuityBlock(undefined), "");
  assert.equal(buildContinuityBlock("   "), "");
  const b = buildContinuityBlock("별이가 그네를 타며 놀았어요.");
  assert.match(b, /WHAT IS NEW ON THIS PAGE/);
  assert.match(b, /별이가 그네를 타며 놀았어요\./);
  assert.match(b, /show its SOURCE in the frame/, "소리·목소리의 출처를 세우라는 줄");
});

test("buildPageImagePrompt: 앞 쪽 본문이 실리면 «새 것» 지시가 프롬프트에 들어간다", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "eyes squeezed into happy crescents, mouth wide open mid-laugh" }],
    action: "그때 부엌 창에서 목소리가 들렸어요.", place: "마당 그네", crowd: "none", emotion: "joyful",
    prevAction: "별이는 그네를 타며 흔들흔들 놀았어요.",
  };
  const p = buildPageImagePrompt(character, 2, "산문", undefined, undefined, { sceneSpec: spec });
  assert.match(p, /The page before this one showed: 별이는 그네를 타며/);
  assert.match(p, /Do not repeat the previous page's composition/);
  // prevAction이 없으면 블록도 없다 — p1·티저 무회귀
  const { prevAction: _drop, ...noPrev } = spec;
  assert.doesNotMatch(buildPageImagePrompt(character, 1, "산문", undefined, undefined, { sceneSpec: noPrev }),
    /WHAT IS NEW ON THIS PAGE/);
});

test("buildSceneBlock: 조역이 있으면 별도 칸에 서고, 군중 금지에서 면제된다", () => {
  const spec = {
    cast: [
      { ref: "hero", name: "별이", expression: "eyes round and wide, mouth open in a gasp" },
      { ref: "helper", name: "강아지", expression: "alarmed, eyes wide at the danger" },
    ],
    action: "옆집 강아지 바둑이가 달려 나왔어요.", place: "마당 그네", crowd: "none", emotion: "surprised",
    extras: [{ name: "바둑이", look: "the neighbour's dog — brown-and-white patches, blue collar", action: "jumps up at the plate" }],
  };
  const p = buildPageImagePrompt(character, 9, "산문", undefined, undefined, { sceneSpec: spec });
  assert.match(p, /ALSO IN THIS SCENE — NAMED BY THE STORY/);
  assert.match(p, /바둑이 — the neighbour's dog/);
  assert.match(p, /jumps up at the plate/);
  // 군중 금지가 조역까지 금지하면 안 된다 — 그 문장이 두 목록을 함께 가리켜야 한다.
  assert.match(p, /beyond the SCENE CAST and the ALSO IN THIS SCENE list/);
  assert.match(p, /BOTH must appear in the frame/, "같은 종일 때 둘 다 그리라는 줄");
  assert.match(p, /Drawing one animal that mixes both designs is a failure/,
    "실측 실패(조력자 몸 + 조역 목줄로 합쳐짐)를 못 박는 줄");
  assert.match(p, /attached reference portraits belong ONLY to the SCENE CAST/,
    "초상은 캐스트 것 — 조역이 그 초상을 쓰면 안 된다");
  // 조역이 없으면 블록도 없고 군중 금지 문구도 원래대로다(무회귀).
  const { extras: _drop, ...noExtras } = spec;
  const q = buildPageImagePrompt(character, 9, "산문", undefined, undefined, { sceneSpec: noExtras });
  assert.doesNotMatch(q, /ALSO IN THIS SCENE/);
  assert.match(q, /beyond the SCENE CAST listed above/);
});

test("buildCameraBlock: 거리는 숫자로, 각도는 따로 실린다", () => {
  const close = buildCameraBlock("close");
  assert.match(close, /55–65% of the frame width/, "말이 아니라 숫자 — 릴스 파일럿 실측값");
  assert.match(close, /8% line/);
  assert.match(buildCameraBlock("medium"), /25% of the frame height/);
  assert.match(buildCameraBlock("establishing"), /20% of the frame height/);
  // 각도만 있어도 블록이 선다(거리 미지정 쪽 방어)
  assert.match(buildCameraBlock(undefined, "low"), /Camera BELOW eye level/);
  const both = buildCameraBlock("medium", "low");
  assert.match(both, /25% of the frame height/);
  assert.match(both, /Camera BELOW eye level/);
  assert.equal(buildCameraBlock(undefined, undefined), "");
});

test("카메라 블록: 15쪽 전부에 배치가 있고, 쪽마다 다르다", () => {
  const all = Array.from({ length: N }, (_, i) => buildCameraBlock("medium", undefined, i + 1));
  assert.equal(all.filter(Boolean).length, N, "배치가 빈 쪽이 있으면 그 쪽만 앞 쪽을 따라 그린다");
  const staging = all.map((b) => b.split("\n").find((l) => !/^=|^medium shot|^These proportions|^Never letterbox|^if the framing|^The art style|^Only the camera|^CAMERA/.test(l)));
  assert.equal(new Set(staging).size, N, "같은 배치 문장이 두 쪽에 쓰이면 두 쪽이 닮는다");
  assert.match(all[P(/이동/) - 1], /Stagger them in DEPTH/, "이동 쪽 = 깊이로 가른다(뒷모습은 모델이 거부 — 실측 2회)");
  assert.match(all[A.darkest - 1], /NEAREST the camera/, "위기 쪽 = 위협이 카메라에 제일 가깝다");
  assert.equal(buildCameraBlock(undefined, undefined, undefined), "");
  assert.equal(buildCameraBlock(undefined, undefined, N + 90), "");
});

test("buildSceneBlock: 배치가 카메라 블록 **안에** 실린다 — 따로 두면 뒤에서 묻힌다", () => {
  const spec = {
    cast: [{ ref: "hero", name: "별이", expression: "eyes wide" }],
    action: "장면", place: "마당", crowd: "none", emotion: "joyful", shot: "full",
  };
  const p = buildPageImagePrompt(character, P(/이동/), "산문", undefined, undefined, { sceneSpec: spec });
  assert.match(p, /CAMERA — THIS PAGE ONLY/);
  assert.match(p, /Stagger them in DEPTH/, "이동 쪽 배치가 카메라 블록에 들어온다");
  assert.doesNotMatch(p, /STAGING — WHERE THEY STAND IN THE FRAME/, "독립 블록은 걷어냈다");
  assert.match(p, /face must stay\nclearly visible/, "얼굴 규칙은 그대로 — 깊이로 가르므로 싸우지 않는다");
});
