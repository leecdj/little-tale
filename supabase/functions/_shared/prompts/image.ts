/**
 * 이미지 생성 프롬프트 모듈
 * Story Bible 시스템 - 캐릭터 일관성을 위한 Visual Anchor
 */

import { STYLE_KIT, THEME_CONFIG } from "../constants.ts";
import type { MainCharacter, StoryTheme, ImageStoryBible } from "../types.ts";

// ============================================================
// 이미지 스타일 템플릿
// ============================================================

/**
 * 기본 이미지 스타일 템플릿 - STYLE_KIT과 통합
 */
export const IMAGE_STYLE_TEMPLATE = `
Style: ${STYLE_KIT}
- Safe and appropriate for children ages 4-10
- Square aspect ratio (1:1)
- NO text, NO UI elements, NO watermarks in the illustration
- Consistent character design throughout
`.trim();

// ============================================================
// Story Bible 기반 프롬프트 빌더
// ============================================================

/**
 * Story Bible 기반 Character Block 생성
 * 모든 이미지 프롬프트에 포함되어 일관성 유지
 */
export function buildImageCharacterBlock(storyBible: ImageStoryBible): string {
  const { visualAnchor, characterName, traits, ability } = storyBible;
  
  return `
================================
MAIN CHARACTER (STRICT - DO NOT CHANGE)
================================
Name: ${characterName}
${visualAnchor.description}

SIGNATURE FEATURES (must appear in EVERY image):
${visualAnchor.signatureFeatures.map((f: string) => `- ${f}`).join('\n')}

PERSONALITY EXPRESSION:
${traits.map((t: string) => `- ${t}`).join('\n')}
${ability ? `- Special ability visual hint: ${ability}` : ''}

ART STYLE (CONSISTENT ACROSS ALL PAGES):
${visualAnchor.artStyle}

REFERENCE IMAGE: Use the character design from the selected image.
Keep the EXACT same face, body shape, colors, clothing, and overall appearance.
================================
`.trim();
}

/**
 * Consistency Rules Block - 모든 프롬프트에 추가
 */
export function buildConsistencyRulesBlock(storyBible: ImageStoryBible): string {
  return `
================================
CONSISTENCY RULES (CRITICAL)
================================
${storyBible.consistencyRules.map((rule: string, i: number) => `${i + 1}. ${rule}`).join('\n')}

IMPORTANT:
- The character must look IDENTICAL on every page
- Only change: pose, expression, and scene/background
- NEVER change: face shape, body proportions, colors, clothing style
================================
`.trim();
}

// ============================================================
// 커버 & 페이지 이미지 프롬프트
// ============================================================

/**
 * 커버 이미지 프롬프트 생성
 */
export function buildCoverImagePrompt(
  character: MainCharacter,
  theme: StoryTheme,
  finalTitle: string,
  coverSceneDescription: string,
  storyBible?: ImageStoryBible
): string {
  const themeDesc = THEME_CONFIG[theme]?.en || 'adventure';
  
  // Story Bible이 있으면 Character Block 사용
  const characterBlock = storyBible 
    ? buildImageCharacterBlock(storyBible)
    : `
MAIN CHARACTER:
${character.description}
Personality: ${character.personality}
`;

  const consistencyBlock = storyBible 
    ? buildConsistencyRulesBlock(storyBible)
    : '';

  return `Create a magical children's storybook COVER illustration.

${characterBlock}

THEME: ${themeDesc}
TITLE: "${finalTitle}" (DO NOT include text in the image)

SCENE: ${coverSceneDescription}

${IMAGE_STYLE_TEMPLATE}

${consistencyBlock}

This is the COVER IMAGE that sets the character's visual identity for the entire 20-page book.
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
  storyBible?: ImageStoryBible
): string {
  // Story Bible이 있으면 Character Block 사용
  const characterBlock = storyBible 
    ? buildImageCharacterBlock(storyBible)
    : `
MAIN CHARACTER (must maintain EXACT same appearance):
${character.description}
`;

  const consistencyBlock = storyBible 
    ? buildConsistencyRulesBlock(storyBible)
    : '';

  const referenceNote = referenceImageUrl || storyBible?.visualAnchor?.selectedImageUrl
    ? `
REFERENCE: Use the character design from the reference/cover image.
Keep the same face, colors, features, and overall appearance.
Only change the pose, expression, and background to match this scene.
`
    : '';

  return `Create a children's storybook illustration for PAGE ${pageNumber} of 20.

${characterBlock}

${referenceNote}

SCENE FOR THIS PAGE:
${pageSceneDescription}

${IMAGE_STYLE_TEMPLATE}

${consistencyBlock}

CRITICAL: The main character must look IDENTICAL to all other pages.
Same colors, same features, same design. Only the pose, expression, and scene should change.`;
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
