/**
 * 이미지 생성 프롬프트 모듈
 * Story Bible 시스템 - 캐릭터 일관성을 위한 Visual Anchor
 */

import { STYLE_KIT, THEME_CONFIG } from "../constants.ts";
import type { MainCharacter, StoryTheme, ImageStoryBible } from "../types.ts";
import { buildWorldBuildingPromptBlock } from "../worldBuilding.ts";
import { buildPageLockSection } from "./pageLockSection.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { createSideCharacter, buildSideCharacterLockBlocks } from "../pipeline/sideCharacterRegistry.ts";
import type { PortraitAppearance } from "../pipelineTypes.ts";

/** Story Bible이 있을 때는 워터컬러 STYLE_KIT과 캐릭터 화풍(3D/애니/크레용)이 충돌하지 않게 안전·구도만 유지 */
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
export function buildImageCharacterBlock(storyBible: ImageStoryBible): string {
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
};

/** CAST MANIFEST — 등장인물 단일 소스. 참조 순번은 실제 첨부 순서를 따른다 — [hero, helper, helpee] 중
 *  첨부된 것만 순서대로 FIRST/SECOND/THIRD를 받는다(미첨부 슬롯은 순번을 소비하지 않음). */

/**
 * [S3 2026-08-04] 카메라 지시. **"카메라만 움직인다"를 매번 못 박는 것이 핵심** —
 * 샷만 바꾸라고 하면 모델이 "다른 장면"으로 이해해 화풍·인물 디자인까지 흔든다.
 * 설계: docs/superpowers/specs/2026-08-04-image-shot-system-design.md §5.4
 */
const SHOT_SENTENCE: Record<string, string> = {
  establishing: "wide establishing shot from a distance — the setting is the subject; the character occupies roughly one fifth of the frame",
  full: "full shot — the character's whole body is visible, mid-action",
  medium: "medium shot from the waist up — face and hands both readable",
  close: "close-up — the face (or the single object being held) fills much of the frame",
  high: "high angle looking down — the character appears small and enclosed by the surroundings",
  low: "low angle looking up — the subject towers over the viewer",
  object: "still-life close-up of the object alone — NO characters anywhere in the frame",
};

export function buildCameraBlock(shot?: string): string {
  const sentence = shot ? SHOT_SENTENCE[shot] : undefined;
  if (!sentence) return "";
  return `
================================
CAMERA — THIS PAGE ONLY
================================
${sentence}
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
  const crowdLine =
    spec.cast.length === 0
      ? `BACKGROUND CROWD: NONE — no people, animals, or figures anywhere in the frame,
including the far background. The frame contains the object and its surroundings only.`
      : spec.crowd === "distant-few"
      ? "BACKGROUND CROWD: a few tiny, blurred figures far in the distance are allowed — no faces, no focus."
      : `BACKGROUND CROWD: NONE — beyond the SCENE CAST listed above, NO additional characters anywhere.
"Additional" means anyone NOT on that numbered list. Every character ON the list must still be drawn.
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
  const cameraBlock = buildCameraBlock(spec.shot);
  // [S3] 사물샷 — 인물이 0명인 정상 장면. "명단의 모두를 그려라"가 성립하지 않으므로 블록을 갈아 끼운다.
  const castBlock = spec.cast.length === 0
    ? `================================
SCENE CAST — NO CHARACTERS (STRICT)
================================
This page shows the object alone. Render NO person, no animal, no creature, no hands,
no silhouette, no reflection of anyone. The object itself is the entire subject.`
    : `================================
SCENE CAST — EXACTLY ${spec.cast.length} CHARACTER${spec.cast.length !== 1 ? "S" : ""} (STRICT)
================================
This scene contains EXACTLY the characters listed below and NO ONE else.
Do NOT invent or add any other character, animal, or person.
Equally: do NOT omit anyone on this list — every numbered character MUST be visible in the frame.
${lines.join("\n")}${subjectLock}`;

  return `
${castBlock}
${crowdLine}

SCENE ACTION: ${spec.action}
${spec.place ? `PLACE: ${spec.place}` : ""}
${fixedVisuals ? `${fixedVisuals}\n` : ""}${moodBlock}
================================${cameraBlock ? `\n\n${cameraBlock}` : ""}`.trim();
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
  const characterBlock = useBible
    ? buildImageCharacterBlock(storyBible as ImageStoryBible)
    : `
MAIN CHARACTER (must maintain EXACT same appearance):
${character.description}
`;

  const consistencyBlock = useBible
    ? buildConsistencyRulesBlock(storyBible as ImageStoryBible)
    : "";

  const referenceNote = options?.attachedReferencePortrait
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

  const styleBlock = useBible
    ? `${PAGE_ILLUSTRATION_SAFETY_BLOCK}

RENDERING: The "ART STYLE (CONSISTENT ACROSS ALL PAGES)" block above is the SINGLE authority for the illustration medium. If the SCENE text mentions any other medium or technique (e.g. "watercolor", "hand-drawn"), ignore it and follow the ART STYLE block. Match its medium, line quality, shading, and texture exactly, keeping the same illustration technique as the character portrait.`
    : IMAGE_STYLE_TEMPLATE;

  const lockSection = buildPageLockSection(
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
    ? `${settingBlock ? settingBlock + "\n\n" : ""}${buildSceneBlock(options.sceneSpec, {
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

CRITICAL: The main character must look IDENTICAL to all other pages.
Same colors, same features, same design. The pose, expression, framing, action, and LOCATION
change page to page — this page's scene description says where it happens.`;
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
 * 배치 페이지 프롬프트 생성 (20페이지 전체)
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
