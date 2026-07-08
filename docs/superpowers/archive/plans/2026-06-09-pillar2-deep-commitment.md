# Pillar ②-deep — Commitment Registry (Chekhov's Gun) Plan

> Executed inline. Pure logic TDD'd with `node --test`; wiring verified by grep. Spec C2.1 (the testable, high-value half).

**Goal:** Guarantee the child's own input survives into a coherent plot — every key entity the child created (mustInclude details, key characters, key locations) is actually introduced, and the **conflict seed pays off at the climax/resolution** (Chekhov's gun). When it doesn't, feed those misses into the existing ②-repair gate so the targeted pages get rewritten to include them.

**Why:** Research (foreshadow-payoff 2026, entity-tracking) — LLMs neglect set-ups and resolve conflicts inappropriately. The existing mustInclude check only LOGS "appears at all"; this upgrades it to "introduced + paid off" and ACTS on it via repair.

**Spec:** `2026-06-08-three-pillar-enforcement-design.md` C2.1 (commitment registry portion). Tension-curve automated prose check is intentionally SKIPPED (unreliable on free prose; the structure block already encodes climax position pp.14-17, and conflict-payoff-at-climax is enforced here instead).

**Branch:** `feat/pillar2-deep-commitment` (from main).

## Files
| File | Create/Modify | Responsibility |
|---|---|---|
| `supabase/functions/_shared/pipeline/commitmentRegistry.ts` | Create (pure) | build entity list from factPack; check introduction + conflict payoff |
| `.../commitmentRegistry.test.ts` | Create | `node:test` |
| `supabase/functions/generate-story-pages/index.ts` | Modify | feed commitment misses into the existing repair batch (extraIssues + climax pages) |

## Design
- `buildCommitmentEntities(factPack)` → `string[]` = mustInclude ∪ keyCharacters.name ∪ keyLocations (deduped, non-empty).
- `checkCommitments(pages, factPack)` → `{ missingEntities: string[]; conflictSeed: string; conflictResolved: boolean }`
  - missingEntities: entities whose (normalized) text appears in NO page.
  - conflictResolved: conflictSeed key chars appear in the **last third** of pages (climax/resolution).
  - Guards: undefined/empty factPack → `{ missingEntities: [], conflictSeed: "", conflictResolved: true }` (nothing to enforce).
- Wiring (inside the existing ②-repair block, before `selectRepairTargets`):
  - if missingEntities → `extraIssues.push("다음 요소를 자연스럽게 녹여 넣으세요: …")`
  - if conflictSeed && !conflictResolved → `extraIssues.push("갈등 '…'이 절정·해결에서 분명히 해소되어야 합니다")`
  - if either fails → push the last-third page numbers into `extraPageNumbers` (so repair runs on the climax/resolution region even if their scores passed).

## Verification
- `node --test commitmentRegistry.test.ts` green.
- grep wiring present. `npm test` all green.

## Out of scope
- Tension-curve prose validator (skipped — unreliable).
- but/therefore prompt enrichment (optional future; structure block already has arc5 + climax).
