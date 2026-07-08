# Pillar ②-prompt — Few-shot De-homogenization Plan

> Executed inline (prompt-content change; no unit-testable pure logic). Verification is structural (grep) + diff review.

**Goal:** Stop every child's story from converging to the same "포포/루비 + 빛 + 회색 고양이 + 바람" plot by replacing the single-plot masterwork few-shot with **technique-isolated micro-examples on diverse subjects + an explicit "do not copy the plot" warning**. This is the high-value half of Pillar ② (C2.2) — it directly protects "the book the CHILD made".

**Spec:** `2026-06-08-three-pillar-enforcement-design.md` — C2.2. Research basis: full-story exemplars cause plot bleed/homogenization (2026); teach STYLE via technique-isolated snippets + rubric, not a single concrete plot.

**Branch:** `feat/pillar2-prompt-fewshot` (from main).

## Re-verification finding (corrects the spec's C2.0 assumption)
- 🔧 **C2.0 was a false alarm.** `SPROUT_SPREADS`/`STRONG_SPREADS` are NOT injected into `buildStorybookSystemPrompt` — only re-exported (`prompts/index.ts`, `storybook.ts`) with no consumer. The live prompt uses `structureBlock` (arc5, Climax Act4 pp.14-17) + `outline20` (climax ~p14), which **agree**. There is no runtime climax contradiction.
- Therefore C2.0 reduces to dead-code cleanup (spreads re-exports, `koreanMasterworkPatterns.ts`, `koreanRhythm.ts` — all zero importers). **Flagged for a separate `chore/dead-code` branch**, not done here (low value, avoid mixing).

## Change (this branch)
- File: `supabase/functions/_shared/prompts/storybook/writingRulesBlock.ts`
- Replace the **sprout** "명작 Few-shot 예시" block (the 포포+빛+고양이 plot, ~L111-149) with 6 technique-isolated sprout snippets on 6 different subjects (의성어 리듬 / 다감각 / show-don't-tell / 대사 / 페이지 hook / 비유) + a bold ⚠️ "이건 기법 견본일 뿐, 소재·플롯 복제 금지, 아이 이야기로 쓰라" warning.
- Replace the **strong** "명작 Few-shot 예시" block (루비+빛+고양이 plot, ~L209-244) with 6 deeper technique snippets on 6 different subjects (내면을 풍경에 / 망설임 갈등 / 시적 장문 / 대사 속 관계 / 깨달음 / 페이지 hook) + the same warning.
- Keep the surrounding rules (절대 금지, 변환 예시, 분량 등) intact.

## Verification
- `grep -c "회색 고양이" writingRulesBlock.ts` → 0 (single-plot anchor removed).
- The new blocks contain ≥5 distinct subjects each (no single recurring plot noun).
- `npm test` still 32/32 (no logic touched).
- Diff review by user before merge.

## Out of scope
- C2.1 Pass-1 enrichment (tension curve + commitment registry) → `pillar2-deep`.
- Dead-code deletion → `chore/dead-code`.
