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
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { bandLabel } from "../../pipeline/outlineComposer.ts";
import { abilityArcFor } from "../core.ts";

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
  // 🔴 여기 적혀 있던 쪽 번호(3-6 / 7-14 / 10-12)는 **`core.ts`의 능력 아크 단일 소스와 달랐다**
  //    (1-5 / 6-9 / 10-12). 그런데 두 블록은 `storybook.ts:175-176`에서 **연이어 같은 프롬프트에
  //    실린다** — 작가가 모순된 두 아크를 동시에 받고 있었다. 게다가 practice가 p14까지 뻗어
  //    mastery(10-12)를 덮고 절정을 지나쳤다. 단일 소스로 합친다.
  //    ⚠️ 이 커밋은 15장 프롬프트 산출물을 **의도적으로 바꾼다**(이 슬라이스의 유일한 의도적 변경).
  const arc = abilityArcFor(STORYBOOK_PAGE_COUNT);
  return `
${'═'.repeat(60)}
## ⚡ ABILITY ARC RULES [CRITICAL]
${'═'.repeat(60)}

The protagonist has a special ability: "${character.ability}".

You MUST implement a 3-step ability arc across the ${STORYBOOK_PAGE_COUNT} pages:
1) Discovery (early): Introduce the ability naturally (around pages ${bandLabel(arc.discovery)}).
2) Practice (middle): Use the ability in 1-2 small stakes moments (around pages ${bandLabel(arc.practice)}).
   - Include one small mistake/overshoot and a correction (child-safe).
3) Mastery (climax): The ability MUST be the key to solving the main problem (pages ${bandLabel(arc.mastery)}).

Hard constraints:
- The ability must be explicitly mentioned in storyText at least 3 times total (Discovery/Practice/Mastery).
- If Outline20 includes an "⚡ abilityMoment" for a page, you MUST reflect it on that page.
`;
}
