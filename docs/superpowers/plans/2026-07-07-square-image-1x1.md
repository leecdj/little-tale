# Square Image 1:1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate story illustration pipeline from 3:4 portrait to 1:1 square for pages/covers/preview/flipbook/PDF, while keeping character portraits at 3:4 full-body.

**Architecture:** Single source of truth `buildImageGenerationConfig` → `"1:1"`; `generate-images` only Edge deploy. Frontend square aspect tokens + PreviewStory `flipDims` couples pageW≈pageH. PDF uses width-based square image box + text below. Character portraits unchanged.

**Tech Stack:** Supabase Edge Functions (Deno), Gemini `gemini-2.5-flash-image` (BANANA), React/Vite, `node:test`, jsPDF/html2canvas.

**Spec:** `docs/superpowers/specs/2026-07-07-square-image-1x1-design.md`

**Branch:** `feat/square-image-1x1`

## Global Constraints

- Do NOT modify `generate-character-images` aspect ratio or GLOBAL_RULES (portraits stay 3:4 full-body).
- Do NOT touch `priorPagesBlock.ts` / `.test.ts` ("1:1" = narrative contract, not aspect).
- Do NOT modify `GoodsShop.tsx` (v2 / MVP physical goods out of scope).
- Deploy after backend change: `supabase functions deploy generate-images` only.
- Verify: `npm test` + `npm run typecheck` before merge.
- Sprout/Strong, free/paid branches unaffected (image only).

---

## File Structure

| File | Modify | Responsibility |
|------|--------|----------------|
| `supabase/functions/_shared/prompts/imageGenerationConfig.ts` | Yes | API aspectRatio 1:1 |
| `supabase/functions/_shared/prompts/imageGenerationConfig.test.ts` | Yes | Tests |
| `src/pages/PreviewStory.tsx` | Yes | flipDims square math, ImagePage comments |
| `src/components/PreviewOfferBubble.tsx` | Yes | aspect-square, max-w |
| `src/components/ui/IllustrationPlaceholder.tsx` | Yes | aspect-square |
| `src/components/SampleSpreadStagger.tsx` | Yes | aspect-square |
| `src/pages/BookShop.tsx` | Yes | thumbnail aspect-square |
| `src/lib/generateStoryPdf.ts` | Yes | square image region + text |
| `CLAUDE.md` | Yes | 3:4 → 1:1 note (post-merge doc sprint) |

---

### Task 1: API config 3:4 → 1:1 (Phase 0 gate)

**Files:**
- Modify: `supabase/functions/_shared/prompts/imageGenerationConfig.ts`
- Modify: `supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`

**Interfaces:**
- Produces: `buildImageGenerationConfig()` returns `{ imageConfig: { aspectRatio: "1:1" } }`

- [ ] **Step 1: Update tests to expect 1:1**

```ts
assert.equal(cfg.imageConfig.aspectRatio, "1:1");
```

- [ ] **Step 2: Run tests — expect fail**

Run: `node --test supabase/functions/_shared/prompts/imageGenerationConfig.test.ts`

- [ ] **Step 3: Change config**

`imageGenerationConfig.ts`: `"3:4"` → `"1:1"`, update file comment.

- [ ] **Step 4: Run tests — expect pass**

- [ ] **Step 5: Deploy + smoke**

```bash
supabase functions deploy generate-images
```

Manual: one `type: page` + one `type: cover` call → confirm square output. **Stop if not square.**

- [ ] **Step 6: Commit**

```bash
git commit -m "feat: enforce 1:1 aspect ratio via imageGenerationConfig"
```

---

### Task 2: PreviewOfferBubble square

**Files:**
- Modify: `src/components/PreviewOfferBubble.tsx`

- [ ] **Step 1:** `aspect-[3/4]` → `aspect-square`
- [ ] **Step 2:** Tighten container `max-w-[min(100%,20rem)]` (tune if needed)
- [ ] **Step 3:** `npm run typecheck`
- [ ] **Step 4: Commit** `fix: square preview offer image in chat`

---

### Task 3: PreviewStory flipDims (Option A)

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (~971 flipDims, ImagePage comments ~51-60)

**Interfaces:**
- Consumes: 1:1 images from `generate-images`

- [ ] **Step 1: Refactor flipDims**

Desktop: compute `side = min(round((maxSpread-gutter)/2), max(round(75vh),440), 480)` then `{ pageW: side, pageH: side }`.
Mobile: `{ pageW: side, pageH: side }` with `side = min(maxSpread, 480)`.

- [ ] **Step 2: Update default SSR fallback** `{ pageW: 400, pageH: 400 }`

- [ ] **Step 3: Update ImagePage comments** (3:4 → 1:1, no crop when image matches shell)

- [ ] **Step 4: Manual** — dev preview 2 spreads desktop + mobile single-page

- [ ] **Step 5: Commit** `fix: square flipbook page dimensions (Option A spread)`

---

### Task 4: Shared UI placeholders + landing samples

**Files:**
- Modify: `src/components/ui/IllustrationPlaceholder.tsx`
- Modify: `src/components/SampleSpreadStagger.tsx`
- Modify: `src/pages/BookShop.tsx`

- [ ] **Step 1:** Replace `aspect-[3/4]` with `aspect-square` in each file
- [ ] **Step 2:** Home sample section visual check
- [ ] **Step 3: Commit** `chore: square aspect for placeholders and book shop thumbs`

---

### Task 5: PDF square image layout

**Files:**
- Modify: `src/lib/generateStoryPdf.ts` (`coverHtml`, `pageHtml`)

- [ ] **Step 1: pageHtml** — wrap image in square container:

```html
<div style="width:100%;aspect-ratio:1/1;overflow:hidden;">
  <img style="width:100%;height:100%;object-fit:cover;" />
</div>
```

Or fixed: `width:100%; height:${W}px` where W = page width in pt.

- [ ] **Step 2: coverHtml** — same square block + title below

- [ ] **Step 3: Manual** — paid book PDF download 1권

- [ ] **Step 4: Commit** `fix: PDF layout for 1:1 illustration images`

---

### Task 6: Character consistency smoke (no portrait code change)

- [ ] **Step 1:** Create 1 book (3 character styles if time) — 20 pages
- [ ] **Step 2:** Verify hair/eyes/outfit/signature consistent across pages
- [ ] **Step 3:** Log — no regression vs pre-change baseline (subjective)

---

### Task 7: Docs + final verify

- [ ] **Step 1:** `npm test` + `npm run typecheck`
- [ ] **Step 2:** Update CLAUDE.md image ratio line (3:4 → 1:1 for pages; portrait 3:4)
- [ ] **Step 3:** PR with test plan checklist from spec

---

## Deploy reminder

```bash
supabase functions deploy generate-images
```

**Not needed:** `generate-character-images`

---

## Out of scope (explicit)

- Regenerating old bookshelf 3:4 images
- Invalidating sessionStorage preview cover on deploy
- GoodsShop aspect changes
- Character portrait 1:1 migration
