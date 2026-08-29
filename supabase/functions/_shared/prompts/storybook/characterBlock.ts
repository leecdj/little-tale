/**
 * characterBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본:
 * - storybook.ts L518-533 (## CHARACTER ANCHOR + worldContext + personalityGuide)
 * - storybook.ts L460-476 (## ⚡ ABILITY ARC RULES — 조건부, character.ability 있을 때)
 *
 * 동작 100% 동일 보장.
 * ABILITY ARC는 3-step (Discovery / Practice / Mastery), 조건부.
 */

import type { MainCharacter } from "../../types.ts";
import { climaxBandLabel } from "../../pipeline/storyStructure.ts";

export function buildCharacterAnchorBlock(input: {
  character: MainCharacter;
  effectiveCharacterAnchor: string;
  worldContext: string;
  personalityGuide: string;
}): string {
  const { character, effectiveCharacterAnchor, worldContext, personalityGuide } = input;
  return `${'═'.repeat(60)}
## CHARACTER ANCHOR [COPY TO ALL IMAGE PROMPTS]
${'═'.repeat(60)}

\`\`\`
${effectiveCharacterAnchor}
\`\`\`

Character Details:
- Name: ${character.name}
- Personality: ${character.personality}
- Dream: ${character.dream}
${character.ability ? `- ⭐ Special Ability: ${character.ability} (MUST be key to solving climax on pp.${climaxBandLabel()})` : ''}

${worldContext}

${personalityGuide}`;
}

/**
 * ABILITY ARC RULES — 3-step (Discovery / Practice / Mastery)
 * character.ability 없으면 빈 문자열 반환
 */
export function buildAbilityArcRulesBlock(input: { character: MainCharacter }): string {
  const { character } = input;
  if (!character.ability) return '';
  return `
${'═'.repeat(60)}
## ⚡ ABILITY ARC RULES [CRITICAL]
${'═'.repeat(60)}

The protagonist has a special ability: "${character.ability}".

You MUST implement a 3-step ability arc across the 15 pages:
1) Discovery (early): Introduce the ability naturally (around pages 3-6).
2) Practice (middle): Use the ability in 1-2 small stakes moments (around pages 7-14).
   - Include one small mistake/overshoot and a correction (child-safe).
3) Mastery (climax): The ability MUST be the key to solving the main problem (pages 10-12).

Hard constraints:
- The ability must be explicitly mentioned in storyText at least 3 times total (Discovery/Practice/Mastery).
- If Outline20 includes an "⚡ abilityMoment" for a page, you MUST reflect it on that page.
`;
}
