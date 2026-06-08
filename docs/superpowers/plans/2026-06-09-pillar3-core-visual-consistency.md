# Pillar ③-core Visual Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the protagonist look identical and every page render at a fixed 3:4 size, by (a) injecting the precise Vision-extracted CHARACTER LOCK block into every page prompt, (b) enforcing the reference portrait, (c) forcing aspect ratio via the Gemini API config (not prompt text), and (d) converting negative phrasing to positive framing per Google's guidance.

**Architecture:** The character-lock machinery already exists (`buildCharacterLockBlock` extracts/formats an 8-field appearance) but is **never injected** into page prompts, and aspect ratio is **text-only and self-contradictory**. This plan wires the existing lock into `buildPageImagePrompt` and adds `generationConfig.imageConfig.aspectRatio` to the `generate-images` request body. No new generation flow. Pure string/builder logic is extracted into import-free helpers and unit-tested with `node --test`.

**Tech Stack:** Supabase Edge Functions (Deno); Gemini image API (`gemini-3.1-flash-image-preview` primary, `gemini-2.5-flash-image` fallback); `node:test` for pure-logic tests.

**Spec:** `docs/superpowers/specs/2026-06-08-three-pillar-enforcement-design.md` — Pillar ③ items **C3.1, C3.2, C3.4, C3.6**. (C3.3 side characters and C3.5 world anchor are separate follow-on plans because they introduce new generation flows.)

**Branch:** `feat/pillar3-core-visual-consistency` (create from `main` AFTER Pillar ① is merged).

**Research grounding (from spec):** Gemini supports `generationConfig.imageConfig.aspectRatio` (3:4 universally supported) and up to 14 reference images / 5 consistent people. Negative prompts are discouraged — use positive framing. No seed — consistency = same reference + same lock prompt.

---

## File Structure

| File | Create/Modify | Responsibility |
|---|---|---|
| `supabase/functions/_shared/prompts/imageGenerationConfig.ts` | Create (pure) | builds the `generationConfig.imageConfig` object (aspect ratio + size) |
| `supabase/functions/_shared/prompts/imageGenerationConfig.test.ts` | Create | `node:test` unit tests |
| `supabase/functions/_shared/prompts/pageLockSection.ts` | Create (pure) | derives the CHARACTER LOCK section string from a story bible (or "" if no appearance) |
| `supabase/functions/_shared/prompts/pageLockSection.test.ts` | Create | `node:test` unit tests |
| `supabase/functions/_shared/prompts/image.ts` | Modify | inject lock section into `buildPageImagePrompt`; positive-framing the safety/consistency blocks |
| `supabase/functions/generate-images/index.ts` | Modify | add `generationConfig` to request body; treat missing reference as a logged warning |

---

## Task 1: C3.4 — Force aspect ratio via API config (pure builder first)

Aspect ratio is currently text-only and contradictory ("1:1 square" in page prompt vs "1024x1792" in portrait). Add the documented `generationConfig.imageConfig.aspectRatio` so the API fixes the size deterministically.

**Files:**
- Create: `supabase/functions/_shared/prompts/imageGenerationConfig.ts`
- Create: `supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`
- Modify: `supabase/functions/generate-images/index.ts:144-151`

- [ ] **Step 1: Write the failing test**

Create `supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildImageGenerationConfig } from "./imageGenerationConfig.ts";

test("page type yields a 3:4 portrait imageConfig", () => {
  const cfg = buildImageGenerationConfig("page");
  assert.equal(cfg.imageConfig.aspectRatio, "3:4");
});
test("cover type yields a 3:4 portrait imageConfig", () => {
  const cfg = buildImageGenerationConfig("cover");
  assert.equal(cfg.imageConfig.aspectRatio, "3:4");
});
test("config is a plain serializable object (no functions)", () => {
  const cfg = buildImageGenerationConfig("page");
  assert.deepEqual(JSON.parse(JSON.stringify(cfg)), cfg);
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`
Expected: FAIL — cannot resolve `./imageGenerationConfig.ts`.

- [ ] **Step 3: Write the pure implementation**

Create `supabase/functions/_shared/prompts/imageGenerationConfig.ts`:

```ts
/**
 * imageGenerationConfig.ts — pure helper (no runtime imports).
 * Builds the Gemini `generationConfig` for image generation so aspect ratio
 * is enforced by the API instead of unreliable prompt text.
 * Docs: generationConfig.imageConfig.aspectRatio — "3:4" is portrait, universally supported.
 */

export interface ImageGenerationConfig {
  imageConfig: { aspectRatio: string };
}

/** All storybook images are 3:4 portrait (page, cover). */
export function buildImageGenerationConfig(_type: "page" | "cover"): ImageGenerationConfig {
  return { imageConfig: { aspectRatio: "3:4" } };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Wire generationConfig into the request body**

In `supabase/functions/generate-images/index.ts`, add the import near the other `_shared` imports:

```ts
import { buildImageGenerationConfig } from "../_shared/prompts/imageGenerationConfig.ts";
```

Then in `callGeminiImageAPI`, change the request body (currently lines 144-151) from:

```ts
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: userParts,
              },
            ],
          }),
```

to:

```ts
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: userParts,
              },
            ],
            generationConfig: buildImageGenerationConfig(type === "cover" ? "cover" : "page"),
          }),
```

(`type` is the request's `"cover" | "page"` discriminator already in scope in this handler.)

- [ ] **Step 6: Remove the contradictory text aspect-ratio claims**

In `supabase/functions/_shared/prompts/image.ts`, search for any literal "1:1", "square aspect", or "1024x1792" guidance in the page/cover prompt builders and delete those phrases (the API config now governs size). Run to find them:

Run: `grep -n "1:1\|square\|1024\|1792\|aspect" supabase/functions/_shared/prompts/image.ts`

For each match inside a prompt string, delete the size/aspect phrase (leave the rest of the sentence intact). Do NOT touch `imageGenerationConfig.ts`.

- [ ] **Step 7: Verify the edge file still has no obvious type errors in the touched region**

Run: `grep -n "generationConfig\|buildImageGenerationConfig" supabase/functions/generate-images/index.ts`
Expected: import present + used in the body.

- [ ] **Step 8: Commit**

```bash
git add supabase/functions/_shared/prompts/imageGenerationConfig.ts supabase/functions/_shared/prompts/imageGenerationConfig.test.ts supabase/functions/generate-images/index.ts supabase/functions/_shared/prompts/image.ts
git commit -m "feat(pillar3): enforce 3:4 aspect ratio via Gemini imageConfig, drop contradictory text (C3.4)"
```

---

## Task 2: C3.1 — Inject the CHARACTER LOCK block into every page prompt

`buildCharacterLockBlock(appearance, name)` (in `pipeline/characterLock.ts`) formats the precise 8-field Vision-extracted lock but is imported nowhere. The story bible stores the appearance at `visualAnchor.appearance`. Inject the lock into `buildPageImagePrompt`.

**Type note:** `visualAnchor.appearance` (in `_shared/types.ts`) is a looser inline shape than `PortraitAppearance` (in `pipelineTypes.ts`). `buildCharacterLockBlock` only reads optional string fields (`hair`, `eyes`, `face`, `build`, `outfit`, `accessories`, `signature`), so we pass the appearance through a small adapter that copies those fields, avoiding a type clash.

**Files:**
- Create: `supabase/functions/_shared/prompts/pageLockSection.ts`
- Create: `supabase/functions/_shared/prompts/pageLockSection.test.ts`
- Modify: `supabase/functions/_shared/prompts/image.ts` (`buildPageImagePrompt`, ~line 238-254)

- [ ] **Step 1: Write the failing test**

Create `supabase/functions/_shared/prompts/pageLockSection.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPageLockSection } from "./pageLockSection.ts";

test("returns a CHARACTER LOCK block when appearance fields are present", () => {
  const out = buildPageLockSection(
    { visualAnchor: { appearance: { hair: "short brown hair", eyes: "big round eyes", signature: "red beret" } }, characterName: "별이" },
  );
  assert.ok(out.includes("CHARACTER LOCK"));
  assert.ok(out.includes("short brown hair"));
  assert.ok(out.includes("red beret"));
  assert.ok(out.includes("별이"));
});

test("returns empty string when no appearance is present", () => {
  assert.equal(buildPageLockSection({ visualAnchor: {}, characterName: "별이" }), "");
  assert.equal(buildPageLockSection(undefined), "");
});

test("returns empty string when appearance has no usable fields", () => {
  assert.equal(buildPageLockSection({ visualAnchor: { appearance: {} }, characterName: "별이" }), "");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --test supabase/functions/_shared/prompts/pageLockSection.test.ts`
Expected: FAIL — cannot resolve `./pageLockSection.ts`.

- [ ] **Step 3: Write the implementation**

Create `supabase/functions/_shared/prompts/pageLockSection.ts`:

```ts
/**
 * pageLockSection.ts — derives the CHARACTER LOCK block for a page prompt
 * from a story bible's visualAnchor.appearance. Returns "" when no usable
 * appearance fields exist (so the caller can omit the section cleanly).
 *
 * Pure except for delegating formatting to buildCharacterLockBlock, which
 * itself imports only a type — safe to unit-test under node:test.
 */
import { buildCharacterLockBlock } from "../pipeline/characterLock.ts";

type LooseAppearance = {
  hair?: string; eyes?: string; face?: string; build?: string;
  outfit?: string; accessories?: string; signature?: string;
};

interface LockSectionInput {
  visualAnchor?: { appearance?: LooseAppearance } | undefined;
  characterName?: string;
}

const FIELDS: Array<keyof LooseAppearance> =
  ["hair", "eyes", "face", "build", "outfit", "accessories", "signature"];

export function buildPageLockSection(bible: LockSectionInput | undefined): string {
  const appearance = bible?.visualAnchor?.appearance;
  if (!appearance) return "";
  const hasUsable = FIELDS.some((f) => typeof appearance[f] === "string" && appearance[f]!.trim());
  if (!hasUsable) return "";
  // buildCharacterLockBlock reads exactly these optional string fields.
  return buildCharacterLockBlock(appearance as never, bible?.characterName ?? "the main character");
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --test supabase/functions/_shared/prompts/pageLockSection.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Inject the lock section into buildPageImagePrompt**

In `supabase/functions/_shared/prompts/image.ts`, add the import near the top:

```ts
import { buildPageLockSection } from "./pageLockSection.ts";
```

In `buildPageImagePrompt` (the `return` template around line 238), compute the lock section right before the `return` and place it immediately after `${characterBlock}`:

Add before the return:

```ts
  const lockSection = buildPageLockSection(storyBible as { visualAnchor?: { appearance?: Record<string, string> }; characterName?: string } | undefined);
```

Then in the returned template, insert `${lockSection ? "\n" + lockSection + "\n" : ""}` right after the `${characterBlock}` line:

```ts
  return `Create a children's storybook illustration for PAGE ${pageNumber} of 20.

${characterBlock}
${lockSection ? "\n" + lockSection + "\n" : ""}
${referenceNote}

SCENE FOR THIS PAGE:
${pageSceneDescription}

${worldBlock}

${styleBlock}

${consistencyBlock}

CRITICAL: The main character must look IDENTICAL to all other pages.
Same colors, same features, same design. Only the pose, expression, and scene should change.`;
```

- [ ] **Step 6: Verify both pure tests still pass**

Run: `node --test supabase/functions/_shared/prompts/pageLockSection.test.ts supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`
Expected: PASS.

- [ ] **Step 7: Verify the lock is wired**

Run: `grep -n "buildPageLockSection\|lockSection" supabase/functions/_shared/prompts/image.ts`
Expected: import + computation + interpolation present.

- [ ] **Step 8: Commit**

```bash
git add supabase/functions/_shared/prompts/pageLockSection.ts supabase/functions/_shared/prompts/pageLockSection.test.ts supabase/functions/_shared/prompts/image.ts
git commit -m "feat(pillar3): inject Vision CHARACTER LOCK block into every page prompt (C3.1)"
```

---

## Task 3: C3.2 — Make the reference portrait failure explicit (no silent text-only fallback)

The reference portrait is already passed as `inlineRef` when available, but a failed fetch silently drops to text-only. Make the absence explicit via a warning log so consistency regressions are diagnosable, and ensure the prompt's reference note matches reality.

**Files:**
- Modify: `supabase/functions/generate-images/index.ts` (around lines 81-86, 121)

- [ ] **Step 1: Add a warning when a page is generated without a reference portrait**

In `supabase/functions/generate-images/index.ts`, after `const attachedPortrait = !!inlineRef;` (line 86), and only for page type, add:

```ts
    if (type === "page" && !attachedPortrait) {
      console.warn(
        `[generate-images] page ${pageNumber}: NO reference portrait attached — ` +
        `character consistency will rely on text lock only. ` +
        `(referenceImageDataUrl present: ${!!referenceImageDataUrl}, referenceImageUrl present: ${!!referenceImageUrl})`,
      );
    }
```

(`referenceImageDataUrl` and `referenceImageUrl` are destructured from the request body in this handler.)

- [ ] **Step 2: Verify the warning compiles into the right scope**

Run: `grep -n "NO reference portrait attached" supabase/functions/generate-images/index.ts`
Expected: 1 match, inside the page branch context.

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/generate-images/index.ts
git commit -m "feat(pillar3): warn when a page renders without a reference portrait (C3.2)"
```

---

## Task 4: C3.6 — Positive framing of image safety/consistency text

Google's Nano Banana guidance discourages negative prompts ("no X"); prefer positive descriptions. Convert any "do NOT / no / avoid" phrasing in the page/cover image prompt blocks to positive equivalents.

**Files:**
- Modify: `supabase/functions/_shared/prompts/image.ts`

- [ ] **Step 1: Locate negative phrasing**

Run: `grep -n "do NOT\|DO NOT\|don't\|avoid\|no human\|never\|not switch" supabase/functions/_shared/prompts/image.ts`

- [ ] **Step 2: Rewrite each into positive framing**

For each match that is part of an image prompt string, rewrite to positive form. Examples of the transformation to apply:
- `Do NOT switch to watercolor or a different illustration technique` → `Keep the same illustration technique as the character portrait (same medium, line quality, shading, texture).`
- `STRICTLY NO human figures` → `Populate the scene only with the established characters and the story's world creatures.`
- `Only change pose, expression, and background` (already positive — leave as is).

Apply the same positive-rewrite pattern to every negative phrase found, preserving the original intent. Keep `worldBuilding.ts` rules out of scope here (only `image.ts` strings).

- [ ] **Step 3: Verify no obvious negative directives remain in image.ts prompt strings**

Run: `grep -n "DO NOT\|STRICTLY NO\|never " supabase/functions/_shared/prompts/image.ts`
Expected: 0 matches inside prompt strings (any remaining matches must be in comments only — confirm by reading each).

- [ ] **Step 4: Commit**

```bash
git add supabase/functions/_shared/prompts/image.ts
git commit -m "feat(pillar3): positive-framing image prompts per Nano Banana guidance (C3.6)"
```

---

## Final Verification & Deploy Notes

- [ ] **Run all pure tests**

Run: `npm test`
Expected: PASS — pillar ① suites + new `imageGenerationConfig` + `pageLockSection` suites.

- [ ] **Manual smoke (requires deploy to a test project or local supabase):** generate one 20-page book and visually confirm: (a) every page image is 3:4 portrait (same dimensions), (b) the protagonist's hair/eyes/outfit/signature stay identical across pages, (c) logs show a reference portrait attached per page (no "NO reference portrait" warnings in the happy path).

- [ ] **Deploy (after merge to `main` — NOT from the feature branch):**

```bash
supabase functions deploy generate-images
```

(Only `generate-images` changed at the edge; the prompt helpers are bundled with it. Per CLAUDE.md: deploy only after the user merges.)

- [ ] **Update CLAUDE.md:** note C3.1/C3.2/C3.4/C3.6 wired; mark the "aspect ratio text-only" and "character lock never injected" gaps resolved; add `imageGenerationConfig.ts` / `pageLockSection.ts` to the inventory.

---

## Out of Scope (separate follow-on plans)
- **C3.3 side-character consistency** → `pillar3-sidechars` plan: dedicated side-character portrait generation + Vision extraction + `sideCharacterRegistry` wiring + multi-reference threading (respecting the ≤5-person cap). New generation flow.
- **C3.5 world/background image anchor** → `pillar3-world` plan: generate one establishing-shot reference and thread it as an `inlineData` reference on every page.
- `imageComposer.ts` is intentionally NOT created (lock/aspect injection replaces it, per spec).
