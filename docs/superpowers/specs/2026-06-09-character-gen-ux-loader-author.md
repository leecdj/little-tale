# Character-Generation UX + Loader + Author-Name — Design Spec

**Date:** 2026-06-09
**Status:** Approved (pending spec review)

## Goal

Make character selection feel fast and playful, and put the child-author front and center.
Three independent changes:

1. **Character carousel** — show 1 style at a time (fast first paint), navigate with 이전/재생성, pre-generate 1 ahead so 재생성 feels instant. Max 3 styles, random order.
2. **Loader redesign** — halftone-dot reveal + staged Korean status text, reused for both character slots and the 20 page images.
3. **Author-name UI** — move to the top of character creation, simplify the label to "작가 이름".

These are **frontend-only** (the backend `generate-character-images` already supports single-variant generation via `variantIndex`). No edge-function or model changes.

---

## Part 1 — Character Carousel (replaces the 3-at-once grid)

### Current behavior (to replace)
`src/components/CharacterImageSelection.tsx` fires all 3 variants on mount
(`for (i=0..2) generateSingleVariant(i)`), shows 3 slots, blocks "다음"/selection until
all 3 complete (`markDone` → `setIsLoading(false)` only when `completedCount === 3`).
Variant order is fixed (index 0→style 0, etc.).

### New behavior
Single-image carousel with lazy generation + 1-ahead prefetch.

**State**
- `order: number[]` — a shuffled permutation of the style indices `[0,1,2]` (random each session).
- `revealed: { styleIdx: number; imageUrl: string }[]` — styles shown so far, in `order`.
- `pos: number` — current index into `revealed`.
- `prefetch: { styleIdx: number; promise/imageUrl } | null` — the next style being/already generated in the background.

**Flow**
1. On mount: shuffle `order`. Generate `order[0]` → push to `revealed`, `pos = 0`.
   Immediately kick off background generation of `order[1]` into `prefetch`.
2. **재생성 ›** (frontier, more styles remain): take the prefetched next style
   (or await it if still generating) → push to `revealed`, `pos++`. Kick off prefetch of
   the following style (`order[pos+1]`) if one remains.
3. **다음 ›** (already-seen ahead exists, i.e. `pos < revealed.length-1`): just `pos++`
   (instant, cached — no generation).
4. **‹ 이전**: `pos--` (instant, cached).
5. **선택 (이 캐릭터로 시작)**: confirm `revealed[pos]` — its `styleIdx` is the real style
   index (0/1/2), passed as `selectedArtStyleVariantIndex` so the 20 page images render in
   that art style (existing `visualAnchor.artStyle` linkage — unchanged).

**Button-state rules**

| Situation | ‹ 이전 | right button |
|---|---|---|
| 1st image (`pos===0`, only 1 revealed) | hidden | **재생성 ›** |
| viewing 2nd (`pos===revealed.length-1`, `revealed.length<3`) | shown | **재생성 ›** |
| navigated back (`pos < revealed.length-1`) | shown (if `pos>0`) | **다음 ›** (instant) |
| all 3 seen and at last (`revealed.length===3 && pos===2`) | shown | hidden/disabled |

- **‹ 이전** visible iff `pos > 0`.
- Right button: `다음 ›` if `pos < revealed.length-1`; else `재생성 ›` if `revealed.length < 3`;
  else hidden.

**Backend:** unchanged. Each reveal calls `generate-character-images` with
`variantIndex: order[k]` (single variant). The function already supports this.

**Cost/speed:** first paint = 1 generation. Prefetch is bounded to **1 ahead** (at most one
unused image if the user picks immediately). Avoids the old "wait for all 3" + "always
generate 3" cost.

### Files
- Rewrite: `src/components/CharacterImageSelection.tsx` (state machine + carousel UI).
- Check: `src/pages/HomePage.tsx` `handleStep2Complete` / `onConfirm` signature — adapt to
  `(selectedStyleIdx, selectedImageUrl, storyBible)` so the selected style index is the real
  style index, not a display position.

---

## Part 2 — Loader Component (halftone dots + staged text)

### Current (to replace)
- Character slots: `Loader2` spin + `animate-pulse` shimmer (`CharacterImageSelection.tsx`).
- Page images: CSS ring spinner + "이미지 생성 중..." (`PreviewStory.tsx:38-42`).

### New — one reusable component
`src/components/ImageGenLoader.tsx` (name TBD):
- **Visual:** a halftone / dot grid that fills/pulses, evoking an image "developing" (matches
  the user's reference). Pure CSS/Tailwind (no heavy deps).
- **Staged status text** cycling on a timer (Gemini gives no real progress):
  `✏️ 스케치하는 중...` → `🎨 색칠하는 중...` → `✨ 마무리 중...` (~1.5s each, then loop).
- On completion the parent swaps the loader for the actual image.
- All copy in Korean.

### Files
- Create: `src/components/ImageGenLoader.tsx`.
- Use in: `src/components/CharacterImageSelection.tsx` (carousel view) and
  `src/pages/PreviewStory.tsx` (BookPage placeholder).

---

## Part 3 — Author-Name UI

### Current
`BookCreationCard.tsx` Step 1 order: 주인공 종류 → 주인공 이름 → **지은이 이름** (with long
parenthetical "(이 동화를 만드는 친구! 표지에 들어가요)").

### New
- Move author-name field to the **top** of Step 1 (first field), above 주인공 종류.
- Relabel to **"작가 이름"** (consistent with the cover's "작가" wording). Drop the long
  parenthetical; rely on placeholder `예: 민준, 서아 ✏️`.
- Keep it **optional** (progression still gated on 주인공 종류 + 주인공 이름).

### Files
- Modify: `src/components/BookCreationCard.tsx` (reorder Step 1, relabel).

---

## Non-Goals / Out of Scope
- No backend / edge-function / image-model changes.
- No change to the character-style ↔ storybook-image linkage (already works via
  `visualAnchor.artStyle`).
- No change to the 3 style definitions themselves (already distinct: 3D CGI / 2D anime chibi
  / crayon pastel).

## Suggested implementation order (smallest → riskiest)
1. Part 3 (author-name reorder) — trivial.
2. Part 2 (loader component) — isolated, reusable.
3. Part 1 (carousel rewrite) — largest; uses Part 2's loader.
