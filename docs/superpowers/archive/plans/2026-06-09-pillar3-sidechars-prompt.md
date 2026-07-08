# Pillar ③-sidechars (prompt slice) — Side-Character Appearance Lock in imagePrompt

> Safe backend-only slice of C3.3. Executed inline (prompt-content). The full dedicated-portrait + Vision + reference-image flow is deferred to a fresh session (it requires frontend PreviewStory data-flow changes — corruption-prone in the current Cursor environment).

**Goal:** Stop side characters (friends, animals, fairies) from drifting every page by (a) rendering `factPack.keyCharacters` with their appearance into the storybook FACT PACK section, and (b) instructing the page-image-prompt writer to copy each present side character's exact look identically on every page.

**Why this slice:** `generate-images` receives NO side-character data (registry unwired; storyBible carries none), and adding it requires frontend changes that the current environment keeps corrupting. But `generate-story-pages` already holds `factPack.keyCharacters` and writes each page's `imagePrompt` — so locking side-char appearance INTO that imagePrompt is a zero-risk backend-only win that flows through to `generate-images` unchanged.

**Spec:** C3.3 (soft/prompt portion). Full portrait flow → follow-on `pillar3-sidechars-portrait` (needs: per-side-char portrait gen + Vision extract + reference threading + ≤5-person cap + PreviewStory wiring).

**Branch:** `feat/pillar3-sidechars-prompt` (from main).

## Changes
- `outlineBlock.ts` `buildFactPackSection`: render `keyCharacters` with `appearance` (hair/eyes/outfit/accessories/signature) under "Side Characters (use the SAME look every page)". Previously keyCharacters were NOT in the prompt at all.
- `imageFormatBlock.ts`: add a `[SIDE CHARACTERS - keep identical across all pages]` section to the strict sceneDescription format, telling the writer to copy each present side character's exact appearance (or "none").

## Verification
- grep both sections present. `npm test` 38/38 (no logic touched).
- Real check: generate a book with a named side character (e.g. a fox friend) and confirm its look stays consistent across pages.

## Limitation (honest)
This is a SOFT lock (LLM-dependent text), not a hard reference-image lock. It's strictly better than the current zero treatment, but the robust fix is the dedicated-portrait flow (follow-on). Effectiveness also depends on `chat-summary-titles` actually populating `keyCharacters[].appearance` (it is instructed to in `summary.ts`, but it's LLM-dependent).
