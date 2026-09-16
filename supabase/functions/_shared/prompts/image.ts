/**
 * 이미지 생성 프롬프트 모듈
 * Story Bible 시스템 - 캐릭터 일관성을 위한 Visual Anchor
 */

import { STYLE_KIT, THEME_CONFIG } from "../constants.ts";
import type { MainCharacter, StoryTheme, ImageStoryBible } from "../types.ts";
import { buildWorldBuildingPromptBlock } from "../worldBuilding.ts";
import { buildPageLockSection } from "./pageLockSection.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { arcRoleOfPage, type ArcRole } from "../pipeline/storyStructure.ts";
import { createSideCharacter, buildSideCharacterLockBlocks } from "../pipeline/sideCharacterRegistry.ts";
import type { PortraitAppearance } from "../pipelineTypes.ts";

/** Story Bible이 있을 때는 워터컬러 STYLE_KIT과 캐릭터 화풍(3D/애니/크레용)이 충돌하지 않게 안전·구도만 유지 */
/**
 * 🔴 [사물 샷 2026-09-02 · 검수 3차] 이 블록의 「Consistent character design with the reference —
 * same face, colors, outfit, proportions」는 인물이 없는 쪽에서 **인물을 부른다.**
 * 「인물을 비운다」가 흩어져 있던 자리는 여섯이 아니라 **열하나**였다(cast·extras·props·SCENE CAST·
 * CROWD·캐릭터 블록·CHARACTER LOCK·REFERENCE PORTRAIT·일관성 규칙·이 블록·맨 끝 CRITICAL 문단).
 * 한 자리씩 고치면 나머지가 이긴다 — 사물 샷 «전체 프롬프트»를 한 벌로 갈라 둔다.
 */
const OBJECT_SHOT_SAFETY_LINE =
  "- The reference portrait is a STYLE sample only — match its rendering, not its creature";
const PAGE_ILLUSTRATION_SAFETY_BLOCK = `
Layout & safety (always):
- Safe and appropriate for children ages 4-10
- 1:1 square format — the scene MUST fill the entire canvas edge-to-edge; background extends to all four corners
- Full-bleed children's storybook illustration (NOT a sticker, NOT a polaroid, NOT a portrait on white)
- No vignette, no feathered fade to white, no oval mask, no empty white margins or corner padding
- Consistent character design with the reference — same face, colors, outfit, proportions
- Any title, UI, or watermark is added outside the image

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

- ${STYLE_KIT.negative}
`.trim();

// ============================================================
// 이미지 스타일 템플릿
// ============================================================

/**
 * 기본 이미지 스타일 템플릿 - STYLE_KIT과 통합
 */
export const IMAGE_STYLE_TEMPLATE = `
Style: ${STYLE_KIT.base}
Palette: ${STYLE_KIT.palette}
Lighting: ${STYLE_KIT.lighting}
Composition: ${STYLE_KIT.composition}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

Negative prompt constraints: ${STYLE_KIT.negative}
- Safe and appropriate for children ages 4-10
- 1:1 square full-bleed — scene fills entire canvas edge-to-edge; no vignette or white margins
- Consistent character design throughout
`.trim();

// ============================================================
// Story Bible 기반 프롬프트 빌더
// ============================================================

/**
 * slim/부분 Story Bible(미리보기 등)이 truthy만으로는 이미지 블록을 쓰면 안 됨 —
 * traits·signatureFeatures 누락 시 Cannot read properties of undefined (reading 'map') 발생.
 */
export function storyBibleReadyForImagePrompt(sb: unknown): boolean {
  if (!sb || typeof sb !== "object") return false;
  const o = sb as Record<string, unknown>;
  const va = o.visualAnchor;
  if (!va || typeof va !== "object") return false;
  const v = va as Record<string, unknown>;
  if (typeof v.description !== "string" || !v.description.trim()) return false;
  if (!Array.isArray(v.signatureFeatures) || v.signatureFeatures.length === 0) return false;
  if (typeof v.artStyle !== "string" || !v.artStyle.trim()) return false;
  return true;
}

/**
 * Story Bible 기반 Character Block 생성
 * 모든 이미지 프롬프트에 포함되어 일관성 유지
 */
export function buildImageCharacterBlock(storyBible: ImageStoryBible, objectShot = false): string {
  const { visualAnchor, characterName, traits, ability } = storyBible;
  const va = visualAnchor;
  const features = Array.isArray(va?.signatureFeatures) ? va.signatureFeatures : [];
  const traitList = Array.isArray(traits) ? traits : [];
  const name =
    typeof characterName === "string" && characterName.trim().length > 0
      ? characterName
      : "주인공";
  const desc = typeof va?.description === "string" ? va.description : "";
  const artStyle = typeof va?.artStyle === "string" ? va.artStyle : "";

  /**
   * 🔴 **사물 샷에서는 이 블록이 «그리라»고 말하면 안 된다**(2026-09-02 실측 — 같은 결함의 여섯 번째 자리).
   *
   * 이 블록은 원래 「SIGNATURE FEATURES (must appear in **EVERY image**)」·「REFERENCE IMAGE: …
   * Keep the EXACT same face, body shape…」라고 못 박는다. 인물이 없는 쪽에서는 그것이
   * 「NO people and none of the story's characters appear」와 정면으로 싸우고, **동전 던지기가 된다** —
   * 사전 생성 실험에서 책 뒤로 **토끼 귀 두 개**가 그대로 올라왔다.
   *
   * 그렇다고 블록을 통째로 빼면 안 된다: `artStyle`과 참조 초상이 **화풍의 유일한 출처**이고,
   * 인물이 없으면 화풍이 사진으로 미끄러진다(STYLE ANCHOR 주석의 근거). ⇒ **그리라는 말만 빼고
   * 화풍 앵커는 남긴다** — 초상은 «누구를 그릴지»가 아니라 «어떻게 그릴지»의 참조가 된다.
   */
  if (objectShot) {
    return `
================================
STYLE REFERENCE ONLY — NO CHARACTER ON THIS PAGE
================================
This page has no character in it. The lines below are here ONLY so the drawing style matches
the other pages of this book. Do NOT draw the character, any part of it, or anything wearing
its clothes — not in the background, not reflected, not peeking in at an edge.

ART STYLE (CONSISTENT ACROSS ALL PAGES):
${artStyle}

MEDIUM ON A PAGE WITH NO CHARACTER (read this twice):
The ART STYLE above names the medium of this ENTIRE IMAGE — it is not a description of a
character. There is no character on this page, so the medium lives entirely in the object,
the ground, the light and the scenery: render THOSE in exactly that medium, with the same
line quality, shading, texture and finish as every other page of this book.
A page without a character is still the same book. Do NOT fall back to a generic
"children's storybook illustration" look, and do NOT switch to flat 2D painting
just because no character is present.

Scene style unity (CRITICAL — single image):
${STYLE_KIT.sceneStyleUnity}

REFERENCE IMAGE: the attached portrait is a STYLE sample, not a cast list. Copy its rendering,
line quality, colour palette and lighting; do not copy the creature itself into this page.
================================
`.trim();
  }

  return `
================================
MAIN CHARACTER (STRICT - DO NOT CHANGE)
================================
Name: ${name}
${desc}

SIGNATURE FEATURES (must appear in EVERY image):
${features.map((f: string) => `- ${f}`).join("\n")}

PERSONALITY EXPRESSION:
${traitList.map((t: string) => `- ${t}`).join("\n")}
${ability ? `- Special ability visual hint: ${ability}` : ""}

ART STYLE (CONSISTENT ACROSS ALL PAGES):
${artStyle}

Scene style unity (CRITICAL — single image):
${STYLE_KIT.sceneStyleUnity}

REFERENCE IMAGE: Use the character design from the selected image.
Keep the EXACT same face, body shape, colors, clothing, and overall appearance.
================================
`.trim();
}

/**
 * Consistency Rules Block - 모든 프롬프트에 추가
 */
export function buildConsistencyRulesBlock(storyBible: ImageStoryBible): string {
  const rules = Array.isArray(storyBible.consistencyRules) ? storyBible.consistencyRules : [];
  if (rules.length === 0) return "";

  return `
================================
CONSISTENCY RULES (CRITICAL)
================================
${rules.map((rule: string, i: number) => `${i + 1}. ${rule}`).join("\n")}

IMPORTANT:
- The character must look IDENTICAL on every page
- Only change: pose, expression, framing, and action within the fixed setting (never relocate the setting itself)
- NEVER change: face shape, body proportions, colors, clothing style
================================
`.trim();
}

/**
 * 배경 세팅 하드 앵커 (2026-07-11 Track1). 책의 단일 세팅을 최종 이미지 프롬프트의
 * SINGLE authority로 주입 — gpt-4o sceneDescription이 장소를 텔레포트해도 무시.
 * 세계는 고정, 프레이밍·서브장소·행동은 자유(화풍 authority 패턴과 동일).
 * setting 없으면 "" 반환(현행 동작 유지 — 안전 폴백).
 */
export function buildSettingAnchorBlock(setting?: string): string {
  const s = (setting ?? "").trim();
  if (!s) return "";
  return `
================================
WORLD — SINGLE AUTHORITY (same across the whole book)
================================
This whole book takes place in the world of: ${s}
This is the SINGLE authority for WHICH WORLD this page belongs to. If the SCENE text names an
unrelated world (a city, a spaceship, another season), IGNORE it and keep THIS world.

WITHIN this world the story MOVES. The scene description below says where THIS page happens —
follow it exactly, even when it differs from earlier pages. A stream bank, the grass beside it,
and the field across the water are all the same world seen from different places.
Never relocate to an unrelated world; DO move to the place this page names.
================================`.trim();
}

export type HelperAnchor = { name: string; appearance?: PortraitAppearance };

/** [Track2 1b] helper(조연 1호) 락 블록 + 2번째 참조 노트. 미전달 시 "" (현행 폴백).
 *  orphan sideCharacterRegistry 배선(수정 없이 소비 — 절대룰 #7). EXACTLY ONE 가드 =
 *  Tier-2 실측 캐비엇(업기/안기 포즈 중복 아티팩트) 대응. */
export function buildHelperBlock(
  helperAnchor?: HelperAnchor,
  referenceAttached?: boolean,
  /** 첨부 순번 라벨 — helper="second"(기본), helpee는 helper 첨부 여부에 따라 "second"/"third". */
  ordinal: "second" | "third" = "second",
): string {
  if (!helperAnchor?.name) return "";
  const lock = helperAnchor.appearance
    ? buildSideCharacterLockBlocks([
        createSideCharacter({ name: helperAnchor.name, role: "friend", relationship: "동행 조력자", appearance: helperAnchor.appearance }),
      ])
    : `## 👥 SIDE CHARACTER (DO NOT CHANGE)\n${helperAnchor.name}: keep the exact same design (colors, face, proportions) on every page.`;
  const refNote = referenceAttached
    ? `\nREFERENCE (${ordinal.toUpperCase()} IMAGE): The ${ordinal} attached image is the official portrait of the side character ${helperAnchor.name}. Copy its exact design — colors, face, ear/body shape, proportions, accessories — IDENTICAL on every page; only pose/expression may change. Render EXACTLY ONE ${helperAnchor.name} in the scene — never duplicate it, even in carrying/hugging poses.`
    : "";
  return `${lock}${refNote}`;
}

// ── [SceneSpec 2026-07-17] 구조화 장면 렌더러 (spec: 2026-07-17-scene-spec-image-pipeline-design.md) ──

/** 글자·말풍선 전면 금지 — 유일한 전역 가드(스펙 D3 예외 항목). */
export const NO_TEXT_BLOCK = `
================================
NO TEXT IN IMAGE (ABSOLUTE)
================================
Render ZERO text of any kind: no letters, no words, no Korean or English characters,
no speech bubbles, no thought bubbles, no signs, no labels, no sound-effect typography, no title.
All dialogue, sounds, and shouts are conveyed through facial expression, gesture, and pose ONLY —
never as written words in the artwork.
================================`.trim();

export type SceneSpecForPrompt = {
  cast: Array<{ ref: string; name: string; expression: string; action?: string }>;
  action: string;
  place?: string;
  crowd: string;
  emotion: string;
  /** [T7 결정론 컬럼] 배경·소품 고정 디스크립션 — companionSceneSpec.SceneSpec과 동형. 없으면 현행 방출(무회귀). */
  scenery?: string;
  props?: string[];
  /** [S3] 카메라 — 없으면 CAMERA 블록 미탑재(현행 동작). */
  shot?: string;
  angle?: string;
  extras?: Array<{ name: string; look: string; action?: string }>;
  /** [V1] 곁가지 생물 — 없으면 HIDDEN FRIEND 블록 미탑재(현행 동작). */
  critter?: string;
  /** [G1] 내면 외화 조회용 — 없으면 블록 미탑재. */
  theme?: string;
  seed?: number;
  branch?: number;
  /** [빛 2026-08-05] 쪽 번호 — 하루의 흐름을 얹는 데 쓴다. 없으면 LIGHT 블록 미탑재(현행 동작). */
  page?: number;
};

/** CAST MANIFEST — 등장인물 단일 소스. 참조 순번은 실제 첨부 순서를 따른다 — [hero, helper, helpee] 중
 *  첨부된 것만 순서대로 FIRST/SECOND/THIRD를 받는다(미첨부 슬롯은 순번을 소비하지 않음). */

/**
 * [S3 2026-08-04] 카메라 지시. **"카메라만 움직인다"를 매번 못 박는 것이 핵심** —
 * 샷만 바꾸라고 하면 모델이 "다른 장면"으로 이해해 화풍·인물 디자인까지 흔든다.
 * 설계: docs/superpowers/specs/2026-08-04-image-shot-system-design.md §5.4
 */
/**
 * [R4 2026-08-22] 카메라 거리 — **말이 아니라 숫자로 준다.**
 *
 * 릴스 파이프라인이 파일럿 넉 장을 태우고 얻은 결론이 그대로 우리 문제다:
 * 「머리가 잘리지 않게」→ 모델이 카메라를 통째로 물려 얼굴이 사라졌고, 「얼굴을 크게」→ 정수리가
 * 잘렸다. **「머리 폭 55~65% · 정수리 8% 선 · 턱 55% 선」으로 주자 한 번에 맞았다**
 * (scripts/scene-prompt.py 실측 주석). 구도를 말로 고치면 매번 반대편으로 튄다.
 *
 * 그래서 «인물이 화면 높이의 몇 %를 차지하나»를 각 거리마다 못 박는다. 숫자가 없으면 같은
 * «미디엄»이 쪽마다 다른 크기로 나오고, 15쪽이 한 장처럼 보인다(첫 판 실측).
 */
/**
 * 🔴 **사물 샷에서 «누가 없는가» — 한 문장, 두 자리**(2026-09-02 실렌더 + 검수 2차).
 *
 * 종전엔 「NO characters **anywhere** in the frame」(CAMERA)과 「no animal, no creature」(SCENE CAST)가
 * 따로 적혀 있었는데, 같은 프롬프트의 `HIDDEN FRIEND` 블록은 「**EVERY PAGE** … place ○○」라고 말한다.
 * 한 화면을 두고 「아무도 없다」와 「한 마리 두어라」를 동시에 지시한 것이다(실측: 곁가지가 이겼다).
 *
 * **곁가지는 빼지 않는다** — 숨은 친구의 값어치는 «열 장 전부에 있다»는 것이고, 두 쪽에서 빼면
 * 아이가 찾다가 못 찾는다(그 게임을 권마다 두 번 진다). 그래서 **사람과 이야기 인물만** 막는다.
 *
 * 🔴 그리고 그 문구를 **두 곳에 따로 적지 않는다.** 1차에서 CAMERA만 좁히고 SCENE CAST를 그대로 둬
 *    같은 모순이 다른 문장에서 그대로 살아 있었다(검수 2차 실측). props↔focus에 쓴 것과 같은 처방 —
 *    **문자열 동일성**이 곧 정합이다.
 */
const OBJECT_NO_PEOPLE =
  "NO people and none of the story's characters appear — no person, no hands, no silhouette, " +
  "no reflection of anyone (only the book's small hidden background creature may still be tucked at an edge)";

const SHOT_SENTENCE: Record<string, string> = {
  establishing: "wide establishing shot — the setting is the subject. The character stands about 20% of the frame height, placed off-centre; sky/ceiling and ground both visible, foreground objects overlapping the near edge to build depth",
  full: "full shot — the whole body from head to feet fills about 70% of the frame height, mid-action, with a hand's width of room above the head and below the feet",
  medium: "medium shot — framed from the waist up; the head is about 25% of the frame height and sits in the upper third, face and hands both clearly readable",
  close: "close-up — the head is 55–65% of the frame width, the crown of the head sits on the 8% line and the chin on the 55% line, so the whole face reads at a glance and is never cropped",
  high: "high angle looking down — the character appears small and enclosed by the surroundings",
  low: "low angle looking up — the subject towers over the viewer",
  object: `still-life close-up of the object alone — the object fills about 60% of the frame, and ${OBJECT_NO_PEOPLE}`,
};

/**
 * [R4] 각도 — 거리와 **다른 축**이다. 전에는 둘이 한 값에 섞여 있어(`shot: "low"`)
 * «위기를 아래에서 올려다본다»를 쓰면 거리를 못 정했다. 각도를 따로 두면 클로즈업을
 * 위에서 내려다보는 것 같은 조합이 가능해진다 — 시중 그림책이 관점을 만드는 방식이다
 * (로우=크고 위협적, 하이=작고 위태롭게, 눈높이=대등).
 */
const ANGLE_SENTENCE: Record<string, string> = {
  high: "Camera ABOVE, looking down on the scene — it makes the character look small and hemmed in by what is around them.",
  low: "Camera BELOW eye level, looking up — it makes whatever fills the frame loom large over the reader.",
};

/**
 * 쪽별 빛 (2026-08-05).
 *
 * ## 왜 필요한가
 * 우리 경로(storyBible 있음)는 **조명을 아예 지시하지 않았다** — IMAGE_STYLE_TEMPLATE의
 * `Lighting:` 한 줄은 bible이 없을 때만 쓰인다. 그래서 15장이 모델 기본값(황금시간대)으로
 * 통일돼 나왔다. 아침 장면과 저녁 장면이 같은 빛으로 그려진다.
 *
 * ## 왜 특히 실내에서 큰가
 * 실외는 장소를 옮기면 하늘·풀·물이 통째로 바뀐다. 실내는 벽·바닥·가구가 그대로라
 * 자리를 옮겨도 같은 방으로 보인다 — 그런데 **실내야말로 빛이 가장 크게 바뀌는 곳**이다.
 * 창으로 드는 각도 하나로 같은 방이 아침·정오·노을·밤이 된다.
 *
 * 하루의 흐름을 15장에 얹는다. 팔레트·캐릭터 색은 건드리지 않는다 — 빛만 움직인다.
 */
const LIGHT_BY_PAGE: Partial<Record<number, string>> = {
  1: "early morning — low warm light coming from one side, long soft shadows stretching across the ground",
  2: "early morning — the same low side light, bright and clear, shadows still long",
  3: "mid morning — the light has risen, shorter shadows, clean bright air",
  4: "mid morning — the same risen light, soft and even",
  5: "late morning — bright open light from above, small tight shadows",
  6: "midday — strong light straight overhead, crisp small shadows",
  7: "midday — the same overhead light, bright and flat",
  8: "early afternoon — the light tilting again, shadows beginning to lean",
  9: "afternoon — slanted light, longer leaning shadows, slightly deeper colours",
  10: "afternoon — the same slanted light, warm and steady",
  11: "late afternoon — rich golden light low from one side, long dramatic shadows",
  12: "late afternoon — the same golden light, warm and glowing",
  13: "sunset — deep orange light very low, very long shadows, warm amber air",
  14: "dusk — the last orange glow fading, cool blue creeping into the shadows",
  15: "evening — soft blue twilight with a warm glow from lamps or windows, quiet and dim",
};

/**
 * 10장 벌 (ADR-0047 Phase 2 슬라이스 3b · 두 벌 병존).
 *
 * 🔴 **접기로 못 만든다.** `PAGE_10_FROM_15`로 접으면 옛 13(sunset)·14(dusk)·15(evening)이
 *    전부 빠져(새 p10이 흡수) **마지막 쪽이 «late afternoon»에서 끝난다** — 하루가 오후에
 *    끝나는 책이 된다. 5막 분포에서 Act 5가 사라지던 것과 같은 기전이다.
 *    그래서 아침→저녁 열 걸음으로 다시 적는다. 시각 어휘는 15장 벌의 것을 그대로 쓴다
 *    (같은 시각이면 같은 문장 — 그게 «같은 빛»이라는 뜻이다).
 *
 * 앵커 정렬: 위기(p7)에 낮은 황금빛의 긴 그림자, 절정(p9)에 가장 극적인 노을, 마무리(p10)에 저녁.
 */
const LIGHT_BY_PAGE_10: Partial<Record<number, string>> = {
  1: "early morning — low warm light coming from one side, long soft shadows stretching across the ground",
  2: "mid morning — the light has risen, shorter shadows, clean bright air",
  3: "late morning — bright open light from above, small tight shadows",
  4: "midday — strong light straight overhead, crisp small shadows",
  5: "early afternoon — the light tilting again, shadows beginning to lean",
  6: "afternoon — slanted light, longer leaning shadows, slightly deeper colours",
  7: "late afternoon — rich golden light low from one side, long dramatic shadows",
  8: "late afternoon — the same golden light, warm and glowing",
  9: "sunset — deep orange light very low, very long shadows, warm amber air",
  10: "evening — soft blue twilight with a warm glow from lamps or windows, quiet and dim",
};

/** 그 쪽의 빛. 미지정이면 빈 문자열 — 현행(모델 기본값)과 동일하게 동작한다. */

/**
 * 곁가지 생물 (2026-08-05) — V1.
 *
 * 15장 내내 같은 작은 존재가 배경 어딘가에 있다. 아이가 매 쪽 찾는 재미를 만든다.
 * **사건에 관여시키지 않는 것**이 핵심 — 도우러 오거나 방해하면 조연이 되고, 그러면
 * 산문에 없는 사건을 그림이 만들어 버린다(그림≠본문).
 */
/**
 * 크기가 마음을 말한다 (2026-08-05) — G2.
 *
 * 막혔을 때 아이가 작아지고 세계가 커진다. 해냈을 때 아이가 프레임을 채운다.
 * 그림책이 감정을 말하는 가장 오래된 방법이고, 카메라(shot)와 달리 **주인공의 상대 크기**를 정한다.
 * 쪽 역할에만 의존하므로 전 테마에 그대로 듣는다.
 */
/**
 * 🔴 쪽 «번호»가 아니라 «아크 역할»로 키잉한다 (10장 전환 Phase 2 · ADR-0047).
 *    예전엔 `{4, 9, 11}` 리터럴이라 장수를 바꾸면 **아무 쪽과도 안 맞아 조용히 사라졌다** —
 *    에러가 아니라 «크기 지시가 안 붙음»이다. 앵커에서 파생시키면 15장이든 10장이든 자동으로 맞는다.
 */
const SCALE_BY_ROLE: Record<ArcRole, string> = {
  inciting: "the child is small against what they are facing — the thing they must deal with looms larger than them",
  darkest: "the child is at their smallest in the whole book — the world towers, the moment is bigger than they are",
  climax: "the child fills the frame — this is the biggest they appear in the whole book",
};

/** 그 쪽의 상대 크기. 미지정이면 빈 문자열(현행 동작). */
/**
 * 사건의 어느 순간을 그리나 (B 이식 2026-08-22).
 *
 * ## 왜
 * 릴스 쪽은 표정을 **시작·전환·끝 3단**으로 쪼개고 나서야 연기가 됐다 —
 * 「2단은 앞뒤 사진이지 연기가 아니다」(`brand/acting-map.json` `_how`).
 * 우리는 쪽당 그림이 한 장이라 3단이 아니라 **한 순간을 고르는 문제**다. 지금은 감정 낱말
 * 하나만 주므로 «막 벌어지는 중»인지 «벌어지고 난 뒤»인지를 모델이 정한다 — 그래서 곤경·위기가
 * 사건이 끝난 뒤의 조용한 그림으로 나오면 그 쪽의 긴장이 통째로 사라진다.
 *
 * ## 왜 세 쪽뿐인가
 * 표정이 **사건 그 자체**인 쪽만 적는다(곤경 p4 · 위기 p9 · 절정 p11). 나머지 쪽은 감정과
 * 산문으로 충분하고, 전 쪽에 순간을 못 박으면 지시가 서로 싸운다.
 */
/** 위 SCALE과 같은 이유로 역할 키다 — 쪽 번호를 박으면 장수 전환에서 조용히 사라진다. */
const MOMENT_BY_ROLE: Record<ArcRole, string> = {
  inciting: "Draw the moment the trouble is HAPPENING — mid-event, caught in the middle of going wrong. Not the calm before, not the aftermath.",
  darkest: "Draw the PEAK of the danger — it is happening right now, at its worst. Nobody is safe yet and nothing is resolved in this frame.",
  climax: "Draw the INSTANT it works — the effort is still in motion, bodies still mid-action. Not the calm celebration that follows.",
};

/**
 * 이 쪽에서 «새로 들어온 것» (R2 이식 2026-08-22).
 *
 * ## 왜
 * 편집장 실지적 — 「1,2 그림이 비슷하니까. 2에서는 부엌 창 목소리가 들렸다니까 부엌도 보여주고
 * 그런 식으로 dynamic하게 해야지」. 실제로 p2 본문은 «부엌 창에서 목소리»인데 그림엔 부엌이 없다.
 * 원인은 프롬프트가 **앞 쪽을 모른다**는 것이다 — 쪽마다 독립 생성이라 «앞과 무엇이 달라졌나»를
 * 판단할 근거가 아예 없고, 그래서 같은 무대·같은 배치가 반복된다.
 *
 * 시중 그림책 작법에서 넘김(page turn)은 «새 정보가 오는 자리»다. 앞 쪽 본문을 함께 주고
 * **이 쪽이 처음 들여온 것을 화면에 세우라**고 못 박는다.
 *
 * 🔴 소리·목소리는 우리 파이프라인이 장면 텍스트에서 **지우는** 정보다(글자로 그려지는 사고 때문).
 *    그래서 «소리가 나면 그 출처를 화면에 세우라»를 여기서 따로 말해 준다 — 창·문·그 생물이
 *    보이면 소리가 그림이 된다.
 */
export function buildContinuityBlock(prevAction?: string): string {
  const prev = prevAction?.trim();
  if (!prev) return "";
  return `
================================
WHAT IS NEW ON THIS PAGE
================================
The page before this one showed: ${prev}
Draw what is NEW here. Whatever THIS page's SCENE ACTION names that the previous page did not
have — a new place, a new object, a new character, a new position — MUST be visible in the frame.
If the text names a sound, a voice, or a call, show its SOURCE in the frame (the window it comes
from, the door, the creature that made it). Never leave the source out of view.
Do not repeat the previous page's composition: change what the camera sees, where the characters
stand in the frame, or what fills the foreground.
================================`.trim();
}

/**
 * 인물 배치 (2026-08-22 · 편집장 「5,6장이 그림이 똑같다」의 나머지 절반).
 *
 * ## 왜 무대만으로는 부족했나
 * 무대를 갈라도(이랑 사이 vs 열린 마당) **「아이와 조력자가 나란히 정면으로 서 있다」** 는 배치가
 * 그대로면 두 쪽이 여전히 닮는다. 실측: p5·p6은 배경이 달라진 뒤에도 인물 배치가 같아 비슷했다.
 *
 * ## 무엇을 적나
 * 시중 그림책이 쓰는 축 그대로다 — **positioning(전경·중경·원경) · vectors(시선과 움직임의 방향) ·
 * salience(무엇이 먼저 눈에 들어오나)**. 쪽 «역할»에 매달아 두면 48권 전부에 같은 리듬이 걸린다.
 *
 * 🔴 카메라와 싸우지 않게 쓴다 — 거리(shot)는 «얼마나 가까운가», 여기는 «누가 어디에 서는가»다.
 * 🔴 조력자·조역이 없는 책도 있으므로 «있으면» 조로 적는다. 없는 인물을 부르면 모델이 만들어 낸다.
 * 🔴 **뒷모습은 안 된다**(2026-08-22 두 번 실패). p6에 «뒷모습으로 멀어진다»를 걸고, 무드의
 *    «얼굴이 또렷해야 한다»까지 실루엣으로 양보시켰는데도 모델은 두 판 다 정면으로 돌려세웠다.
 *    참조 초상이 붙은 얼굴을 모델이 감추지 않는다 — 얼굴을 숨기는 대신 **깊이로 가른다**
 *    (하나는 근경에 크게, 하나는 길 안쪽에 작게).
 */
const STAGING_BY_PAGE: Partial<Record<number, string>> = {
  1: "Put something of this place in the NEAR foreground, overlapping the frame edge (a branch, a fence post, a pot). The character is small and off to one side, not centred — the place is the subject.",
  2: "The main character is the closest thing to the camera and off-centre, caught mid-motion; the setting opens out behind them.",
  3: "The thing being discovered sits LARGE in the near foreground; the character is behind it, leaning in toward it. Their eyes point at it, and that line leads the reader's eye too.",
  4: "The trouble takes the middle of the frame and the character is small and low in it, hemmed in by what surrounds them.",
  5: "The companion comes in from ONE SIDE at the frame edge and the main character turns toward them — do NOT line the two up side by side facing the camera.",
  6: "Stagger them in DEPTH along the path: one is nearest the camera and large at one side of the frame, the other is further away down the path and noticeably smaller. The path runs diagonally back into the distance. Both are in three-quarter view, not squared to the camera.",
  7: "The obstacle crosses the frame BETWEEN the camera and the characters, so the reader meets it first.",
  8: "The new place fills the frame; the characters are small at one edge, just entering it.",
  9: "Whatever threatens is NEAREST the camera and largest; the characters are further back and lower in the frame.",
  10: "The characters gather close together on one side of the frame, and what they are dealing with sits on the other side — a gap of empty ground between them.",
  11: "The main character is at the centre in the largest action of the whole book, arms and body at full stretch; anyone else is off to one side, watching.",
  12: "Spread the characters across the frame at DIFFERENT distances — one nearest the camera mid-jump, another further back — never in a straight line.",
  13: "The thing that was won or recovered is LARGE in the near foreground; the character is beyond it, looking at it.",
  14: "The two face each other in profile, close, filling the middle of the frame; the setting goes soft behind them.",
  15: "The whole place again from far off, the characters small and settled in it, the light low and long.",
};

/**
 * 10장 벌 — 쪽 역할이 그대로인 **일곱 쪽**(2·3·4·6·7·8·9)은 문장도 그대로다. 병합된 세 쪽
 * (p1 무대+놀이 · p5 이동+걸림돌 · p10 보상+마무리)만 새로 적었다.
 */
const STAGING_BY_PAGE_10: Partial<Record<number, string>> = {
  // p1 = 옛 1(장소가 주인공)+2(주인공이 최근접, 놀이 중). 장소를 앞에 걸고 그 안에서 놀게 한다.
  1: "Put something of this place in the NEAR foreground, overlapping the frame edge (a branch, a fence post, a pot). The character is further in and off to one side, caught mid-motion in play — the place frames them, not the other way round.",
  2: "The thing being discovered sits LARGE in the near foreground; the character is behind it, leaning in toward it. Their eyes point at it, and that line leads the reader's eye too.",
  3: "The trouble takes the middle of the frame and the character is small and low in it, hemmed in by what surrounds them.",
  4: "The companion comes in from ONE SIDE at the frame edge and the main character turns toward them — do NOT line the two up side by side facing the camera.",
  // p5 = 옛 6(길 위 깊이 배치)+7(걸림돌이 카메라와 인물 사이). 가는 중인데 앞이 막힌 한 장.
  5: "Stagger them in DEPTH along the path — one nearest the camera and large at one side, the other further back and smaller — and put the obstacle ACROSS the frame between the camera and them, so the reader meets it first.",
  6: "The new place fills the frame; the characters are small at one edge, just entering it.",
  7: "Whatever threatens is NEAREST the camera and largest; the characters are further back and lower in the frame.",
  8: "The characters gather close together on one side of the frame, and what they are dealing with sits on the other side — a gap of empty ground between them.",
  9: "The main character is at the centre in the largest action of the whole book, arms and body at full stretch; anyone else is off to one side, watching.",
  // p10 = 옛 12(흩어진 환호)+13(되찾은 것)+15(멀리서 본 장소). 되찾은 것을 앞에, 장소를 넓게.
  //
  // ⚠️ **옛 14(둘이 마주보는 클로즈 투샷)는 담지 못했다.** 클로즈 투샷과 와이드 확립샷은
  //    카메라 언어가 상충해 한 프레임에 못 들어간다 — 넷 중 하나를 버려야 했고, 그림책의
  //    마지막 장이 관습적으로 «장소를 넓게 되돌아보는 그림»이라 그쪽을 택했다(15장 p15가
  //    정확히 그 그림이었다). 재회의 정서를 마지막 이미지로 살리려면 이 선택을 뒤집어야 한다 —
  //    **저작 판정이라 편집장 몫**이고, 뒤집는 비용은 이 한 줄이다.
  10: "The thing that was won or recovered sits in the near foreground; beyond it the characters are together at different distances, and the whole place opens out wide behind them in low long light — the closing wide shot of the book.",
};



export function buildMomentBlock(page?: number): string {
  const role = page ? arcRoleOfPage(page) : undefined;
  const sentence = role ? MOMENT_BY_ROLE[role] : undefined;
  if (!sentence) return "";
  return `
================================
MOMENT — WHICH INSTANT OF THIS PAGE
================================
${sentence}
Faces and bodies must read as that exact instant, not a posed picture of it.
================================`.trim();
}

export function buildScaleBlock(page?: number): string {
  const role = page ? arcRoleOfPage(page) : undefined;
  const sentence = role ? SCALE_BY_ROLE[role] : undefined;
  if (!sentence) return "";
  return `
================================
SCALE — THIS PAGE ONLY
================================
${sentence}
This is about the character's SIZE IN THE FRAME, not the camera distance — keep the camera as specified.
The character design itself never changes; only how much of the frame they take up.
================================`.trim();
}

/**
 * 마음이 눈에 보인다 (2026-08-05) — G1·G3.
 *
 * ## 왜
 * 성장 테마는 위기 4개가 **전부 내면 상태**다(낱말에 막힘·헷갈림·안 떠오름·엉킴).
 * 다른 테마는 4/4가 몸으로 일어나는 사건인데 성장만 0/4다 — 그래서 그림이 조용하다.
 *
 * ## 왜 위기를 안 바꾸나
 * "낱말에 막힘"을 "책장이 넘어감"으로 바꾸면 시각적이 되지만 **그건 더 이상 성장 이야기가
 * 아니다.** 내면의 도전이 이 테마의 정체성이다. 없애는 대신 **보이게** 만든다.
 *
 * ## 근거는 산문에 있다
 * "글자가 눈앞에서 흔들렸지요" · "손과 발이 따로 놀았답니다" · "모양이 자꾸 뭉개졌지요" —
 * 저작이 이미 내면을 몸으로 써 놓았고 그림만 안 쓰고 있었다. 없는 걸 지어내지 않는다.
 *
 * 키 = `${theme}:s{seed}{A|B}:{아크 역할}` — 역할은 `inciting`·`darkest`·`climax` 셋뿐이다.
 *   쪽 «번호»를 키에 박으면 장수 전환에서 조용히 사라져서(2026-08-30) 역할 키로 바꿨다.
 */
const INNER_VISION: Record<string, string> = {
  // ── 도서관 · 책 한 권 끝까지 읽기 ──
  "growth:s0A:inciting": "fine glowing threads rise out of the open book and tangle into a soft knot in the air above it",
  "growth:s0A:darkest": "the pages already read drift up and scatter like pale butterflies, carrying the place away",
  "growth:s0A:climax": "the story pours out of the closed book and fills the room — a dragon, a boat, stars, all soft and glowing",
  // ── 도서관 · 나만의 이야기 만들기 ──
  "growth:s0B:inciting": "a thought-cloud hangs above the child, completely empty and grey",
  "growth:s0B:darkest": "loose pages lift off the notebook and blow away like pale petals",
  "growth:s0B:climax": "tiny glowing scenes bloom into the air just above the open notebook — small soft shapes of light",
  // ── 작은 무대 · 노래 ──
  "growth:s1A:inciting": "music notes are caught in the child's throat, glowing faintly, unable to come out",
  "growth:s1A:darkest": "the few notes that escaped scatter into the dark and fade",
  "growth:s1A:climax": "notes and warm light pour out and ripple across the whole stage and into the seats",
  // ── 작은 무대 · 춤 ──
  "growth:s1B:inciting": "faint ribbons of light around the feet cross and tangle with each other",
  "growth:s1B:darkest": "the glowing beat-dots that mark the rhythm scatter apart in the dark",
  "growth:s1B:climax": "a bright ribbon of light circles the child, tracing the spin they just made",
  // ── 미술 교실 · 찰흙 ──
  "growth:s2A:inciting": "the shape being made slumps and runs off the hands like soft melting clay",
  "growth:s2A:climax": "a small warm light comes into the finished figure's eyes, as if it just woke up",
  // ── 미술 교실 · 그림 ──
  "growth:s2B:inciting": "the first brush stroke crawls off the paper and wriggles away like a loose thread",
  "growth:s2B:climax": "the painted shapes lift a little off the paper and float just above it, glowing",
  // ── 자전거 동산 ──
  "growth:s3A:climax": "the wheels leave a bright glowing trail on the path behind them",
  "growth:s3B:climax": "the path already climbed glows behind and below, all the way down to the foot of the hill",
};

/** 그 쪽의 내면 외화. 미저작이면 빈 문자열(현행 동작 — 전 테마 무회귀). */
export function buildInnerVisionBlock(theme?: string, seed?: number, branch?: number, page?: number): string {
  if (theme === undefined || seed === undefined || branch === undefined || page === undefined) return "";
  const visionRole = arcRoleOfPage(page);
  const vision = visionRole ? INNER_VISION[`${theme}:s${seed}${branch ? "B" : "A"}:${visionRole}`] : undefined;
  if (!vision) return "";
  return `
================================
FEELING MADE VISIBLE — THIS PAGE ONLY
================================
${vision}
Draw it as a soft, translucent, glowing thing — clearly not solid, part of the feeling rather than the room.
The child and the real setting stay fully solid and real, still doing what SCENE ACTION says.
Keep it small enough that the child is still the subject of the page.
================================`.trim();
}

export function buildCritterBlock(critter?: string): string {
  if (!critter) return "";
  return `
================================
HIDDEN FRIEND — EVERY PAGE
================================
Somewhere in the background of this page, place ${critter}.
It lives here and appears on every page of the book — always the same creature, same design.
Put it in a DIFFERENT spot than an obvious centre: tucked at an edge, half behind something,
small enough that a child has to look for it. Roughly one twentieth of the frame or less.
It is only part of the scenery: it never helps, never blocks, never reacts to the story,
and never touches the characters. It is simply there, living its own quiet life.
================================`.trim();
}

/**
 * LIGHT_BY_PAGE는 "아침에 시작해 저녁에 끝나는 하루"를 가정한다. 대부분 맞지만 **밤에 시작하는
 * 이야기가 있다.** 가족 시드0은 "거실에 저녁빛이 길게 들어왔어요"로 열고, 시드3은
 * "창밖 별들이 유난히 초롱초롱했어요"로 연다. 거기에 "early morning"을 얹으면 그림이 글과 싸운다.
 * 전수 대조로 확인된 어긋남 = 가족 s0·s3 4경로(2026-08-05). 나머지 44경로는 기본 곡선이 맞다.
 *
 * 키 = `${theme}:s{seed}` — 분기는 같은 시각을 공유한다(같은 저녁·같은 밤).
 */
/** 오후에 열고 해 질 녘에 닫는 반나절 — "놀이터에 오후 햇살이 내려앉았어요" 같은 도입. */
const AFTERNOON_CURVE: readonly string[] = [
  "early afternoon — bright light from high on one side, short crisp shadows, the air warm and clear",
  "early afternoon — the same high bright light, colours strong",
  "afternoon — the light tilting, shadows starting to lean",
  "afternoon — the same tilted light, warm and steady",
  "mid afternoon — light lower and warmer, shadows lengthening across the ground",
  "mid afternoon — the same warm lowering light",
  "late afternoon — golden light coming in low from one side, long soft shadows",
  "late afternoon — the same golden light, everything edged in warm rim-light",
  "late afternoon — deepening gold, the shadows now very long",
  "early sunset — the light turned orange, colours rich and warm",
  "sunset — deep orange light very low, long dramatic shadows, amber air",
  "sunset — the same deep orange, the sky behind flaring pink",
  "dusk — the orange fading out, cool blue creeping into the shadows",
  "dusk — the last colour gone from the sky, everything soft and blue-grey",
  "evening — blue twilight with warm lamps or windows glowing, quiet and dim",
];

/** 오후 반나절의 10장 벌 — 같은 이유로 접지 않고 열 걸음으로 다시 적는다(끝은 반드시 저녁). */
const AFTERNOON_CURVE_10: readonly string[] = [
  "early afternoon — bright light from high on one side, short crisp shadows, the air warm and clear",
  "afternoon — the light tilting, shadows starting to lean",
  "mid afternoon — light lower and warmer, shadows lengthening across the ground",
  "late afternoon — golden light coming in low from one side, long soft shadows",
  "late afternoon — the same golden light, everything edged in warm rim-light",
  "late afternoon — deepening gold, the shadows now very long",
  "early sunset — the light turned orange, colours rich and warm",
  "sunset — deep orange light very low, long dramatic shadows, amber air",
  "sunset — the same deep orange, the sky behind flaring pink",
  "evening — blue twilight with warm lamps or windows glowing, quiet and dim",
];

const LIGHT_CURVE: Record<string, readonly string[]> = {
  // 오후에 열리는 이야기 — 도입 산문이 "오후 햇살"이라고 못박는다.
  "friendship:s0": AFTERNOON_CURVE,
  "growth:s2": AFTERNOON_CURVE,
  // 거실 저녁 → 어둑한 복도 → 캄캄한 창고 → 램프 켠 거실 → 잠자리
  "family:s0": [
    "early evening — low orange light slanting in long bars across the floor, warm and golden",
    "early evening — the same low orange light, warm on every surface it touches",
    "early evening — the orange light deepening, shadows stretching longer",
    "evening — the light thinning now, the far corners going soft and shadowy",
    "evening — dimmer still, only a warm rim of light left at the window",
    "evening — very little daylight left, the room lit mostly from a doorway behind",
    "evening — dim, shapes readable but colours muted, warm glow only where light spills in",
    "evening — nearly dark, one small light source close by and deep shadow beyond it",
    "evening — dark, a single small beam picking out only what it touches",
    "evening — still dark, the small beam steadier now, shapes emerging around it",
    "evening — indoor lamps on, warm pools of yellow light, the window gone deep blue",
    "evening — the same warm lamplight, bright and cheerful, night outside",
    "night — steady soft lamplight, the window fully dark, the room hushed",
    "night — lamps dimmed low, warm and quiet, long soft shadows",
    "night — only a small bedside glow left, everything deep, soft, and still",
  ],
  // 밤 침실 하나로 끝나는 이야기 — 시각이 아니라 **하늘이** 바뀐다(별 → 눈보라 → 큰 별 → 달).
  "family:s3": [
    "night — cool blue moonlight at the window, a warm low lamp inside, stars sharp outside",
    "night — the same blue-and-amber mix, cosy and dim",
    "night — dim, one small warm glow close by, everything past it deep blue",
    "night — the same close glow against deep blue dark",
    "night — cool moonlight strong at the window, the room warm and dim behind",
    "night — quiet blue light, edges of the room lost in the dark",
    "night — the same hushed blue, one warm point of light nearby",
    "night — starlight and moonlight reaching the sill, the rest of the room dark",
    "night — the window gone white and glaring with storm, the room suddenly colourless",
    "night — storm light still cold and bright at the window, the room in cold shadow",
    "night — one brilliant star burning through the cleared window, a strong cool beam across the room",
    "night — bright silver starlight filling the whole room, soft and shimmering",
    "night — gentle steady starlight, calm and warm at the edges",
    "deep night — soft moonlight, everything quiet and still",
    "deep night — only faint moonglow left, the room dim, warm, and ready for sleep",
  ],
};

/**
 * 10장 벌 — 테마별 예외 곡선. 각 곡선의 **양 끝(시작 시각·끝 시각)을 지키면서** 열 걸음으로 다시 적었다.
 * family:s0는 «저녁 거실 → 어둑함 → 작은 빛 하나 → 램프 켠 방 → 잠자리»,
 * family:s3는 «달빛 밤 → 폭풍의 흰빛 → 별 하나 → 잠들 준비»가 각각 지켜야 할 뼈대다.
 */
const LIGHT_CURVE_10: Record<string, readonly string[]> = {
  "friendship:s0": AFTERNOON_CURVE_10,
  "growth:s2": AFTERNOON_CURVE_10,
  "family:s0": [
    "early evening — low orange light slanting in long bars across the floor, warm and golden",
    "early evening — the orange light deepening, shadows stretching longer",
    "evening — the light thinning now, the far corners going soft and shadowy",
    "evening — dimmer still, only a warm rim of light left at the window",
    "evening — very little daylight left, the room lit mostly from a doorway behind",
    "evening — nearly dark, one small light source close by and deep shadow beyond it",
    "evening — dark, a single small beam picking out only what it touches",
    "evening — the small beam steadier now, shapes emerging around it",
    "evening — indoor lamps on, warm pools of yellow light, the window gone deep blue",
    "night — soft lamplight dimmed low, only a small bedside glow left, everything deep and still",
  ],
  "family:s3": [
    "night — cool blue moonlight at the window, a warm low lamp inside, stars sharp outside",
    "night — dim, one small warm glow close by, everything past it deep blue",
    "night — cool moonlight strong at the window, the room warm and dim behind",
    "night — quiet blue light, edges of the room lost in the dark",
    "night — the same hushed blue, one warm point of light nearby",
    "night — starlight and moonlight reaching the sill, the rest of the room dark",
    "night — the window gone white and glaring with storm, the room suddenly colourless",
    "night — storm light still cold and bright at the window, the room in cold shadow",
    "night — one brilliant star burning through the cleared window, a strong cool beam across the room",
    "deep night — silver starlight settling to a faint moonglow, the room dim, warm, and ready for sleep",
  ],
};
/**
 * ── 장수별 연출표 선택기 (두 벌 병존) ──────────────────────────────────────
 * 상수가 고른다. 15인 동안은 15장 벌이 그대로 나오고(라이브 무변경 실측), 컷오버 한 줄로
 * 10장 벌이 깨어난다. 등록 안 된 장수는 **조용히 15장으로 떨어뜨리지 않는다** —
 * `assignPageRoles`·`getPageDistribution`과 같은 규율(Phase 1이 봉인한 무음 패턴).
 */
export const LIGHT_TABLES: Record<number, { base: Partial<Record<number, string>>; curves: Record<string, readonly string[]> }> = {
  15: { base: LIGHT_BY_PAGE, curves: LIGHT_CURVE },
  10: { base: LIGHT_BY_PAGE_10, curves: LIGHT_CURVE_10 },
};
export const STAGING_TABLES: Record<number, Partial<Record<number, string>>> = {
  15: STAGING_BY_PAGE,
  10: STAGING_BY_PAGE_10,
};

function lightTablesFor(count: number) {
  const t = LIGHT_TABLES[count];
  if (!t) throw new Error(`lightTablesFor: ${count}장 빛 곡선이 LIGHT_TABLES에 없다 — 장수를 바꿨으면 기본 곡선과 테마 예외 곡선을 함께 등록하라(ADR-0047).`);
  return t;
}
function stagingTableFor(count: number) {
  const t = STAGING_TABLES[count];
  if (!t) throw new Error(`stagingTableFor: ${count}장 무대 배치표가 STAGING_TABLES에 없다(ADR-0047).`);
  return t;
}


export function buildLightBlock(page?: number, theme?: string, seed?: number): string {
  const { base: lightBase, curves: lightCurves } = lightTablesFor(STORYBOOK_PAGE_COUNT);
  const curve = theme !== undefined && seed !== undefined ? lightCurves[`${theme}:s${seed}`] : undefined;
  const sentence = page ? (curve?.[page - 1] ?? lightBase[page]) : undefined;
  if (!sentence) return "";
  return `
================================
LIGHT — THIS PAGE ONLY
================================
${sentence}
This is the same day moving forward: the time of day advances page by page.
The art style, character design, palette, and setting stay EXACTLY the same as other pages.
Only the light changes.
================================`.trim();
}

/**
 * 상상 장면 (2026-08-05).
 *
 * ## 왜 p6인가 — 저작이 이미 거기 있다
 * 48경로 **전부** p6(이동)에서 아이와 조력자가 "그게 어떻게 생겼을까?" 하고 상상한다:
 *   "무슨 이야기일까?" / "용이 나올지도 몰라!"   "열쇠는 얼마나 클까?" / "내 손만 할지도 몰라!"
 * 지금은 그 쪽 그림이 **걸어가는 두 아이**만 그린다. 대화에 나온 것을 공중에 띄우면
 * 같은 쪽이 완전히 다른 그림이 된다 — 그림책의 고전 기법이고 4~8세가 가장 좋아한다.
 *
 * ## 왜 실내에서 특히 큰가
 * 실내는 장소를 옮겨도 벽·바닥이 그대로다. 상상은 **방 안에 없던 것**을 가져오므로
 * 장소 제약을 통째로 벗어난다. 가족·성장(실내 시드 3/4)이 가장 크게 받는다.
 *
 * ## 왜 한 쪽만인가
 * 매 쪽 상상을 띄우면 무엇이 진짜인지 흐려지고 산만해진다. 한 권에 한 번이라 특별하다.
 * 그림≠본문이 되지 않도록, **그 쪽 대화에 실제로 나온 것만** 그리라고 못박는다.
 */
const IMAGINATION_PAGES = new Set([6]);

/** 그 쪽이 상상 쪽이면 환상 블록. 아니면 빈 문자열(현행 동작). */
export function buildImaginationBlock(page?: number): string {
  if (!page || !IMAGINATION_PAGES.has(page)) return "";
  return `
================================
IMAGINED — THIS PAGE ONLY
================================
On this page the characters are wondering aloud about something they have not seen yet.
Render what they imagine as soft glowing shapes hanging free in the air above or beside them,
semi-transparent and clearly not solid, their edges fading softly away into the room.
The shapes float bare in the open air: the air around them is simply the room, drawn as it already is.
Draw ONLY the objects the SCENE ACTION text names as imagined — copy them exactly, add nothing.
If SCENE ACTION names no such object, draw no daydream at all and render the page normally.
The characters themselves stay fully solid and real, still doing what SCENE ACTION says.
Keep it gentle and small enough that the real scene is still the main subject.
================================`.trim();
}

export function buildCameraBlock(shot?: string, angle?: string, page?: number, focus?: string): string {
  /**
   * 🔴 **사물 샷은 «무엇을»을 말해야 한다**(샷 배치 2026-09-02). `SHOT_SENTENCE.object`는
   * 「the object」라고만 하므로, 그 자리에 실제 사물을 끼우지 않으면 모델이 아무거나 그린다.
   * `focus`가 없으면 사물 샷 문장 자체를 안 낸다 — 「무엇인지 모르는 사물 클로즈업」보다
   * 현행 샷(카메라 지시 없음)이 낫다. 그 «없음»은 `sceneSpec10.test.ts`가 잡는다.
   */
  const sentence = shot === "object"
    ? (focus ? `${SHOT_SENTENCE.object.replace("the object alone", `${focus} alone`).replace("the object fills", "it fills")}` : undefined)
    : shot ? SHOT_SENTENCE[shot] : undefined;
  const angleLine = angle ? ANGLE_SENTENCE[angle] : undefined;
  // [2026-08-22] 배치를 **카메라와 한 블록**에 둔다. 따로 떨어뜨렸더니 프롬프트 뒤쪽에서 묻혀
  //   p5·p6이 지시를 무시하고 앞 쪽과 같은 정면 투샷으로 나왔다(실측). 카메라 지시는 잘 지켜졌다.
  /**
   * 🔴 **사물 샷에는 배치 줄을 싣지 않는다**(2026-09-02). 배치 표는 «인물을 어디에 세우나»를
   * 말한다 — p2의 「the character is behind it, leaning in toward it」이 그 예다.
   * 사물 샷에 그대로 실으면 프롬프트가 한 블록 안에서 「인물 없음」과 「인물은 뒤에」를
   * 동시에 지시한다. 사물의 자리는 위 샷 문장이 이미 말한다(화면의 60%).
   */
  const stagingLine = (page !== undefined && shot !== "object")
    ? stagingTableFor(STORYBOOK_PAGE_COUNT)[page]
    : undefined;
  if (!sentence && !angleLine && !stagingLine) return "";
  return `
================================
CAMERA — THIS PAGE ONLY
================================
${[sentence, angleLine, stagingLine].filter(Boolean).join("\n")}
These proportions are measured on the FINAL SQUARE CANVAS, which the scene fills edge to edge.
Never letterbox, never leave a blank band at the top or bottom, never add a border or margin —
if the framing does not fit, move the camera, do not shrink the picture inside the canvas.
The art style, character design, palette, and setting stay EXACTLY the same as other pages.
Only the camera changes.
================================`.trim();
}

export function buildSceneBlock(
  spec: SceneSpecForPrompt,
  refs?: { heroAttached?: boolean; helperAttached?: boolean; helpeeAttached?: boolean },
): string {
  const ORDINAL_WORDS = ["FIRST", "SECOND", "THIRD"] as const;
  const attachmentSequence: Array<["hero" | "helper" | "helpee", boolean | undefined]> = [
    ["hero", refs?.heroAttached],
    ["helper", refs?.helperAttached],
    ["helpee", refs?.helpeeAttached],
  ];
  const ordinalByRef = new Map<string, string>();
  let nextOrdinalIndex = 0;
  for (const [ref, attached] of attachmentSequence) {
    if (attached) {
      ordinalByRef.set(ref, ORDINAL_WORDS[nextOrdinalIndex]);
      nextOrdinalIndex++;
    }
  }
  const lines = spec.cast.map((c, i) => {
    const kind = c.ref === "hero" ? "main character" : "side character";
    const ordinal = ordinalByRef.get(c.ref);
    const refNote = ordinal ? `${kind} — matches the ${ordinal} attached reference portrait` : kind;
    return `${i + 1}. ${c.name} (${refNote}) — expression: ${c.expression}${c.action ? ` — ${c.action}` : ""}`;
  });
  // [파일럿 2026-07-18] crowd=none 위반 4건(A권 p5는 배경에 동물 5마리) — 한 줄 금지로는 약했다.
  // 놀이터·교실 같은 장소 단어가 "붐비는 배경"이라는 시각적 상투를 강하게 부르므로,
  // 텅 빈 배경이 **의도**임을 명시하고 위반 예시를 열거해 못 박는다(NO_TEXT 블록과 같은 강도).
  // [R3 2026-08-22] 산문이 부르는 조역 — 캐스트 밖이지만 **그려야 하는** 인물.
  //   이 목록이 있으면 아래 군중 금지의 «명단 밖 인물 금지»에서 면제된다.
  const extras = (spec.extras ?? []).filter((e) => e?.name?.trim() && e?.look?.trim());
  const extrasBlock = extras.length
    ? `
================================
ALSO IN THIS SCENE — NAMED BY THE STORY (no reference portrait)
================================
The story text names these characters on this page. They are NOT background extras:
draw them, doing what SCENE ACTION says they do.
${extras.map((e, i) => `${i + 1}. ${e.name} — ${e.look.trim()}${e.action?.trim() ? ` — ${e.action.trim()}` : ""}`).join("\n")}
No portrait is attached for them: build them from the description above and keep that design.
🔴 The attached reference portraits belong ONLY to the SCENE CAST above. Nobody on this list is
the character in any attached portrait — do NOT reuse a portrait's design for them, and do NOT
merge them into one character. When a cast member and a character here are the same kind of
creature, BOTH must appear in the frame at the same time, clearly told apart by size, colour,
markings and collar. Drawing one animal that mixes both designs is a failure.
================================`.trim()
    : "";
  const crowdLine =
    spec.cast.length === 0
      /* 🔴 [검수 2차 2026-09-02] 여기도 「animals」를 통째로 막고 있었다 — CAMERA·SCENE CAST를
         고쳐도 이 줄 하나가 남으면 HIDDEN FRIEND와 다시 싸운다(같은 모순의 **다섯 번째 자리**).
         사물 샷 전용 가지라 여기서 닫는다. ⚠️ 아래 일반 crowd=none 가지(「other animals」)에도
         같은 모순이 있지만 그건 **전 쪽·전 권**에 걸리는 별건이라 이 PR에서 건드리지 않는다. */
      ? `BACKGROUND CROWD: NONE — ${OBJECT_NO_PEOPLE}.
The frame contains the object and its surroundings only.`
      : spec.crowd === "nearby-group"
      // [W1 2026-08-05] 산문이 부른 사람들이 **장면에 참여**하는 쪽. 멀리 흐릿(distant-few)과 다르다 —
      //   "아이들이 이름을 크게 불러 줬지요"를 먼 배경으로 그리면 그 문장이 거짓이 된다.
      //   대신 얼굴은 흐리게 둬서 참조 초상이 있는 주인공·조력자를 가리지 않는다.
      ? `BACKGROUND CROWD: a small group of other children is present in this scene, close enough to be part of it —
they react to what happens (watching, clapping, calling out) but stay behind and around the SCENE CAST.
Keep their faces soft and unfocused, and never let them overlap or hide the listed cast.
They are extras, not characters: no one in this group gets a detailed face or a name.`
      : spec.crowd === "distant-few"
      ? "BACKGROUND CROWD: a few tiny, blurred figures far in the distance are allowed — no faces, no focus."
      : `BACKGROUND CROWD: NONE — beyond the SCENE CAST${extras.length ? " and the ALSO IN THIS SCENE list" : ""} listed above, NO additional characters anywhere.
"Additional" means anyone NOT on ${extras.length ? "those lists" : "that numbered list"}. Every character ON ${extras.length ? "them" : "the list"} must still be drawn.
The setting is otherwise EMPTY. This emptiness is INTENTIONAL and required by the story —
do NOT populate it to make the place look busy or lively.
This excludes: background children, other animals, bystanders, silhouettes, blurred figures,
distant shapes, faces in windows, figures on play equipment.
If the location would normally be crowded, draw it deserted apart from the listed cast.`;
  // 주체 잠금 안내 — cast에 action이 실린 페이지에서만 방출(없으면 프롬프트 무변경 = 회귀 0).
  const subjectLock = spec.cast.some((c) => c.action)
    ? `\nSUBJECT LOCK: perform the action assignments exactly as written on the cast lines above.
Never transfer another character's action, mishap, or predicament to the main character.`
    : "";
  // [T7 결정론 컬럼] 배경·소품 고정 — 페이지 간 독립 생성이라, 매 페이지 동일 문자열을 주입하는 것이
  // 유일한 일관성 수단이다(캐릭터 락과 같은 원리). 미저작 에피소드는 빈 문자열 → 프롬프트 무변경.
  const fixedVisualsParts: string[] = [];
  if (spec.scenery?.trim()) {
    fixedVisualsParts.push(`FIXED SCENERY (SINGLE OFFICIAL LOOK — same design whenever visible): ${spec.scenery.trim()}`);
  }
  const fixedProps = (spec.props ?? []).map((p) => p.trim()).filter(Boolean);
  if (fixedProps.length) {
    fixedVisualsParts.push(`FIXED PROPS — each item below has ONE official design (treat this list like a
character reference sheet for objects). Render each EXACTLY as described, IDENTICAL on
every page where it appears:
${fixedProps.map((p, i) => `${i + 1}. ${p}`).join("\n")}
Do NOT redesign, recolor, resize, or restyle these items. If the scene text implies a
different look, THIS list wins. Do not swap them for similar furniture or appliances.`);
  }
  /**
   * 🔴 **책 팔레트 — 무대 서술 바로 뒤에 둔다**(2026-09-02).
   *
   * 파일럿 실측: 한 권 열 장에서 **계절이 흔들렸다**(p1 초록 여름 · p5 완전한 가을 · p8 짙은 초록).
   * 원인은 `scenery` 문장이 쪽마다 자기 색을 말하기 때문이다 — 「tall leafy **green** trees」 ·
   * 「**golden-brown** leaves」. 프롬프트 끝에 「palette … same as other pages」가 있지만
   * **바로 위에서 구체적인 색을 말하는 문장이 그것을 이긴다.**
   * 그래서 이 줄은 «어디에» 놓느냐가 곧 효력이다 — 무대 서술 **직후**에 놓아 그 색을 덮는다.
   */
  if (spec.palette) {
    fixedVisualsParts.push(`BOOK PALETTE — the same on every page of this book:
${spec.palette}
The scenery text above describes shapes and objects; where it names a colour that disagrees
with this palette, THIS PALETTE WINS. The light may move from morning to evening across the
book, but the season, the foliage colour and the overall colour temperature never change.`);
  }
  const fixedVisuals = fixedVisualsParts.join("\n");
  // [S3] 표정 지시는 샷을 따른다 — 원경에서 "얼굴이 또렷해야 한다"고 하면 카메라 지시와 싸운다.
  const moodBlock = spec.cast.length === 0
    ? `PAGE MOOD: ${spec.emotion} — convey it through light, color, and the object's placement.`
    : spec.shot === "establishing"
    ? `PAGE MOOD: ${spec.emotion} — the character is small in the frame, so convey the emotion through
SILHOUETTE and POSTURE rather than facial detail. Do not zoom in to show the face.`
    : `PAGE MOOD: ${spec.emotion} — make every listed character's expression unmistakable
(picture-book exaggeration, never a neutral face). The main character's face must stay
clearly visible and unobscured.`;
  const cameraBlock = buildCameraBlock(spec.shot, spec.angle, spec.page, spec.focus);
  const lightBlock = buildLightBlock(spec.page, spec.theme, spec.seed);
  const imaginationBlock = buildImaginationBlock(spec.page);
  const critterBlock = buildCritterBlock(spec.critter);
  const scaleBlock = buildScaleBlock(spec.page);
  const momentBlock = buildMomentBlock(spec.page);
  const continuityBlock = buildContinuityBlock(spec.prevAction);
  const innerBlock = buildInnerVisionBlock(spec.theme, spec.seed, spec.branch, spec.page);
  // [S3] 사물샷 — 인물이 0명인 정상 장면. "명단의 모두를 그려라"가 성립하지 않으므로 블록을 갈아 끼운다.
  const castBlock = spec.cast.length === 0
    ? `================================
SCENE CAST — NO CHARACTERS (STRICT)
================================
This page shows the object alone. ${OBJECT_NO_PEOPLE}. The object itself is the entire subject.

STYLE ANCHOR FOR THIS PAGE (the character is absent, so the style must be stated here):
Every ART STYLE line above describes the main character — with no character in frame those
lines have nothing to attach to, and the render drifts to photorealism. So: draw the object
and its surroundings in the SAME hand-illustrated picture-book style as the other pages of
this book; the attached portrait shows that style — copy its rendering, line quality, colour
palette and lighting, and apply them to the object and the background.
This is a children's picture-book illustration. It is NOT a photograph, NOT a photorealistic
render, NOT a product shot, and NOT a macro photo — no camera bokeh, no lens blur, no
photographic depth of field.`
    : `================================
SCENE CAST — EXACTLY ${spec.cast.length} CHARACTER${spec.cast.length !== 1 ? "S" : ""} (STRICT)
================================
This scene contains EXACTLY the characters listed below and NO ONE else.
Do NOT invent or add any other character, animal, or person.
Equally: do NOT omit anyone on this list — every numbered character MUST be visible in the frame.
${lines.join("\n")}${subjectLock}`;

  return `
${castBlock}${extrasBlock ? `\n${extrasBlock}` : ""}
${crowdLine}

SCENE ACTION: ${spec.action}
${spec.place ? `PLACE: ${spec.place}` : ""}
${fixedVisuals ? `${fixedVisuals}\n` : ""}${moodBlock}
================================${cameraBlock ? `\n\n${cameraBlock}` : ""}${momentBlock ? `\n\n${momentBlock}` : ""}${continuityBlock ? `\n\n${continuityBlock}` : ""}${lightBlock ? `\n\n${lightBlock}` : ""}${imaginationBlock ? `\n\n${imaginationBlock}` : ""}${critterBlock ? `\n\n${critterBlock}` : ""}${scaleBlock ? `\n\n${scaleBlock}` : ""}${innerBlock ? `\n\n${innerBlock}` : ""}`.trim();
}

// ============================================================
// 커버 & 페이지 이미지 프롬프트
// ============================================================

/**
 * 커버 이미지 프롬프트 생성
 */
const ATTACHED_PORTRAIT_REFERENCE = `
REFERENCE PORTRAIT: The first image in this request is the official character portrait from character creation.
Copy ONLY the character design — face, body, outfit, signature accessories, colors, illustration medium (3D/anime/crayon).
Do NOT copy the portrait's plain white background, studio framing, or centered full-body pose layout.
This output is a full-bleed 1:1 square story scene — environmental background must reach all four edges.
Only adjust pose, expression, framing, and action within the setting for this cover moment.
`.trim();

export function buildCoverImagePrompt(
  character: MainCharacter,
  theme: StoryTheme,
  finalTitle: string,
  coverSceneDescription: string,
  storyBible?: ImageStoryBible,
  options?: { attachedReferencePortrait?: boolean; setting?: string },
): string {
  const themeDesc = THEME_CONFIG[theme]?.en || 'adventure';
  const worldBlock = buildWorldBuildingPromptBlock(character, theme);
  
  const useBible = storyBibleReadyForImagePrompt(storyBible);
  const characterBlock = useBible
    ? buildImageCharacterBlock(storyBible as ImageStoryBible)
    : `
MAIN CHARACTER:
${character.description}
Personality: ${character.personality}
`;

  const consistencyBlock = useBible
    ? buildConsistencyRulesBlock(storyBible as ImageStoryBible)
    : '';

  const attachedNote = options?.attachedReferencePortrait ? `\n${ATTACHED_PORTRAIT_REFERENCE}\n` : "";

  const settingBlock = buildSettingAnchorBlock(options?.setting);

  const coverStyleBlock = useBible
    ? `${PAGE_ILLUSTRATION_SAFETY_BLOCK}

RENDERING: Match the character portrait's ART STYLE block (3D / anime / crayon) — do not replace with generic watercolor.`
    : IMAGE_STYLE_TEMPLATE;

  return `Create a magical children's storybook COVER illustration.

${characterBlock}
${attachedNote}
THEME: ${themeDesc}
TITLE: "${finalTitle}" (render pure illustration; the title text is placed separately, kept out of the artwork)

${settingBlock ? settingBlock + "\n\n" : ""}SCENE: ${coverSceneDescription}

${worldBlock}

${coverStyleBlock}

${consistencyBlock}

This is the COVER IMAGE that sets the character's visual identity for the entire ${STORYBOOK_PAGE_COUNT}-page book.
The character must be prominently featured and immediately recognizable.`;
}

/**
 * 페이지 이미지 프롬프트 생성
 */
export function buildPageImagePrompt(
  character: MainCharacter,
  pageNumber: number,
  pageSceneDescription: string,
  referenceImageUrl?: string,
  storyBible?: ImageStoryBible,
  options?: {
    attachedReferencePortrait?: boolean;
    theme?: StoryTheme;
    setting?: string;
    helperAnchor?: HelperAnchor;
    helperReferenceAttached?: boolean;
    /** [Track2 증분2] helpee(도움받는 인물) — 3참조 측정(2026-07-11) 통과로 helper와 동시 첨부 허용. */
    helpeeAnchor?: HelperAnchor;
    helpeeReferenceAttached?: boolean;
    /** [SceneSpec] 구조화 장면 — 있으면 SCENE 산문·제네릭 EXPRESSION을 대체 */
    sceneSpec?: SceneSpecForPrompt;
  },
): string {
  const worldBlock = buildWorldBuildingPromptBlock(character, options?.theme ?? "adventure");
  const useBible = storyBibleReadyForImagePrompt(storyBible);
  /* 🔴 사물 샷이면 캐릭터 블록을 «화풍 참조»로 바꾼다(위 `buildImageCharacterBlock` 주석).
     폴백 경로(스토리바이블 미비)도 같이 바꾼다 — 거기서도 「must maintain EXACT same appearance」가
     인물을 부른다. 표지(`buildCoverImagePrompt`)는 언제나 인물이 있으므로 건드리지 않는다. */
  const isObjectShotPage = options?.sceneSpec?.shot === "object";
  const characterBlock = useBible
    ? buildImageCharacterBlock(storyBible as ImageStoryBible, isObjectShotPage)
    : isObjectShotPage
    ? `
STYLE REFERENCE ONLY — NO CHARACTER ON THIS PAGE
This page has no character in it. Do NOT draw the character or any part of it.
The description below is here ONLY so the drawing style matches the other pages:
${character.description}
`
    : `
MAIN CHARACTER (must maintain EXACT same appearance):
${character.description}
`;

  /* 일관성 규칙(「The character must look IDENTICAL on every page … NEVER change: face shape…」)은
     인물이 없는 쪽에서 지킬 대상이 없다. 그대로 두면 «없는 인물»을 지키라는 말이 된다. */
  const consistencyBlock = useBible && !isObjectShotPage
    ? buildConsistencyRulesBlock(storyBible as ImageStoryBible)
    : "";

  const referenceNote = isObjectShotPage
    /* 사물 샷 — 초상은 **계속 첨부한다**(화풍의 유일한 참조라 떼면 사진으로 미끄러진다).
       대신 그것이 «누구를 그릴지»가 아니라 «어떻게 그릴지»의 표본이라고 말한다. */
    ? (options?.attachedReferencePortrait
      ? `
REFERENCE PORTRAIT — STYLE SAMPLE ONLY: The first image in this request is a portrait of the
character, attached ONLY to show the drawing style. This page has no character in it.
Copy its rendering, line quality, colour palette, shading and lighting — and nothing else.
Do NOT place the creature, any part of it, its clothes, its shadow or its reflection in this page.
Do NOT copy the portrait's plain white background, studio framing, or centered layout.
This page is a full-bleed 1:1 square illustration — the scene must fill all four edges.
`
      : "")
    : options?.attachedReferencePortrait
    ? `
REFERENCE PORTRAIT: The first image in this request is the official character portrait.
Copy ONLY character design — face, body, outfit, signature item, colors, art style.
Do NOT copy the portrait's plain white background, studio framing, or centered full-body layout.
This page is a full-bleed 1:1 square illustration — scene background must fill all four edges.
Only change pose, expression, framing, and action — the character design stays identical.
The location may differ from other pages; this page's scene description says where it happens.
`
    : referenceImageUrl || storyBible?.visualAnchor?.selectedImageUrl
    ? `
REFERENCE: Use the character design from the reference/cover image.
Keep the same face, colors, features, and overall appearance.
Only change the pose, expression, and framing to match this scene. Keep the same character
design and art style; this page's scene description says where it happens.
`
    : '';

  const safetyBlock = isObjectShotPage
    ? PAGE_ILLUSTRATION_SAFETY_BLOCK.replace(
      "- Consistent character design with the reference — same face, colors, outfit, proportions",
      OBJECT_SHOT_SAFETY_LINE,
    )
    : PAGE_ILLUSTRATION_SAFETY_BLOCK;
  const styleBlock = useBible
    ? `${safetyBlock}

RENDERING: The "ART STYLE (CONSISTENT ACROSS ALL PAGES)" block above is the SINGLE authority for the illustration medium. If the SCENE text mentions any other medium or technique (e.g. "watercolor", "hand-drawn"), ignore it and follow the ART STYLE block. Match its medium, line quality, shading, and texture exactly, keeping the same illustration technique as the character portrait.`
    : IMAGE_STYLE_TEMPLATE;

  /* CHARACTER LOCK(「MUST-PRESERVE — every detail below must match exactly: Hair/Eyes/Face…」)도
     같다. 이 블록은 «그 인물이 화면에 있을 때» 그를 고정하는 장치다 — 없는 쪽에선 부르는 말이 된다. */
  const lockSection = isObjectShotPage ? "" : buildPageLockSection(
    storyBible as { visualAnchor?: { appearance?: Record<string, string> }; characterName?: string } | undefined,
  );

  const settingBlock = buildSettingAnchorBlock(options?.setting);
  const helperBlock = buildHelperBlock(options?.helperAnchor, options?.helperReferenceAttached);
  // helpee 순번: helper 참조가 붙었으면 third, 아니면 second (첨부 순서 [주인공, helper?, helpee?, text])
  const helpeeBlock = buildHelperBlock(
    options?.helpeeAnchor,
    options?.helpeeReferenceAttached,
    options?.helperReferenceAttached ? "third" : "second",
  );

  const sceneSection = options?.sceneSpec
    // 쪽 번호를 실어 보낸다 — 하루의 흐름(LIGHT)을 그 쪽에 맞춘다.
    ? `${settingBlock ? settingBlock + "\n\n" : ""}${buildSceneBlock({ ...options.sceneSpec, page: pageNumber }, {
        heroAttached: options?.attachedReferencePortrait,
        helperAttached: options?.helperReferenceAttached,
        helpeeAttached: options?.helpeeReferenceAttached,
      })}`
    : `${settingBlock ? settingBlock + "\n\n" : ""}SCENE FOR THIS PAGE:
${pageSceneDescription}

EXPRESSION — MAKE THE EMOTION UNMISTAKABLE:
Render the character's facial expression and body language to vividly express THIS page's emotion (moderately exaggerated, picture-book style — never a neutral or mild default face). Identity stays constant (face shape, features, skin tone, hair, outfit, colors), but the EXPRESSION and pose must change to match the emotion — do NOT copy the neutral expression from the reference portrait. The main character's face must stay clearly visible and unobscured — never let side characters, props, or objects cover it.`;

  return `Create a children's storybook illustration for PAGE ${pageNumber} of ${STORYBOOK_PAGE_COUNT}.

${characterBlock}
${lockSection ? "\n" + lockSection + "\n" : ""}
${referenceNote}

${sceneSection}

${helperBlock ? helperBlock + "\n\n" : ""}${helpeeBlock ? helpeeBlock + "\n\n" : ""}${worldBlock}

${NO_TEXT_BLOCK}

${styleBlock}

${consistencyBlock}

${isObjectShotPage
    ? `CRITICAL: This page shows an object, not a character. Nothing alive from the story appears here.
The art style, palette and lighting stay IDENTICAL to the other pages — only the subject differs.`
    : `CRITICAL: The main character must look IDENTICAL to all other pages.
Same colors, same features, same design. The pose, expression, framing, action, and LOCATION
change page to page — this page's scene description says where it happens.`}`;
}

/**
 * Story Bible 기반 인라인 프롬프트 (generate-page-image용)
 */
export function buildInlinePagePrompt(
  imagePrompt: string,
  characterName: string,
  storyBible?: ImageStoryBible
): string {
  if (storyBible) {
    return `Children's storybook illustration.

================================
MAIN CHARACTER (STRICT - DO NOT CHANGE)
================================
Name: ${storyBible.characterName}
${storyBible.visualAnchor.description}

SIGNATURE FEATURES (must appear):
${storyBible.visualAnchor.signatureFeatures.map((f: string) => `- ${f}`).join('\n')}

ART STYLE: ${storyBible.visualAnchor.artStyle}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}
================================

SCENE: ${imagePrompt}

CONSISTENCY RULES:
${storyBible.consistencyRules.map((rule: string, i: number) => `${i + 1}. ${rule}`).join('\n')}

The character must look IDENTICAL to all other pages - same face, colors, features, design.
Only change pose, expression, and background.`;
  }
  
  // 폴백: 기본 프롬프트
  return `Children's storybook illustration, warm and friendly art style, suitable for kids ages 4-8. ${imagePrompt}. Character: ${characterName}. Bright, cheerful colors, soft lighting, safe and comforting atmosphere.`;
}

/**
 * 배치 페이지 프롬프트 생성 (전체 페이지)
 */
export function generatePagePromptsBatch(
  storyBible: ImageStoryBible,
  pages: Array<{ pageNumber: number; sceneDescription: string }>
): Array<{ pageNumber: number; prompt: string }> {
  const mainCharacter: MainCharacter = {
    name: storyBible.characterName,
    description: storyBible.visualAnchor.description,
    personality: storyBible.traits.join(', '),
    dream: '',
    traits: storyBible.traits,
    ability: storyBible.ability,
    imageUrl: storyBible.visualAnchor.selectedImageUrl
  };

  return pages.map(({ pageNumber, sceneDescription }) => ({
    pageNumber,
    prompt: buildPageImagePrompt(
      mainCharacter,
      pageNumber,
      sceneDescription,
      storyBible.visualAnchor.selectedImageUrl,
      storyBible
    )
  }));
}
