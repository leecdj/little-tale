/**
 * validationBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L699-713 (## VALIDATION CHECKLIST)
 * 동작 100% 동일 보장
 */

import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { climaxBandLabel } from "../../pipeline/storyStructure.ts";

export function buildValidationBlock(input: { langName: string }): string {
  const { langName } = input;
  return `${'═'.repeat(60)}
## VALIDATION CHECKLIST
${'═'.repeat(60)}

Before output, verify:
✅ Exactly ${STORYBOOK_PAGE_COUNT} pages?
✅ mustInclude *ideas* woven in (not copy-pasted child sentences)?
✅ storyText matches level: sprout = 1-2 short sentences + onomatopoeia per page; strong = 2-3 sentences, cause-effect OK, max one short metaphor per page?
✅ No page with 4+ storyText sentences; no verbatim chat quotes; no moral spelled out?
✅ Outline beats followed exactly?
✅ Character visual IDENTICAL in all sceneDescriptions?
✅ Ability used in climax (pp.${climaxBandLabel()})?
✅ Ability discovery + practice + mastery implemented (if ability exists)?
✅ All content child-safe?
✅ sceneDescriptions in English, storyText in ${langName}?
✅ World & cast rules respected (human vs animal vs fantasy vs custom) for every named or visible character?`;
}
