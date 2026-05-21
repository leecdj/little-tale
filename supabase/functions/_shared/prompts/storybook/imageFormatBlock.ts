/**
 * imageFormatBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L654-680 (## IMAGE PROMPT FORMAT)
 * 동작 100% 동일 보장
 */

import { STYLE_KIT } from "../../constants.ts";

export function buildImageFormatBlock(input: { effectiveCharacterAnchor: string }): string {
  const { effectiveCharacterAnchor } = input;
  return `${'═'.repeat(60)}
## IMAGE PROMPT FORMAT [STRICT]
${'═'.repeat(60)}

Every sceneDescription MUST follow this EXACT structure:

\`\`\`
[CHARACTER - COPY EXACTLY FROM ANCHOR]
${effectiveCharacterAnchor}

[EMOTION]
{emotion from outline: peaceful/curious/excited/etc}

[SCENE]  
{what character is doing, location}

[BACKGROUND]
{2-3 background elements}

[STYLE - COPY EXACTLY]
${STYLE_KIT.base}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

[NEGATIVE - COPY EXACTLY]
${STYLE_KIT.negative}
\`\`\``;
}
