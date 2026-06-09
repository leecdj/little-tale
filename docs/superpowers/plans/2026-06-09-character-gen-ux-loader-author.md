# Character-Gen UX + Loader + Author-Name — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make character selection fast/playful (1-at-a-time carousel + 1-ahead prefetch), redesign the image loader (halftone dots + staged Korean text), and put the author-name field first.

**Architecture:** Frontend-only. Pure carousel state-rules extracted to a tested helper; a reusable `ImageGenLoader` presentational component; `CharacterImageSelection` rewritten as a single-image carousel. Backend (`generate-character-images`, already single-variant via `variantIndex`) is untouched. `onConfirm` signature is preserved, so `HomePage` needs no change.

**Tech Stack:** Vite + React 18 + TypeScript, Tailwind, lucide-react, shadcn Button. Tests: `node --test` (node:test) for pure logic (vitest hangs in this env).

**Spec:** `docs/superpowers/specs/2026-06-09-character-gen-ux-loader-author.md`

**Implementation order:** Task 1 (author name, trivial) → Task 2 (loader) → Task 3 (carousel helper, TDD) → Task 4 (carousel component).

---

## Task 1: Author-name field first + simplified label

**Files:**
- Modify: `src/components/BookCreationCard.tsx:128-201` (Step 1 `creationStep === 'name'` block)

The author-name `<div>` (currently lines 179-190, below 주인공 이름) moves to the TOP of the Step-1 block (above 주인공 종류), and its label is simplified.

- [ ] **Step 1: Move + relabel the author-name field**

In `src/components/BookCreationCard.tsx`, delete the existing author-name block (currently after 주인공 이름):

```tsx
            {/* Author (child) name — optional, becomes "지은이: OO" on the cover */}
            <div className="space-y-2.5">
              <Label htmlFor="author-name" className="text-sm font-semibold text-foreground">
                지은이 이름 <span className="font-normal text-muted-foreground">(이 동화를 만드는 친구! 표지에 들어가요)</span>
              </Label>
              <Input
                id="author-name"
                placeholder="예: 민준, 서아 ✏️"
                value={localCharacter.authorName || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, authorName: e.target.value })}
              />
            </div>
```

Insert this block at the TOP of the `creationStep === 'name'` fragment — immediately after the opening `<>` (before `{/* Character type grid ... */}`):

```tsx
            {/* Author (child) name — first, becomes "작가: OO" on the cover */}
            <div className="space-y-2.5">
              <Label htmlFor="author-name" className="text-sm font-semibold text-foreground">작가 이름</Label>
              <Input
                id="author-name"
                placeholder="예: 민준, 서아 ✏️"
                value={localCharacter.authorName || ''}
                onChange={(e) => setLocalCharacter({ ...localCharacter, authorName: e.target.value })}
              />
            </div>

            <div className="border-t border-border/50" />
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep BookCreationCard || echo "no new errors"`
Expected: `no new errors`

- [ ] **Step 3: Commit**

```bash
git add src/components/BookCreationCard.tsx
git commit -m "feat(ui): author name field first + simplified '작가 이름' label"
```

---

## Task 2: Reusable ImageGenLoader (halftone dots + staged Korean text)

**Files:**
- Create: `src/components/ImageGenLoader.tsx`
- Modify: `src/pages/PreviewStory.tsx:38-42` (BookPage placeholder)

A self-contained presentational loader: a halftone dot grid (CSS) with a soft pulse, plus a status line that cycles `✏️ 스케치하는 중...` → `🎨 색칠하는 중...` → `✨ 마무리 중...` on a ~1.5s timer.

- [ ] **Step 1: Create the component**

Create `src/components/ImageGenLoader.tsx`:

```tsx
import { useEffect, useState } from 'react';

const STAGES = ['✏️ 스케치하는 중...', '🎨 색칠하는 중...', '✨ 마무리 중...'] as const;

/**
 * 이미지 생성 로딩 — halftone 도트 + 단계 텍스트 순환.
 * 캐릭터 슬롯 + 동화책 페이지 공용. Gemini가 실제 진행률을 안 주므로 텍스트는 타이머 순환.
 */
export const ImageGenLoader = ({ className = '' }: { className?: string }) => {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setStage((s) => (s + 1) % STAGES.length), 1500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className={`absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-peach/15 via-lilac/10 to-primary/10 ${className}`}>
      {/* Halftone 도트 그리드 — 가운데로 갈수록 진하게, 부드럽게 pulse */}
      <div
        className="grid gap-1 animate-pulse"
        style={{ gridTemplateColumns: 'repeat(7, 6px)' }}
        aria-hidden
      >
        {Array.from({ length: 49 }).map((_, i) => {
          const row = Math.floor(i / 7);
          const col = i % 7;
          const dist = Math.hypot(row - 3, col - 3);
          const opacity = Math.max(0.12, 1 - dist / 4.2);
          return (
            <span
              key={i}
              className="rounded-full bg-primary"
              style={{ width: 6, height: 6, opacity }}
            />
          );
        })}
      </div>
      <p className="text-sm font-medium text-foreground/80">{STAGES[stage]}</p>
    </div>
  );
};
```

- [ ] **Step 2: Use it in the page-image placeholder**

In `src/pages/PreviewStory.tsx`, add the import near the other component imports:

```tsx
import { ImageGenLoader } from '@/components/ImageGenLoader';
```

Replace the BookPage loading placeholder (currently lines 38-42):

```tsx
        {page.isGeneratingImage ? (
          <div className="flex flex-col items-center gap-2 py-8">
            <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
            <p className="text-muted-foreground/70 text-sm font-serif">이미지 생성 중...</p>
          </div>
        ) : page.imageUrl ? (
```

with (note: the BookPage image container must be `relative` for the absolute loader — verify the wrapping element has `relative`; if not, wrap the loader area):

```tsx
        {page.isGeneratingImage ? (
          <div className="relative w-full aspect-[3/4]">
            <ImageGenLoader />
          </div>
        ) : page.imageUrl ? (
```

- [ ] **Step 3: Type-check**

Run: `npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "ImageGenLoader|PreviewStory" || echo "no new errors"`
Expected: `no new errors`

- [ ] **Step 4: Commit**

```bash
git add src/components/ImageGenLoader.tsx src/pages/PreviewStory.tsx
git commit -m "feat(ui): ImageGenLoader (halftone dots + staged text), use in page images"
```

---

## Task 3: Carousel state rules (pure, tested)

**Files:**
- Create: `src/lib/characterCarousel.ts`
- Test: `src/lib/characterCarousel.test.ts`

Pure functions for the carousel: `shuffleOrder` (deterministic given randoms), `showPrevButton`, `rightButton`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/characterCarousel.test.ts`:

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shuffleOrder, showPrevButton, rightButton } from './characterCarousel.ts';

test('shuffleOrder returns a permutation of [0,1,2]', () => {
  const out = shuffleOrder([0.99, 0.99]);
  assert.deepEqual([...out].sort(), [0, 1, 2]);
});

test('shuffleOrder is deterministic for given randoms', () => {
  assert.deepEqual(shuffleOrder([0, 0]), shuffleOrder([0, 0]));
});

test('showPrevButton: hidden on first, shown after', () => {
  assert.equal(showPrevButton(0), false);
  assert.equal(showPrevButton(1), true);
  assert.equal(showPrevButton(2), true);
});

test('rightButton: regen at frontier with styles remaining', () => {
  // revealed 1, at pos 0 (frontier), 2 styles left → regen
  assert.equal(rightButton(1, 0), 'regen');
  // revealed 2, at pos 1 (frontier), 1 style left → regen
  assert.equal(rightButton(2, 1), 'regen');
});

test('rightButton: next when an already-seen style is ahead', () => {
  // revealed 2, navigated back to pos 0 → next (forward, cached)
  assert.equal(rightButton(2, 0), 'next');
  // revealed 3, at pos 0 → next
  assert.equal(rightButton(3, 0), 'next');
});

test('rightButton: none when all 3 seen and at last', () => {
  assert.equal(rightButton(3, 2), 'none');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/characterCarousel.test.ts`
Expected: FAIL (Cannot find module './characterCarousel.ts')

- [ ] **Step 3: Implement**

Create `src/lib/characterCarousel.ts`:

```ts
/**
 * Pure state rules for the character-selection carousel (1-at-a-time, max 3 styles).
 * No React, no side effects — unit-tested via node:test.
 */

export const MAX_STYLES = 3;

/**
 * Fisher–Yates of [0,1,2] using caller-provided random values (deterministic for tests).
 * In the component, pass [Math.random(), Math.random()].
 */
export function shuffleOrder(randoms: number[]): number[] {
  const arr = [0, 1, 2];
  for (let i = arr.length - 1; i > 0; i--) {
    const r = randoms[arr.length - 1 - i] ?? 0;
    const j = Math.floor(r * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/** ‹ 이전 is visible only when not on the first revealed style. */
export function showPrevButton(pos: number): boolean {
  return pos > 0;
}

/**
 * Right-side button:
 * - 'next'  : an already-seen style is ahead (navigated back) → instant forward, no generation
 * - 'regen' : at the frontier and more styles remain → generate/reveal the next style
 * - 'none'  : all MAX_STYLES seen and at the last one
 */
export function rightButton(revealedCount: number, pos: number): 'next' | 'regen' | 'none' {
  if (pos < revealedCount - 1) return 'next';
  if (revealedCount < MAX_STYLES) return 'regen';
  return 'none';
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/lib/characterCarousel.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/characterCarousel.ts src/lib/characterCarousel.test.ts
git commit -m "feat: pure carousel state rules + tests"
```

---

## Task 4: Rewrite CharacterImageSelection as a carousel

**Files:**
- Rewrite: `src/components/CharacterImageSelection.tsx`

Single-image carousel: reveal 1 random style first, prefetch the next 1 ahead, navigate with ‹ 이전 / 재생성 ›, select the current. Preserves `onConfirm(styleIdx, images3, storyBible)` so HomePage is unchanged (`images3[styleIdx] = url`).

- [ ] **Step 1: Replace the whole file**

Replace `src/components/CharacterImageSelection.tsx` with:

```tsx
import { useState, useEffect, useRef } from 'react';
import { Character, StoryBible, createStoryBible } from '@/lib/bookTypes';
import { Button } from '@/components/ui/button';
import { Check, ArrowLeft, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { uploadPortraitToStorage } from '@/lib/uploadPortrait';
import { cn } from '@/lib/utils';
import { ImageGenLoader } from '@/components/ImageGenLoader';
import { shuffleOrder, showPrevButton, rightButton, MAX_STYLES } from '@/lib/characterCarousel';

interface RevealedStyle { styleIdx: number; imageUrl: string; }

interface CharacterImageSelectionProps {
  character: Character;
  onBack: () => void;
  onConfirm: (selectedImageIndex: number, images: string[], storyBible: StoryBible) => void;
  initialImages?: string[];
}

export const CharacterImageSelection = ({ character, onBack, onConfirm, initialImages }: CharacterImageSelectionProps) => {
  const isMountedRef = useRef(true);
  const runIdRef = useRef(0);
  const characterUuidRef = useRef<string>(crypto.randomUUID());
  const orderRef = useRef<number[]>(shuffleOrder([Math.random(), Math.random()]));
  const prefetchRef = useRef<{ styleIdx: number; promise: Promise<string | null> } | null>(null);

  const [revealed, setRevealed] = useState<RevealedStyle[]>([]);
  const [pos, setPos] = useState(0);
  const [isGenerating, setIsGenerating] = useState(true);
  const [error, setError] = useState(false);
  const { toast } = useToast();

  const typeLabelMap: Record<string, string> = {
    child: '어린이', rabbit: '토끼', cat: '고양이', dog: '강아지', fox: '여우',
    bear: '곰', lion: '사자', dinosaur: '공룡', fairy: '요정', wizard: '마법사',
  };
  const typeLabel = character.customTypeDescription?.trim() || typeLabelMap[character.type] || character.type;

  const buildFunctionHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (typeof apikey === 'string' && apikey.trim()) headers.apikey = apikey.trim();
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    return headers;
  };

  /** Generate one style by its real style index → public URL, or null on failure. */
  const generateVariant = async (styleIdx: number): Promise<string | null> => {
    try {
      const headers = await buildFunctionHeaders();
      const { data, error } = await supabase.functions.invoke('generate-character-images', {
        headers,
        body: {
          variantIndex: styleIdx,
          character: {
            name: character.name, type: character.type, characterType: character.characterType,
            species: character.species, speciesKo: character.speciesKo,
            customTypeDescription: character.customTypeDescription,
            signatureItem: character.signatureItem, accentColor: character.accentColor,
          },
        },
      });
      if (error) throw error;
      const imageDataUrl: string | undefined =
        (data?.image && typeof data.image === 'string' ? data.image : undefined) ||
        (Array.isArray(data?.images) ? data.images[styleIdx] : undefined);
      if (!imageDataUrl) throw new Error('Invalid response format');
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) throw new Error('세션 오류 — 페이지를 새로 고침해주세요');
      const uploadResult = await uploadPortraitToStorage(imageDataUrl, userId, characterUuidRef.current, styleIdx);
      if (!uploadResult.ok) throw new Error(`Storage upload failed: ${uploadResult.error}`);
      return uploadResult.publicUrl;
    } catch (e) {
      console.error(`Error generating style ${styleIdx}:`, e);
      return null;
    }
  };

  /** First styleIdx in the shuffled order not yet in `arr` (null if all revealed). */
  const nextUnseen = (arr: RevealedStyle[]): number | null => {
    const seen = new Set(arr.map((r) => r.styleIdx));
    for (const s of orderRef.current) if (!seen.has(s)) return s;
    return null;
  };

  /** Background-generate the next unseen style (1 ahead). */
  const startPrefetch = (currentRevealed: RevealedStyle[]) => {
    const styleIdx = nextUnseen(currentRevealed);
    if (styleIdx === null) return;
    if (prefetchRef.current?.styleIdx === styleIdx) return;
    prefetchRef.current = { styleIdx, promise: generateVariant(styleIdx) };
  };

  // Mount: restore from initialImages (back-nav, no regeneration) OR reveal the first style.
  useEffect(() => {
    isMountedRef.current = true;
    const run = ++runIdRef.current;
    const restored: RevealedStyle[] = (initialImages ?? [])
      .map((url, styleIdx) => ({ styleIdx, imageUrl: url }))
      .filter((r) => !!r.imageUrl);
    if (restored.length > 0) {
      setRevealed(restored);
      setPos(0);
      setIsGenerating(false);
      startPrefetch(restored);
      return () => { isMountedRef.current = false; runIdRef.current += 1; };
    }
    (async () => {
      const first = orderRef.current[0];
      const url = await generateVariant(first);
      if (!isMountedRef.current || runIdRef.current !== run) return;
      if (!url) { setError(true); setIsGenerating(false); return; }
      const next: RevealedStyle[] = [{ styleIdx: first, imageUrl: url }];
      setRevealed(next);
      setPos(0);
      setIsGenerating(false);
      startPrefetch(next);
    })();
    return () => { isMountedRef.current = false; runIdRef.current += 1; };
  }, []);

  const handleRight = async () => {
    const btn = rightButton(revealed.length, pos);
    if (btn === 'next') { setPos((p) => p + 1); return; }
    if (btn !== 'regen') return;
    const styleIdx = nextUnseen(revealed);
    if (styleIdx === null) return;
    const pf = prefetchRef.current?.styleIdx === styleIdx ? prefetchRef.current.promise : generateVariant(styleIdx);
    setIsGenerating(true);
    const url = await pf;
    if (!isMountedRef.current) return;
    setIsGenerating(false);
    prefetchRef.current = null;
    if (!url) {
      toast({ title: '생성 실패', description: '잠시 후 다시 시도해주세요.', variant: 'destructive' });
      return;
    }
    const next = [...revealed, { styleIdx, imageUrl: url }];
    setRevealed(next);
    setPos(next.length - 1);
    startPrefetch(next);
  };

  const handlePrev = () => { if (showPrevButton(pos)) setPos((p) => p - 1); };

  const handleRetryFirst = () => {
    setError(false);
    setIsGenerating(true);
    const run = ++runIdRef.current;
    (async () => {
      const first = orderRef.current[0];
      const url = await generateVariant(first);
      if (!isMountedRef.current || runIdRef.current !== run) return;
      if (!url) { setError(true); setIsGenerating(false); return; }
      setRevealed([{ styleIdx: first, imageUrl: url }]);
      setPos(0);
      setIsGenerating(false);
      startPrefetch(1);
    })();
  };

  const handleConfirm = () => {
    const current = revealed[pos];
    if (!current) return;
    const storyBible = createStoryBible(character, current.imageUrl, current.styleIdx);
    const images3 = ['', '', ''];
    revealed.forEach((r) => { images3[r.styleIdx] = r.imageUrl; });
    onConfirm(current.styleIdx, images3, storyBible);
  };

  const current = revealed[pos];
  const rightKind = rightButton(revealed.length, pos);

  return (
    <div className="w-full bg-card rounded-xl border border-border/60 overflow-hidden">
      <div className="px-5 sm:px-6 pt-5 sm:pt-6 pb-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex gap-1.5">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-primary" />
            <div className="w-2 h-2 rounded-full bg-muted" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">Step 2 / 3</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-foreground">{character.name}의 모습을 골라요 🎨</h2>
        <p className="text-sm text-muted-foreground mt-1">마음에 들 때까지 ‘재생성’으로 다른 스타일을 볼 수 있어요</p>
      </div>

      <div className="px-5 sm:px-6 pb-6 space-y-5">
        {/* 캐릭터 요약 */}
        <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-muted/50 to-muted/30 rounded-xl border border-border/60">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center text-2xl">
            {character.type === 'child' ? '🧒' : character.type === 'rabbit' ? '🐰' : character.type === 'cat' ? '🐱' :
             character.type === 'dog' ? '🐶' : character.type === 'fox' ? '🦊' : character.type === 'bear' ? '🐻' :
             character.type === 'lion' ? '🦁' : character.type === 'dinosaur' ? '🦖' : character.type === 'fairy' ? '🧚' : '🧙'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-foreground truncate">{character.name}</p>
            <p className="text-xs text-muted-foreground truncate">
              {typeLabel} • {character.signatureItem}{character.accentColor && ` • ${character.accentColor}`}
            </p>
          </div>
        </div>

        {/* 캐러셀: 이전 ‹ [이미지/로더] › 재생성 */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            type="button" variant="outline" size="icon"
            onClick={handlePrev}
            className={cn('h-11 w-11 shrink-0 rounded-full', !showPrevButton(pos) && 'invisible')}
            aria-label="이전 스타일"
          >
            <ChevronLeft className="w-5 h-5" />
          </Button>

          <div className="relative flex-1 aspect-[3/4] rounded-xl overflow-hidden border border-border/60 bg-muted/20">
            {error ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-rose-50/80 to-orange-50/80 px-3">
                <p className="text-sm font-semibold text-rose-600">생성 실패</p>
                <Button type="button" size="sm" onClick={handleRetryFirst}>다시 시도</Button>
              </div>
            ) : isGenerating || !current ? (
              <ImageGenLoader />
            ) : (
              <img src={current.imageUrl} alt={`${character.name} 스타일`} className="w-full h-full object-cover" />
            )}
            {/* 진행 점 (몇 번째 스타일인지) */}
            {!error && revealed.length > 0 && (
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                {Array.from({ length: MAX_STYLES }).map((_, i) => (
                  <span key={i} className={cn('w-1.5 h-1.5 rounded-full', i === pos ? 'bg-primary' : 'bg-white/70 border border-border/50')} />
                ))}
              </div>
            )}
          </div>

          <Button
            type="button" variant="outline" size="icon"
            onClick={handleRight}
            disabled={isGenerating || rightKind === 'none'}
            className={cn('h-11 w-11 shrink-0 rounded-full', rightKind === 'none' && 'invisible')}
            aria-label={rightKind === 'next' ? '다음 스타일' : '다른 스타일 생성'}
          >
            {rightKind === 'next' ? <ChevronRight className="w-5 h-5" /> : <RefreshCw className="w-5 h-5" />}
          </Button>
        </div>

        {!error && (
          <p className="text-center text-sm text-muted-foreground">
            {rightKind === 'regen' ? '🔄 오른쪽 버튼으로 다른 스타일을 볼 수 있어요' : '마음에 들면 아래 버튼으로 시작해요!'}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <Button onClick={onBack} variant="outline" size="lg" className="px-4">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!current || isGenerating}
            size="lg"
            className="flex-1 bg-gradient-to-r from-primary to-peach text-primary-foreground font-bold shadow-md"
          >
            <Check className="w-4 h-4 mr-1" /> 이 캐릭터로 시작 ✨
          </Button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit -p tsconfig.app.json 2>&1 | grep -E "CharacterImageSelection|characterCarousel|ImageGenLoader" || echo "no new errors"`
Expected: `no new errors`

- [ ] **Step 3: Full unit suite still green**

Run: `npm test 2>&1 | grep -E "ℹ (tests|pass|fail)" | tail -3`
Expected: all pass (existing + 6 new carousel tests)

- [ ] **Step 4: Commit**

```bash
git add src/components/CharacterImageSelection.tsx
git commit -m "feat(ui): character carousel — 1-at-a-time + prev/regen + 1-ahead prefetch"
```

---

## Manual verification (after deploy / on the running app)

- [ ] Create a character → **one** image appears (not 3), with the halftone-dot loader + staged text while generating.
- [ ] First image: **no ‹ 이전** button; **재생성 ›** present.
- [ ] Click 재생성 → next style appears (fast, since prefetched); now **‹ 이전** appears.
- [ ] Click ‹ 이전 → instant return to the first (no regeneration).
- [ ] After 3 styles seen, the right button disappears.
- [ ] Each session shows the 3 styles in a (potentially) different order.
- [ ] Selecting a style → the 20 storybook pages render in that art style (existing linkage).
- [ ] Step 1 shows **작가 이름** first, then 주인공 종류 / 주인공 이름.

---

## Notes / Non-Goals
- Backend `generate-character-images` unchanged (already single-variant via `variantIndex`).
- `onConfirm` signature preserved → `HomePage.handleStep2Complete` unchanged (`images3[styleIdx]`).
- `initialImages` IS honored: `HomePage` passes `characterImages` (the `images3` array) when navigating back to Step 2. On mount the carousel restores `revealed` from its non-empty entries (no regeneration), preserving the back-nav flow. "Next unseen" style is computed from the shuffled order minus already-revealed styleIdxs, so restore + regen stay consistent.
- `selectedArtStyleVariantIndex` = the real style index, preserving the character↔page art-style link.
