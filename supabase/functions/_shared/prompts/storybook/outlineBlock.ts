/**
 * outlineBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본:
 * - storybook.ts L388-413 (outlineSection + outlineUsageGuide)
 * - storybook.ts L416-424 (mustIncludeSection)
 * - storybook.ts L427-435 (factPackSection)
 * - storybook.ts L438-452 (storyBibleSection)
 *
 * 모두 조건부 — 입력이 없으면 빈 문자열 반환.
 * 동작 100% 동일 보장.
 */

import type { PageOutline, FactPack, StoryBible, MainCharacter } from "../../types.ts";
import { anchorsFor } from "../../pipeline/storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";

/**
 * outline20 표 (L388-395, L607)
 * 원본은 outlineSection과 outlineUsageGuide를 별도 `${...}` 보간으로 사용 →
 * 둘 다 미존재 시 빈 보간이 2개 → byte-identity를 위해 두 함수로 분리.
 */
export function buildOutlineSection(input: { outline20?: PageOutline[]; v2?: boolean }): string {
  const { outline20, v2 } = input;
  if (!outline20) return '';
  return `
## 📝 OUTLINE20 [MUST FOLLOW EXACTLY]

You MUST follow this outline. Do NOT deviate.${v2 ? `
⚑ STORY_GEN_V2: **각 페이지의 역할(role)·인과(causal)·테마(theme)를 반드시 지켜라.**
- role대로 장면을 써라(climax=절정, darkest=가장 어두운). causal="앞 페이지의 결과로" 이어라(우연 X).
- theme를 그 페이지 사건으로 드러내라. 복선(⏳)이 있으면 그 페이지에서 심어라.` : ''}

${outline20.map(p =>
  `| Page ${p.page} | Phase ${p.phase} | Act ${p.storyAct ?? '?'} | T:${p.tensionLevel ?? '?'} | ${p.visualMood ?? '?'} | ${p.beat} | ${p.emotion} |${p.nextPageHook ? ' 🪝hook' : ''}${p.abilityMoment ? ` ⚡${p.abilityMoment}` : ''}${v2 ? ` | role:${p.pageRole ?? '?'}${p.causalLink ? ` | causal:${p.causalLink}` : ''}${p.thematicElement ? ` | theme:${p.thematicElement}` : ''}${p.foreshadowing ? ` | ⏳→p${p.foreshadowing.payoffPage}:${p.foreshadowing.hint}` : ''}` : ''}`
).join('\n')}
`;
}

/**
 * outline20 활용 가이드 (L400-413, L609)
 */
export function buildOutlineUsageGuide(input: { outline20?: PageOutline[] }): string {
  const { outline20 } = input;
  if (!outline20) return '';
  return `

## 📋 OUTLINE20 활용 가이드 [필수]

위 outline20 표의 각 페이지마다 다음을 본편 글에 반영:

1. **Act/Phase**: 그 페이지의 5막 위치 (Act 1=Setup, Act 4=Climax 등)에 맞는 톤
2. **T:N (Tension Level 1-10)**: 페이지 긴장도 — 문장 호흡과 감정 강도 조절
   - T:2-3 = 평온 (긴 문장, 부드러운 감각)
   - T:5-7 = 상승 (의문, 발견, 활동적)
   - T:8-10 = 절정 (짧은 문장, 강렬한 감정, 결정적 순간)
3. **mood (visualMood)**: 색감/조명 키워드 — 본편 글의 분위기 + 이미지 prompt 직접 영향
4. **beat**: 핵심 장면 — 그대로 복붙 X, 작가로서 그림책 산문으로 재창작
5. **🪝hook**: 이 표시가 있는 페이지는 끝 문장에 다음 페이지 욕망 유도 (위 hookPatterns 활용)
6. **⚡ability**: 능력 발현 페이지 — ABILITY ARC RULES 준수
`;
}

/**
 * mustInclude 5개 (L416-424)
 */
export function buildMustIncludeSection(input: { factPack?: FactPack }): string {
  const { factPack } = input;
  if (!factPack?.mustInclude) return '';
  return `
## 🎯 MUST INCLUDE [CRITICAL - From Child's Answers]

These ideas from the child's choices MUST appear in the story (woven in picture-book prose):
${factPack.mustInclude.map((item, i) => `${i + 1}. "${item}"`).join('\n')}

⚠️ If the *ideas* are missing, the story fails quality check.
⚠️ Do NOT paste the child's wording verbatim — rewrite in level-appropriate storyText (see WRITING RULES).
`;
}

/**
 * Fact pack context (L427-435)
 */
export function buildFactPackSection(input: { factPack?: FactPack; v2?: boolean }): string {
  const { factPack, v2 } = input;
  if (!factPack) return '';
  const sideChars = (factPack.keyCharacters ?? [])
    .map((c) => {
      const a = c.appearance;
      const look = a
        ? [a.hair, a.eyes, a.outfit, a.accessories, a.signature].filter(Boolean).join(', ')
        : '';
      const rel = c.relationship ? `, ${c.relationship}` : '';
      return `  - ${c.name} (${c.role}${rel})${look ? ` — KEEP IDENTICAL: ${look}` : ''}`;
    })
    .join('\n');
  const base = `
## 📦 FACT PACK [Story Context]

- Goal: ${factPack.protagonistGoal}
- Dream: ${factPack.dream}
- Key Locations: ${factPack.keyLocations?.join(', ') || 'N/A'}
- Conflict: ${factPack.conflictSeed}
${factPack.magicalRule ? `- Magic Rule: ${factPack.magicalRule}` : ''}
${sideChars ? `- Side Characters (use the SAME look every page they appear):\n${sideChars}` : ''}
`;
  // STORY_GEN_V2: 이야기 등뼈+씨앗+성격을 작가에 전달(orphan 해소). OFF는 base 그대로 = byte-동일.
  return v2 ? base + buildBackboneBlock(factPack) : base;
}

/** STORY_GEN_V2 — 이야기 등뼈(기승전결) + 아이 씨앗 + 성격을 작가에게 전달.
 *  spine 슬롯을 결정론 페이지 앵커에 묶어 절정 위치가 pageRole(p15)과 어긋나지 않게 한다. */
function buildBackboneBlock(factPack: FactPack): string {
  const spine = factPack.storySpine;
  const seeds = factPack.childElements ?? [];
  const personality = factPack.protagonistPersonality;
  if (!spine && seeds.length === 0 && !personality) return '';
  // 🔴 등뼈의 쪽 번호는 **그 장수의 앵커**다. 리터럴로 두면 10장에서 «절정은 p11»이라고
  //    시키게 되고, 그건 없는 쪽이다. 회수 앵커는 10장 골격에서 폐지됐으므로(ADR-0047),
  //    그 장수에 회수 쪽이 없으면 «되울림»을 요구하지 않고 마지막 쪽의 여운만 남긴다 —
  //    없는 쪽을 가리키는 것도, 요구를 조용히 지우는 것도 아니게.
  const A = anchorsFor();
  const codaLine = A.circleBack !== null
    ? `- 여운(p${A.circleBack}, 첫 장면 되울림): ${spine?.coda ?? ''}`
    : `- 여운(p${STORYBOOK_PAGE_COUNT}, 마지막 쪽): ${spine?.coda ?? ''}`;
  const spineBlock = spine ? `
## 🦴 STORY BACKBONE (등뼈 — 이 기승전결 순서대로 쓰되, 문장은 네가 창작)
- 기(목표, p1-${A.inciting - 1}): ${spine.goal} · 배경: ${spine.setup}
- 발단(p${A.inciting}): ${spine.incitingIncident}
- 승(갈등): ${spine.conflict}
- 시련(시도): ${(spine.attempts ?? []).join(' → ')}
- 가장 어두운 순간(p${A.darkest}): 절정 직전 최대 위기
- 전(절정, p${A.climax}에서 일어남): ${spine.climax}
- 결(해소): ${spine.payoff}
${codaLine}` : '';
  const seedsBlock = seeds.length ? `
## 🌱 STORY SEEDS (아이가 만든 재료 — 반드시 플롯을 끌 것. 장식·나열 금지)
${seeds.join(', ')}` : '';
  const personaBlock = personality ? `
주인공 성격(매 페이지 행동·선택으로 드러낼 것): ${personality}` : '';
  return `${spineBlock}${seedsBlock}${personaBlock}\n`;
}

/**
 * Story Bible (L438-452)
 */
export function buildStoryBibleSection(input: {
  storyBible?: StoryBible;
  character: MainCharacter;
}): string {
  const { storyBible } = input;
  if (!storyBible) return '';
  return `
## 📘 STORY BIBLE [HIGHEST PRIORITY FOR CONSISTENCY]

- Character visual anchor (EN): ${storyBible.characterAnchor.visualDescription}
- Personality anchor: ${storyBible.characterAnchor.personality}
- Traits: ${(storyBible.characterAnchor.traits || []).join(', ') || 'N/A'}
${storyBible.characterAnchor.ability ? `- Ability: ${storyBible.characterAnchor.ability}` : ''}
${storyBible.characterAnchor.abilityArc ? `
- Ability Arc:
  - Discovery: ${storyBible.characterAnchor.abilityArc.discovery}
  - Practice: ${storyBible.characterAnchor.abilityArc.practice}
  - Mastery: ${storyBible.characterAnchor.abilityArc.mastery}` : ''}

Hard rule:
- If Story Bible conflicts with guessed/default description, ALWAYS follow Story Bible.
`;
}
