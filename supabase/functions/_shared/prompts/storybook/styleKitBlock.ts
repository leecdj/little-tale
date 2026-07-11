/**
 * styleKitBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L591-605 (## GLOBAL STYLE KIT) + L640-643 (## LEVEL GUIDE)
 * 동작 100% 동일 보장
 */

import { STYLE_KIT } from "../../constants.ts";
import type { WriterLevel } from "../../types.ts";
import { getLevelGuide } from "../core.ts";

export function buildStyleKitBlock(): string {
  return `${'═'.repeat(60)}
## GLOBAL STYLE KIT [COPY TO ALL IMAGE PROMPTS]
${'═'.repeat(60)}

\`\`\`
${STYLE_KIT.baseNeutral}

Palette: ${STYLE_KIT.palette}
Lighting: ${STYLE_KIT.lighting}
Composition: ${STYLE_KIT.composition}

Scene style unity (CRITICAL):
${STYLE_KIT.sceneStyleUnity}

NEGATIVE: ${STYLE_KIT.negative}
\`\`\``;
}

export function buildLevelGuideBlock(input: { level: WriterLevel }): string {
  const { level } = input;
  return `${'═'.repeat(60)}
## LEVEL GUIDE — 이 레벨의 문체 DNA
${'═'.repeat(60)}

${getLevelGuide(level)}`;
}
