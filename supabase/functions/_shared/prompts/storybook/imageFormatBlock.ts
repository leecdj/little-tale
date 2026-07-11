/**
 * imageFormatBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L654-680 (## IMAGE PROMPT FORMAT)
 * 동작 100% 동일 보장
 */

import { STYLE_KIT, EMOTION_GUIDE } from "../../constants.ts";

// 감정→표정 가이드 한 줄 (gpt-4o가 [EMOTION+EXPRESSION]을 생생·과장되게 쓰도록). EMOTION_GUIDE 부활(2026-07-10 표정 mild/AI풍 교정).
const EXPRESSION_GUIDE_LINE = Object.entries(EMOTION_GUIDE).map(([e, d]) => `${e}=${d}`).join("; ");

export function buildImageFormatBlock(input: { effectiveCharacterAnchor: string }): string {
  const { effectiveCharacterAnchor } = input;
  return `${'═'.repeat(60)}
## IMAGE PROMPT FORMAT [STRICT]
${'═'.repeat(60)}

Every sceneDescription MUST follow this EXACT structure:

\`\`\`
[CHARACTER - COPY EXACTLY FROM ANCHOR]
${effectiveCharacterAnchor}

[EMOTION + EXPRESSION]
{emotion from outline}. Then describe a VIVID, clearly-readable facial expression AND body language for this emotion — moderately exaggerated for a picture book, never neutral or subtle. Expression guide: ${EXPRESSION_GUIDE_LINE}

[SCENE]
{what character is doing, location}

[SIDE CHARACTERS - keep identical across all pages]
{For EACH side character present in this scene, copy their exact appearance from the
 FACT PACK keyCharacters: name + hair/eyes/outfit/accessories/signature.
 Use the SAME description every page they appear (e.g. a friend's red scarf, a fox's
 white-tipped tail). If no side character is in this scene, write "none".}

[BACKGROUND]
{2-3 background elements}

[STYLE - COPY EXACTLY]
${STYLE_KIT.baseNeutral}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

[NEGATIVE - COPY EXACTLY]
${STYLE_KIT.negative}
\`\`\``;
}
