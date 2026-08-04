# 부록 Phase 2d — 무대 성장 + 무료 티저 + 잠긴 지도

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ① 낱말이 **아이가 푼 만큼** 자란다 ② **무료 유저가 슬롯 1을 끝까지 해본다** ③ 그 정점에서 잠긴 슬롯 2~5가 지도로 나타난다.

**Architecture:** 무대 성장은 슬롯 번호가 아니라 **완주 상태**를 따른다 — `PreviewStory`가 슬롯별 완료를 들고 있고 `buildAppendixLeaves`에 넘긴다. 무료 티저는 부록을 **결제 게이트에서 떼어내되 슬롯 1만** 연다(`appendixAccess.ts` 순수 판정).

**Tech Stack:** TypeScript · React 18 · `node --test`(순수) + vitest/jsdom · 기존 `motion` v12

## Global Constraints

- **스펙 원본**: `docs/…/2026-08-04-book-appendix-vocabulary-design.md` §4.1(무대 성장) · §7(CTA) · D8(슬롯 1 통째 무료)
- **범위 밖**: 슬롯 2·4 활동 · 슬롯 3 게임 · 슬롯 5 부모 카드 · nature 외 테마
- **불변식 1·2·5** 유지 (gloss · 오답 개념 없음 · 결정론)
- **소리 예산(§5·S10)**: 새 SFX **0**. 진입은 `DESIGN.md` §12 ① 재사용이고, **무료 유저는 도중에 끊긴다**(§7.2 ④)
- **§6.2**: 한 화면에 움직이는 것 **최대 2개**. `prefers-reduced-motion`이면 성장 연출 생략, **최종 상태로 즉시 전이**
- **흐림 금지(§7.2 ③)**: 잠긴 것은 blur가 아니라 **닫힌 채 은은히 맥동**
- **react-pageflip 함정**(`DEV-LESSONS.md` 2026-08-04): 리프 루트 인라인 `style` 금지 · 자식 길이 바뀌면 `key`에 그 축
- **브라우저 실측 필수**(`frontend` 스킬) — 커밋 전
- **브랜치**: `feat/appendix-teaser`

## 실측 (이 계획의 전제)

| # | 사실 | 근거 |
|---|---|---|
| T1 | `hasAppendix = !!appendixWords && hasPaidDigital` — **부록이 결제자 전용** | `PreviewStory.tsx:1402` |
| T2 | 무료 유저는 본문 `FREE_PREVIEW_PAGES`(4) 다음에서 막힌다 | `shouldOpenPaywallOnNext` |
| T3 | 바 점프도 `resolveJumpTarget`이 무료 구간 밖이면 **CTA 게이트로 돌려보낸다** | `readingPosition.ts` |
| T4 | ⚠️ **T1~T3의 합 = 무료 유저가 부록에 도달할 경로가 0이다** | 위 셋 |
| T5 | 무대 성장이 `grownUpTo={slot.index}` — **페이지만 넘겨도 자란다** | `appendixPages.tsx:36` |
| T6 | `ListenAndFind`에 `onAllDone`이 이미 있다(지금은 미사용) | `ListenAndFind.tsx` |

## File Structure

| 파일 | 책임 |
|---|---|
| `src/lib/appendix/appendixAccess.ts` (신규) | 누가 어느 슬롯을 여는가 + 성장 단계 계산. **순수** |
| `src/components/appendix/AppendixMap.tsx` (신규) | 잠긴 슬롯 2~5 지도 + CTA |
| `src/components/appendix/appendixPages.tsx` (수정) | 접근 판정·성장 단계를 인자로 |
| `src/components/appendix/AppendixSlotPage.tsx` (수정) | 잠긴 슬롯 표시 |
| `src/lib/readingPosition.ts` (수정) | 무료 유저의 **부록 슬롯 1 점프 허용** |
| `src/pages/PreviewStory.tsx` (수정) | 완주 상태 보유 + 게이트 전환 |

---

### Task 1: 접근 판정 + 성장 단계 (순수)

**Files:** Create `src/lib/appendix/appendixAccess.ts` + `.test.ts`

**Interfaces (Task 2·3이 그대로 쓴다):**
- `FREE_APPENDIX_SLOT = 1`
- `isSlotUnlocked(slot: number, hasPaid: boolean): boolean`
- `stageGrowth(solvedSlots: readonly number[]): number` — 1~5
- `appendixEntryPage(storyPageCount: number): number`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { FREE_APPENDIX_SLOT, appendixEntryPage, isSlotUnlocked, stageGrowth } from "./appendixAccess.ts";

test("무료 유저는 슬롯 1만 연다 — D8 '슬롯 1 한 장 통째로 무료'", () => {
  assert.equal(FREE_APPENDIX_SLOT, 1);
  assert.equal(isSlotUnlocked(1, false), true);
  for (const s of [2, 3, 4, 5]) assert.equal(isSlotUnlocked(s, false), false, `슬롯 ${s}`);
});

test("결제자는 다섯 장 전부 연다", () => {
  for (const s of [1, 2, 3, 4, 5]) assert.equal(isSlotUnlocked(s, true), true);
});

test("무대는 **푼 만큼** 자란다 — 페이지를 넘긴 것과 무관하다(T5 교정)", () => {
  assert.equal(stageGrowth([]), 1);
  assert.equal(stageGrowth([1]), 2);
  assert.equal(stageGrowth([1, 2]), 3);
  assert.equal(stageGrowth([1, 2, 3, 4]), 5);
});

test("성장은 5에서 멈추고, 순서가 뒤죽박죽이어도 개수로 센다", () => {
  assert.equal(stageGrowth([1, 2, 3, 4, 5]), 5);
  assert.equal(stageGrowth([3, 1]), 3);
});

test("중복 완주는 한 번으로 센다 — 다시 풀어도 무대가 더 자라지 않는다", () => {
  assert.equal(stageGrowth([1, 1, 1]), 2);
});

test("부록 진입 페이지 = 본문 다음 장. 본문이 15장이어도 성립한다(S11)", () => {
  assert.equal(appendixEntryPage(20), 21);
  assert.equal(appendixEntryPage(15), 16);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/appendix/appendixAccess.test.ts`

- [ ] **Step 3: 구현**

```ts
/**
 * 부록 접근·성장 판정 — **순수**.
 *
 * ⚠️ 본문 페이지 수를 **인자로** 받는다. 상수를 읽으면 본문 15p 전환에서 깨진다(스펙 S11).
 */

/** 무료로 여는 슬롯(스펙 D8) — 완주의 쾌감을 한 번 온전히 준다. */
export const FREE_APPENDIX_SLOT = 1;

export function isSlotUnlocked(slot: number, hasPaid: boolean): boolean {
  return hasPaid || slot === FREE_APPENDIX_SLOT;
}

/**
 * 무대 성장 단계(1~5) — **아이가 푼 슬롯 수 + 1**.
 *
 * 슬롯 번호를 쓰면 **페이지만 넘겨도 자란다**(2c까지의 동작). 그러면 "무대가 곧 진행 표시"
 * (스펙 §4.1)라는 말이 거짓이 된다 — 아무것도 안 한 아이의 무대가 다 자라 있다.
 */
export function stageGrowth(solvedSlots: readonly number[]): number {
  const n = new Set(solvedSlots).size;
  return Math.min(5, Math.max(1, n + 1));
}

/** 부록이 시작되는 스토리 페이지. */
export function appendixEntryPage(storyPageCount: number): number {
  return storyPageCount + 1;
}
```

- [ ] **Step 4: 통과 확인 + 커밋**

Run: `node --test src/lib/appendix/appendixAccess.test.ts` → **6 passed**

```bash
git checkout -b feat/appendix-teaser
git add src/lib/appendix/appendixAccess.ts src/lib/appendix/appendixAccess.test.ts
git commit -m "feat(appendix): 접근 판정 + 무대 성장(푼 만큼)

무대가 슬롯 번호를 따르면 페이지만 넘겨도 자란다 — 아무것도 안 한
아이의 무대가 다 자라 있게 된다. '무대가 곧 진행 표시'(§4.1)가
참이려면 **푼 슬롯 수**를 따라야 한다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: 무료 유저의 도달 경로 (T4 해소)

**Files:** Modify `src/lib/readingPosition.ts` + `.test.ts`

**Interfaces:**
- 변경: `resolveJumpTarget(requestedPage, freePreviewPages, hasPaid, opts?: { appendixEntry?: number })`
- ⚠️ 기존 3인자 호출은 그대로 동작한다(선택 인자)

- [ ] **Step 1: 실패하는 테스트를 쓴다** (`readingPosition.test.ts` 맨 아래)

```ts
test("무료 유저도 **부록 슬롯 1**로는 점프할 수 있다 — 없으면 티저에 도달할 길이 0이다", () => {
  // 본문 20장 → 부록 진입 = 21
  assert.equal(resolveJumpTarget(21, 4, false, { appendixEntry: 21 }), 21);
});

test("무료 유저의 부록 슬롯 2 이상 점프는 슬롯 1로 모인다 — 잠긴 곳으로 안 보낸다", () => {
  for (const p of [22, 23, 24, 25]) {
    assert.equal(resolveJumpTarget(p, 4, false, { appendixEntry: 21 }), 21, `${p}쪽`);
  }
});

test("무료 유저의 **본문** 잠금 구간은 그대로 CTA 게이트로 — 기존 정책 불변", () => {
  assert.equal(resolveJumpTarget(12, 4, false, { appendixEntry: 21 }), 5);
});

test("결제자는 어디로든 그대로", () => {
  assert.equal(resolveJumpTarget(24, 4, true, { appendixEntry: 21 }), 24);
});

test("음성 대조: appendixEntry가 없으면 예전과 완전히 같다(회귀 0)", () => {
  assert.equal(resolveJumpTarget(21, 4, false), 5);
  assert.equal(resolveJumpTarget(12, 4, false), 5);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/readingPosition.test.ts`

- [ ] **Step 3: 구현** — `resolveJumpTarget`을 이렇게 바꾼다

```ts
export function resolveJumpTarget(
  requestedPage: number,
  freePreviewPages: number,
  hasPaid: boolean,
  opts: { appendixEntry?: number } = {},
): number {
  if (hasPaid) return requestedPage;
  const { appendixEntry } = opts;
  // 부록 티저(스펙 D8·§7.2 ⑥) — 무료 유저도 **슬롯 1에는** 갈 수 있어야 한다.
  // 이게 없으면 본문 잠금(4쪽 이후)에 막혀 티저에 도달할 경로가 0이다.
  if (appendixEntry !== undefined && requestedPage >= appendixEntry) return appendixEntry;
  if (requestedPage > freePreviewPages) return freePreviewPages + 1;
  return requestedPage;
}
```

- [ ] **Step 4: 통과 확인 + 커밋**

Run: `node --test src/lib/readingPosition.test.ts` → 기존 + 신규 5건 전부 통과

```bash
git add src/lib/readingPosition.ts src/lib/readingPosition.test.ts
git commit -m "feat(appendix): 무료 유저의 부록 도달 경로

무료 유저는 본문 4쪽에서 막히고 바 점프도 CTA 게이트로 돌아간다 —
즉 부록 티저(D8)에 **도달할 경로가 0이었다.** 슬롯 1로만 예외를 연다.
본문 잠금 정책은 그대로다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: 잠긴 지도 + 슬롯 잠금 표시

**Files:** Create `src/components/appendix/AppendixMap.tsx` + `.test.tsx` · Modify `AppendixSlotPage.tsx`

**Interfaces:**
- `AppendixMap` — props `{ slots: readonly AppendixSlot[]; solvedSlots: number[]; hasPaid: boolean; onPayClick: () => void }`
- `AppendixSlotPage` props 추가: `locked?: boolean`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```tsx
import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { AppendixMap } from './AppendixMap';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';

afterEach(() => cleanup());
const P = (o = {}) => ({ slots: APPENDIX_SLOTS, solvedSlots: [1], hasPaid: false, onPayClick: vi.fn(), ...o });

test('다섯 문을 전부 보여준다 — 무엇이 남았는지가 정보다', () => {
  const { container } = render(<AppendixMap {...P()} />);
  expect(container.querySelectorAll('[data-testid="map-door"]')).toHaveLength(5);
});

test('무료 유저에게 슬롯 1은 열림, 2~5는 잠김으로 표시된다', () => {
  const { container } = render(<AppendixMap {...P()} />);
  const doors = [...container.querySelectorAll('[data-testid="map-door"]')];
  expect(doors[0].getAttribute('data-locked')).toBe('false');
  for (const d of doors.slice(1)) expect(d.getAttribute('data-locked')).toBe('true');
});

test('잠긴 문에 blur를 쓰지 않는다 — 흐림은 품질이 낮다는 신호다(§7.2 ③)', () => {
  const { container } = render(<AppendixMap {...P()} />);
  const locked = container.querySelector('[data-locked="true"]') as HTMLElement;
  expect(locked.className).not.toMatch(/blur/);
});

test('잠긴 문을 세 번 눌러야 CTA가 뜬다 — 한 번에 결제창을 열지 않는다(§7.2 ⑤)', () => {
  const onPayClick = vi.fn();
  const { container } = render(<AppendixMap {...P({ onPayClick })} />);
  const locked = container.querySelector('[data-locked="true"]')!;
  fireEvent.click(locked);
  fireEvent.click(locked);
  expect(onPayClick).not.toHaveBeenCalled();
  fireEvent.click(locked);
  expect(onPayClick).toHaveBeenCalledTimes(1);
});

test('결제자에겐 지도가 잠긴 문 없이 보인다', () => {
  const { container } = render(<AppendixMap {...P({ hasPaid: true })} />);
  expect(container.querySelector('[data-locked="true"]')).toBeNull();
});

test('푼 슬롯이 표시된다 — 무엇을 했는지가 보여야 남은 것이 욕망이 된다', () => {
  const { container } = render(<AppendixMap {...P({ solvedSlots: [1] })} />);
  expect(container.querySelector('[data-testid="map-door"]')!.getAttribute('data-solved')).toBe('true');
});
```

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/components/appendix/AppendixMap.test.tsx`

- [ ] **Step 3: 구현**

```tsx
import { useState } from "react";
import { cn } from "@/lib/utils";
import type { AppendixSlot } from "@/lib/appendix/appendixJourney";
import { isSlotUnlocked } from "@/lib/appendix/appendixAccess";
import { pieceColor } from "@/lib/rewardPieces";

export interface AppendixMapProps {
  slots: readonly AppendixSlot[];
  solvedSlots: number[];
  hasPaid: boolean;
  onPayClick: () => void;
}

/** 잠긴 문을 몇 번 눌러야 CTA가 뜨는가 — 한 번에 열면 거부처럼 읽힌다(§7.2 ⑤). */
const NUDGE_BEFORE_CTA = 3;

/**
 * 부록 지도 — 슬롯 1을 끝낸 **정점에** 나타난다(스펙 §7.2 ②).
 *
 * 처음부터 보여주면 목차(정보)지만, 낱말이 무대에 심긴 뒤에 나타나면 욕망이다.
 * 잠긴 문은 **흐리지 않는다** — 흐림은 "품질이 낮다"는 신호다. 닫힌 채 은은히 맥동한다(§7.2 ③).
 * 탭해도 부정음·거부 문구가 없다. 세 번 두드리면 CTA가 올라온다 — **아이가 조르는 걸 부모가 본다.**
 */
export function AppendixMap({ slots, solvedSlots, hasPaid, onPayClick }: AppendixMapProps) {
  const [knocks, setKnocks] = useState(0);
  const solved = new Set(solvedSlots);

  const knock = () => {
    const n = knocks + 1;
    setKnocks(n);
    if (n >= NUDGE_BEFORE_CTA) onPayClick();
  };

  return (
    <ul className="flex flex-col gap-2">
      {slots.map((s, i) => {
        const unlocked = isSlotUnlocked(s.index, hasPaid);
        return (
          <li key={s.index}>
            <button
              type="button"
              data-testid="map-door"
              data-locked={String(!unlocked)}
              data-solved={String(solved.has(s.index))}
              onClick={unlocked ? undefined : knock}
              disabled={unlocked}
              className={cn(
                "w-full min-h-[44px] rounded-2xl border-[3px] px-4 py-2.5 text-left",
                "bg-card transition-transform duration-200 ease-out",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                // 잠긴 문은 흐리지 않는다 — 닫힌 채 은은히 맥동한다(§7.2 ③)
                !unlocked && "animate-pulse cursor-pointer",
                unlocked && "opacity-100",
              )}
              style={{ borderColor: pieceColor(i) }}
            >
              <span className="text-[11px] text-muted-foreground">{s.index} / 5 · {s.layer}</span>
              <span className="block text-sm font-bold">{s.title}</span>
              {solved.has(s.index) && (
                <span className="text-[11px] text-primary">방금 했어요</span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
```

⚠️ `animate-pulse`는 **잠긴 문 전부**에 붙으므로 한 화면에 넷이 움직인다 — §6.2("최대 2개") 위반이다. **가장 큰 문(슬롯 3 게임) 하나만** 맥동시키고 나머지는 정적으로 둘 것. Step 4에서 브라우저로 보고 조정한다.

- [ ] **Step 4: 통과 확인 + 모션 조정**

Run: `npx vitest run src/components/appendix/AppendixMap.test.tsx` → **6 passed**

그다음 `!unlocked && "animate-pulse"` → `!unlocked && s.index === 3 && "animate-pulse"`로 좁힌다(§6.2).

- [ ] **Step 5: 잠긴 슬롯 표시**

`AppendixSlotPage.tsx`에 `locked?: boolean` 추가 — 잠겼으면 활동 자리에 지도를 넣을 수 있게 `children`은 그대로 두고, 헤더에 표시만:

```tsx
        {locked && (
          <span className="text-[11px] font-semibold text-primary">아직 잠겨 있어요</span>
        )}
```

- [ ] **Step 6: 커밋**

```bash
npm run verify
git add src/components/appendix/
git commit -m "feat(appendix): 잠긴 지도 + 슬롯 잠금 표시

지도는 슬롯 1을 끝낸 정점에 나타난다 — 처음부터 보여주면 목차(정보)고,
낱말이 심긴 뒤에 나타나면 욕망이다(§7.2 ②).

잠긴 문은 흐리지 않는다. 흐림은 '품질이 낮다'는 신호다(§7.2 ③).
세 번 두드려야 CTA가 뜬다 — 한 번에 열면 거부처럼 읽힌다(⑤).

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: 배선 + 브라우저 검증

**Files:** Modify `appendixPages.tsx` · `PreviewStory.tsx`

- [ ] **Step 1: 리프 조립에 접근·성장 전달**

`appendixPages.tsx` — `BuildAppendixLeavesArgs`에 추가하고 `grownUpTo`를 교체:

```tsx
  hasPaid: boolean;
  solvedSlots: number[];
  onSlotSolved: (slot: number) => void;
  onPayClick: () => void;
```
```tsx
    // ⚠️ 슬롯 번호가 아니라 **푼 만큼**(T5 교정 — 페이지만 넘겨도 자라던 것)
    const stage = (
      <AppendixStage key={`apx-stage-${slot.index}`} words={words} theme={theme}
        grownUpTo={stageGrowth(solvedSlots)} />
    );
    const unlocked = isSlotUnlocked(slot.index, hasPaid);
    const activity = slot.index === 1
      ? <ListenAndFind questions={listenQuestions} onAllDone={() => onSlotSolved(1)} />
      : unlocked
        ? null
        : <AppendixMap slots={APPENDIX_SLOTS} solvedSlots={solvedSlots} hasPaid={hasPaid} onPayClick={onPayClick} />;
```

⚠️ 슬롯 1을 끝낸 **직후에 지도가 뜨는 것**(§7.2 ②)은 `ListenAndFind`의 `onAllDone` 뒤에 슬롯 1 페이지 안에서 지도를 보여주는 것이 맞다. Step 2에서 그 자리에 넣는다.

- [ ] **Step 2: 슬롯 1 완주 직후 지도**

`ListenAndFind` 아래에 조건부로:

```tsx
      ? <>
          <ListenAndFind questions={listenQuestions} onAllDone={() => onSlotSolved(1)} />
          {solvedSlots.includes(1) && (
            <AppendixMap slots={APPENDIX_SLOTS} solvedSlots={solvedSlots} hasPaid={hasPaid} onPayClick={onPayClick} />
          )}
        </>
      : …
```

- [ ] **Step 3: `PreviewStory` 배선**

```tsx
  const [solvedSlots, setSolvedSlots] = useState<number[]>([]);
  const markSlotSolved = useCallback((slot: number) => {
    setSolvedSlots((prev) => (prev.includes(slot) ? prev : [...prev, slot]));
  }, []);

  // 부록은 **결제자 전용이 아니다** — 슬롯 1은 무료 티저다(D8).
  const hasAppendix = !!appendixWords;
```

그리고 `buildAppendixLeaves` 호출에 `hasPaid: hasPaidDigital` · `solvedSlots` · `onSlotSolved: markSlotSolved` · `onPayClick: openPayModal` 추가.

바 점프에 부록 진입을 알린다 — `ReadingPositionBar`에 prop 추가하고 `resolveJumpTarget` 호출에 `{ appendixEntry }` 전달:

```tsx
                      appendixEntry={hasAppendix ? appendixEntryPage(STORYBOOK_PAGE_COUNT) : undefined}
```

⚠️ **`key`에 `hasAppendix` 축이 이미 있다**(2b) — 무료 유저에게도 부록이 생기므로 자식 수가 또 바뀐다. 그 key가 이미 그걸 덮는지 확인할 것.

- [ ] **Step 4: 기계 검증** — Run: `npm run verify`

- [ ] **Step 5: `frontend` 스킬로 브라우저 검증**

| # | 절차 | 기대 |
|---|---|---|
| D1 | **미결제** 상태로 진입 | 읽기 위치 바에 **부록 구간이 보인다** |
| D2 | 그 구간을 탭 | **부록 슬롯 1로 간다**(본문 CTA 게이트로 안 튕긴다) |
| D3 | 슬롯 1 5문항 완주 | 완주 직후 **지도가 나타나고** 슬롯 2~5가 잠김으로 |
| D4 | 무대 확인 | 낱말이 **한 단계 자랐다**(`data-grown="2"`) |
| D5 | 잠긴 문 3회 탭 | 부정음 없이 **CTA가 올라온다** |
| D6 | 결제 상태 | 지도에 잠긴 문 0 · 슬롯 2~5 진입 가능 |
| D7 | 아무것도 안 풀고 슬롯 이동 | 무대가 **안 자란다**(`data-grown="1"` 유지 — T5 교정 확인) |
| D8 | 모바일 390×844 | 위 전부 동일 |
| D9 | 콘솔 | 신규 에러·경고 **0** |

- [ ] **Step 6: 커밋 + PR** (`frontend` 통과 후)

---

## Self-Review

**1. 스펙 커버리지**

| 요구 | 태스크 |
|---|---|
| §4.1 무대가 곧 진행 표시 | T1 `stageGrowth` + T4 배선 + D4·D7 |
| D8 슬롯 1 통째 무료 | T1 `isSlotUnlocked` + T2 도달 경로 + D2 |
| §7.2 ② 정점에 지도 | T4 Step 2 + D3 |
| §7.2 ③ 흐림 아닌 빛남 | T3 테스트가 blur 금지 |
| §7.2 ⑤ 3회 탭 후 CTA | T3 + D5 |
| §7.2 ⑥ 바가 두 번째 진입로 | T2 + D1·D2 |
| §6.2 움직임 최대 2개 | T3 Step 4 조정 |
| S11 본문 길이 무관 | T1 `appendixEntryPage(count)` |

**범위 밖(명시)**: 슬롯 2·4·5 활동 · 슬롯 3 게임 · 진입 2초 의식(§7.2 ④ 아르페지오 중단) — **소리 연출은 별도**로 뺀다. `DESIGN.md` §12 재사용이라 편집장 청취 판정이 필요하고, 그건 코드가 아니라 판정 대기 항목이다.

**2. 플레이스홀더**: 없음.

**3. 타입 일관성**: `stageGrowth(number[])`·`isSlotUnlocked(number, boolean)`이 T1 정의 → T3·T4 소비까지 동일. `resolveJumpTarget`의 4번째 인자는 **선택**이라 기존 3인자 호출이 안 깨진다(T2 음성 대조가 잠근다).

## 구현자에게: 알려진 함정

- **`hasAppendix`에서 `hasPaidDigital`을 떼면 자식 수가 또 바뀐다.** 2b가 넣은 `key`의 `apx/noapx` 축이 그걸 덮는지 확인 — 안 덮으면 `insertBefore` 크래시가 재발한다(`DEV-LESSONS.md`).
- **잠긴 문 넷을 다 맥동시키면 §6.2 위반**(한 화면 최대 2개). 슬롯 3 하나만.
- `resolveJumpTarget`의 4번째 인자는 **선택으로 유지**할 것 — 필수로 바꾸면 기존 호출부가 전부 깨진다.
