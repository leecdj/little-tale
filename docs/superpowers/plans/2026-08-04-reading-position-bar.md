# 읽기 위치 바 (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 완성 동화책 뷰어에서 탭 한 번으로 임의 페이지로 이동하는 읽기 위치 바를 추가한다. 지금은 2쪽에서 6쪽으로 가려면 ▶를 네 번 눌러야 하고, 모바일엔 페이지 점프 UI가 아예 없다.

**Architecture:** 순수 계산(페이지↔바 위치 매핑, 잠금 판정)을 `src/lib/readingPosition.ts`에 두고 `node --test`로 검증한다. `ReadingPositionBar.tsx`는 그 함수들을 소비하는 표시·입력 계층이고 vitest(jsdom)로 검증한다. `PreviewStory.tsx`는 바를 배치하고 점프를 기존 flipbook 엔진에 위임한다.

**Tech Stack:** React 18 + TypeScript · Tailwind(토큰만) · `react-pageflip` · `node --test`(순수 로직) + vitest/jsdom(컴포넌트)

## Global Constraints

- **스펙 원본**: `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` §8.4. 이 계획은 그 스펙의 **Phase 1**이다.
- **상수 분리(§8.3)는 이 계획에 포함하지 않는다.** Phase 1엔 부록 페이지가 없어 `TOTAL_BOOK_PAGES`의 소비자가 0이다 — 소비자 없는 producer는 orphan이다(`CLAUDE.md` 객관성 절). `STORYBOOK_PAGE_COUNT`를 **건드리지 않는다.**
- **색·라운딩·그림자는 Tailwind/CSS 토큰만.** 컴포넌트에 하드코딩 hex 금지, 새 hex 발명 금지 (`docs/DESIGN.md` §0-1).
- **UI에 렌더되는 이모지 금지** (`docs/DESIGN.md` §7.11 승격 조항).
- **터치 타깃 ≥ 44px** (`docs/DESIGN.md`). 바 트랙 자체는 12px이므로 히트 영역을 패딩으로 확보한다.
- **테스트 러너 경계는 확장자다**: `*.test.ts` → `node --test` / `*.test.tsx` → vitest. 섞지 않는다 (`vitest.config.ts` 주석).
- **브랜치**: 이 계획은 `docs/appendix-vocabulary-design`이 아니라 **새 브랜치**에서 구현한다(`feat/reading-position-bar`). main 직접 커밋·본인 머지 금지 (`CLAUDE.md` 절대룰 #9).
- **완료 검증 명령**: `npm run verify` (= `npm test` + `npm run typecheck` + `npm run docs-lint`). `tsc -p tsconfig.json` 금지.

## 페이지 번호 규약 (전 태스크 공통)

이 계획에서 **"스토리 페이지"**는 `previewFlipIndex.ts`의 규약을 따른다:

| 값 | 의미 |
|---|---|
| `0` | 표지 |
| `1 … storyPageCount` | 본문 |
| `storyPageCount+1 … storyPageCount+appendixCount` | 부록 (Phase 2에서 채워짐, Phase 1은 `appendixCount = 0`) |

**flip 인덱스와 다르다.** 데스크탑은 본문 1페이지 = 2리프라 `storyPage * 2`가 flip 인덱스다(`previewFlipIndex.ts:32`). 변환은 기존 `storyPageToFlipIndex` / `flipIndexToStoryPage`가 이미 한다 — **새로 만들지 않는다.**

## File Structure

| 파일 | 책임 |
|---|---|
| `src/lib/readingPosition.ts` (신규) | 페이지 ↔ 바 위치(%) 양방향 매핑, 잠금 구간 시작 위치, 점프 목적지 해석. **순수 함수만, DOM·React 참조 0** |
| `src/lib/readingPosition.test.ts` (신규) | 위 함수 검증 (`node --test`) |
| `src/components/book/ReadingPositionBar.tsx` (신규) | 트랙 렌더 + 포인터/키보드 입력 → 페이지 번호. 계산은 전부 `readingPosition.ts`에 위임 |
| `src/components/book/ReadingPositionBar.test.tsx` (신규) | 컴포넌트 검증 (vitest/jsdom) |
| `src/pages/PreviewStory.tsx` (수정) | 바 배치(모바일·데스크탑) + 점프를 flipbook에 위임 |

---

### Task 1: 순수 계산 계층 (`readingPosition.ts`)

**Files:**
- Create: `src/lib/readingPosition.ts`
- Test: `src/lib/readingPosition.test.ts`

**Interfaces:**
- Consumes: 없음 (이 계획의 첫 태스크, 외부 의존 0)
- Produces — Task 2가 이 이름·시그니처 그대로 쓴다:
  - `APPENDIX_GAP_RATIO: number`
  - `barSlotWidth(storyPageCount: number, appendixCount: number): number`
  - `pageToBarPercent(page: number, storyPageCount: number, appendixCount: number): number`
  - `barPercentToPage(percent: number, storyPageCount: number, appendixCount: number): number`
  - `appendixStartPercent(storyPageCount: number, appendixCount: number): number | null`
  - `lockZoneStartPercent(freePreviewPages: number, storyPageCount: number, appendixCount: number, hasPaid: boolean): number | null`
  - `resolveJumpTarget(requestedPage: number, freePreviewPages: number, hasPaid: boolean): number`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/readingPosition.test.ts` 생성:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  APPENDIX_GAP_RATIO,
  appendixStartPercent,
  barPercentToPage,
  barSlotWidth,
  lockZoneStartPercent,
  pageToBarPercent,
  resolveJumpTarget,
} from "./readingPosition.ts";

// 슬롯 모델: 표지(0) + 본문(1..N) + 부록(N+1..N+A). 부록이 있으면 본문과 부록 사이에
// APPENDIX_GAP_RATIO 만큼 시각적 간극이 들어간다(= 부록이 "떨어져 붙어 있다"는 신호).

test("왕복 보존: 모든 페이지에서 percent→page가 원래 페이지로 돌아온다 (부록 없음)", () => {
  for (let p = 0; p <= 20; p++) {
    const pct = pageToBarPercent(p, 20, 0);
    assert.equal(barPercentToPage(pct, 20, 0), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("왕복 보존: 부록 5장이 붙어도 표지~부록끝 전 구간에서 보존된다", () => {
  for (let p = 0; p <= 25; p++) {
    const pct = pageToBarPercent(p, 20, 5);
    assert.equal(barPercentToPage(pct, 20, 5), p, `page ${p} 왕복 실패 (pct=${pct})`);
  }
});

test("부록이 없으면 간극이 0이라 슬롯 폭이 1/(1+N)", () => {
  assert.equal(barSlotWidth(20, 0), 1 / 21);
  assert.equal(appendixStartPercent(20, 0), null);
});

test("부록이 있으면 슬롯 폭이 간극만큼 줄고, 부록 구간 시작 위치가 나온다", () => {
  const w = barSlotWidth(20, 5);
  assert.equal(w, (1 - APPENDIX_GAP_RATIO) / 26);
  const start = appendixStartPercent(20, 5);
  assert.ok(start !== null);
  // 부록 첫 장(21)의 중심은 부록 구간 시작보다 오른쪽에 있다
  assert.ok(pageToBarPercent(21, 20, 5) > start!);
});

test("간극 구간 탭: 왼쪽 절반은 본문 마지막, 오른쪽 절반은 부록 첫 장으로 스냅", () => {
  const w = barSlotWidth(20, 5);
  const storyEnd = (1 + 20) * w; // 본문 구간 오른쪽 끝(0~1)
  const leftOfGap = (storyEnd + APPENDIX_GAP_RATIO * 0.25) * 100;
  const rightOfGap = (storyEnd + APPENDIX_GAP_RATIO * 0.75) * 100;
  assert.equal(barPercentToPage(leftOfGap, 20, 5), 20);
  assert.equal(barPercentToPage(rightOfGap, 20, 5), 21);
});

test("범위 밖 percent는 clamp된다 — 바 밖을 눌러도 죽지 않는다", () => {
  assert.equal(barPercentToPage(-50, 20, 0), 0);
  assert.equal(barPercentToPage(150, 20, 0), 20);
  assert.equal(barPercentToPage(150, 20, 5), 25);
});

test("미결제: 잠긴 페이지를 요청하면 CTA 게이트 페이지로 보낸다", () => {
  // 무료 4장 → 5쪽 이후는 잠김. 게이트 페이지 = 5(마지막 무료 다음).
  assert.equal(resolveJumpTarget(12, 4, false), 5);
  assert.equal(resolveJumpTarget(5, 4, false), 5);
});

test("미결제: 무료 구간 안이면 요청한 페이지 그대로 간다", () => {
  assert.equal(resolveJumpTarget(0, 4, false), 0);
  assert.equal(resolveJumpTarget(4, 4, false), 4);
});

test("결제자는 어디로든 그대로 간다 — 음성 대조(미결제와 같은 입력이 다른 결과)", () => {
  assert.equal(resolveJumpTarget(12, 4, true), 12);
  assert.notEqual(resolveJumpTarget(12, 4, true), resolveJumpTarget(12, 4, false));
});

test("잠금 구간 시작 위치: 결제자는 null, 미결제는 무료 마지막 슬롯의 오른쪽 끝", () => {
  assert.equal(lockZoneStartPercent(4, 20, 0, true), null);
  const pct = lockZoneStartPercent(4, 20, 0, false);
  assert.ok(pct !== null);
  // 마지막 무료 페이지(4)의 중심보다 오른쪽, 첫 잠금 페이지(5)의 중심보다 왼쪽
  assert.ok(pct! > pageToBarPercent(4, 20, 0));
  assert.ok(pct! < pageToBarPercent(5, 20, 0));
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npm run test:logic 2>&1 | grep -A3 readingPosition | head -20`
Expected: FAIL — `Cannot find module './readingPosition.ts'`

- [ ] **Step 3: 최소 구현을 쓴다**

`src/lib/readingPosition.ts` 생성:

```ts
/**
 * 읽기 위치 바의 순수 계산 계층.
 *
 * 슬롯 모델 — 표지(0) · 본문(1..N) · 부록(N+1..N+A)이 각각 같은 폭의 슬롯 하나를 갖는다.
 * 부록이 있으면 본문과 부록 사이에 `APPENDIX_GAP_RATIO`만큼 간극을 넣어 "떨어져 붙어 있다"를
 * 시각으로 만든다(스펙 §8.4).
 *
 * ⚠️ 여기 나오는 페이지 번호는 **스토리 페이지**다 — flip 인덱스가 아니다.
 *    데스크탑은 본문 1페이지 = 2리프이므로 변환은 `previewFlipIndex.ts`가 한다.
 */

/** 본문과 부록 사이 시각적 간극 — 바 전체 폭 대비 비율. */
export const APPENDIX_GAP_RATIO = 0.04;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** 한 페이지가 바에서 차지하는 폭(0~1). 표지도 한 슬롯을 갖는다. */
export function barSlotWidth(storyPageCount: number, appendixCount: number): number {
  const slots = 1 + storyPageCount + appendixCount;
  const gap = appendixCount > 0 ? APPENDIX_GAP_RATIO : 0;
  return (1 - gap) / slots;
}

/** 스토리 페이지 → 바 위치(%). 슬롯의 **중심**을 반환한다. */
export function pageToBarPercent(page: number, storyPageCount: number, appendixCount: number): number {
  const w = barSlotWidth(storyPageCount, appendixCount);
  const gap = appendixCount > 0 && page > storyPageCount ? APPENDIX_GAP_RATIO : 0;
  return ((page + 0.5) * w + gap) * 100;
}

/** 바 위치(%) → 스토리 페이지. `pageToBarPercent`의 역함수(왕복 보존). */
export function barPercentToPage(percent: number, storyPageCount: number, appendixCount: number): number {
  const w = barSlotWidth(storyPageCount, appendixCount);
  const x = clamp(percent / 100, 0, 1);
  const storyEnd = (1 + storyPageCount) * w;
  if (appendixCount > 0 && x >= storyEnd + APPENDIX_GAP_RATIO / 2) {
    const page = Math.floor((x - APPENDIX_GAP_RATIO) / w);
    return clamp(page, storyPageCount + 1, storyPageCount + appendixCount);
  }
  return clamp(Math.floor(x / w), 0, storyPageCount);
}

/** 부록 구간이 시작되는 위치(%). 부록이 없으면 null. */
export function appendixStartPercent(storyPageCount: number, appendixCount: number): number | null {
  if (appendixCount <= 0) return null;
  const w = barSlotWidth(storyPageCount, appendixCount);
  return ((1 + storyPageCount) * w + APPENDIX_GAP_RATIO) * 100;
}

/**
 * 잠금 구간이 시작되는 위치(%). 결제자는 null(잠긴 구간 없음).
 * 무료 마지막 페이지 슬롯의 **오른쪽 끝** = 첫 잠금 페이지 슬롯의 왼쪽 끝.
 */
export function lockZoneStartPercent(
  freePreviewPages: number,
  storyPageCount: number,
  appendixCount: number,
  hasPaid: boolean,
): number | null {
  if (hasPaid) return null;
  const w = barSlotWidth(storyPageCount, appendixCount);
  return (1 + freePreviewPages) * w * 100;
}

/**
 * 탭한 페이지로 실제로 보낼 곳.
 * 미결제가 잠긴 페이지를 요청하면 **본문 깊숙이 밀어넣지 않고 CTA 게이트 페이지**로 보낸다
 * — 기존 `shouldOpenPaywallOnNext` 정책(마지막 무료 다음 장이 CTA)과 같은 자리다.
 */
export function resolveJumpTarget(requestedPage: number, freePreviewPages: number, hasPaid: boolean): number {
  if (hasPaid) return requestedPage;
  if (requestedPage > freePreviewPages) return freePreviewPages + 1;
  return requestedPage;
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `npm run test:logic 2>&1 | grep -c "^✔" && npm run test:logic 2>&1 | grep -i "fail\|✖" | head`
Expected: 실패 0건. `readingPosition` 테스트 10건 전부 통과.

- [ ] **Step 5: 타입 확인**

Run: `npm run typecheck`
Expected: 에러 0

- [ ] **Step 6: 커밋**

```bash
git checkout -b feat/reading-position-bar
git add src/lib/readingPosition.ts src/lib/readingPosition.test.ts
git commit -m "feat(reading-bar): 읽기 위치 바 순수 계산 계층

페이지↔바 위치 양방향 매핑(왕복 보존), 부록 간극, 잠금 구간 시작,
점프 목적지 해석. DOM·React 의존 0.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: 바 컴포넌트 (`ReadingPositionBar.tsx`)

**Files:**
- Create: `src/components/book/ReadingPositionBar.tsx`
- Test: `src/components/book/ReadingPositionBar.test.tsx`

**Interfaces:**
- Consumes (Task 1): `pageToBarPercent` · `barPercentToPage` · `appendixStartPercent` · `lockZoneStartPercent` · `resolveJumpTarget`
- Produces — Task 3이 이 props 그대로 넘긴다:
  ```ts
  export interface ReadingPositionBarProps {
    currentPage: number;        // 스토리 페이지 (flip 인덱스 아님)
    storyPageCount: number;
    appendixCount?: number;     // 기본 0 — Phase 2가 5를 넘긴다
    freePreviewPages: number;
    hasPaid: boolean;
    onJump: (storyPage: number) => void;
    className?: string;
  }
  export function ReadingPositionBar(props: ReadingPositionBarProps): JSX.Element
  ```

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/components/book/ReadingPositionBar.test.tsx` 생성:

```tsx
import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ReadingPositionBar } from './ReadingPositionBar';

afterEach(() => cleanup());

/**
 * ⚠️ jsdom은 레이아웃을 계산하지 않아 getBoundingClientRect가 전부 0을 준다.
 *    폭이 0이면 탭 → 페이지 계산이 성립하지 않으므로 트랙 rect를 직접 심는다.
 *    (실제 브라우저에선 필요 없다 — 이건 jsdom 한계를 메우는 것이지 로직 우회가 아니다.)
 */
function stubTrackRect(container: HTMLElement, width = 200, left = 0) {
  const track = container.querySelector<HTMLElement>('[data-testid="reading-bar-track"]');
  if (!track) throw new Error('트랙을 찾지 못했다 — 구조가 바뀌었다');
  track.getBoundingClientRect = () =>
    ({ width, left, right: left + width, top: 0, bottom: 12, height: 12, x: left, y: 0, toJSON: () => ({}) }) as DOMRect;
  return track;
}

function baseProps(overrides = {}) {
  return {
    currentPage: 2,
    storyPageCount: 20,
    freePreviewPages: 4,
    hasPaid: true,
    onJump: vi.fn(),
    ...overrides,
  };
}

test('슬라이더 역할과 현재 페이지를 접근성 속성으로 노출한다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps()} />);
  const slider = container.querySelector('[role="slider"]');
  expect(slider).not.toBeNull();
  expect(slider!.getAttribute('aria-valuenow')).toBe('2');
  expect(slider!.getAttribute('aria-valuemin')).toBe('0');
  expect(slider!.getAttribute('aria-valuemax')).toBe('20');
});

test('결제자가 트랙 오른쪽을 탭하면 그 위치의 페이지로 점프한다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const track = stubTrackRect(container, 210); // 슬롯 폭 = 210/21 = 10px
  fireEvent.pointerDown(track, { clientX: 65 }); // 65/210 → 슬롯 6 = 6쪽
  expect(onJump).toHaveBeenCalledWith(6);
});

test('미결제가 잠긴 위치를 탭하면 CTA 게이트 페이지로 보낸다 (본문 깊숙이 X)', () => {
  const onJump = vi.fn();
  const { container } = render(
    <ReadingPositionBar {...baseProps({ onJump, hasPaid: false })} />,
  );
  const track = stubTrackRect(container, 210);
  fireEvent.pointerDown(track, { clientX: 185 }); // 18쪽 근처 = 잠김
  expect(onJump).toHaveBeenCalledWith(5); // freePreviewPages + 1
});

test('부록이 0이면 부록 세그먼트를 그리지 않는다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps()} />);
  expect(container.querySelector('[data-testid="appendix-segment"]')).toBeNull();
});

test('음성 대조 — 부록이 5면 부록 세그먼트를 그린다', () => {
  const { container } = render(
    <ReadingPositionBar {...baseProps({ appendixCount: 5 })} />,
  );
  expect(container.querySelector('[data-testid="appendix-segment"]')).not.toBeNull();
});

test('키보드 →로 다음 페이지, ←로 이전 페이지', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const slider = container.querySelector('[role="slider"]')!;
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(3);
  fireEvent.keyDown(slider, { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(1);
});

test('표지(0)에서 ←를 눌러도 음수로 안 간다', () => {
  const onJump = vi.fn();
  const { container } = render(
    <ReadingPositionBar {...baseProps({ onJump, currentPage: 0 })} />,
  );
  fireEvent.keyDown(container.querySelector('[role="slider"]')!, { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(0);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `npx vitest run src/components/book/ReadingPositionBar.test.tsx`
Expected: FAIL — `Failed to resolve import "./ReadingPositionBar"`

- [ ] **Step 3: 최소 구현을 쓴다**

`src/components/book/ReadingPositionBar.tsx` 생성:

```tsx
import { useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import {
  appendixStartPercent,
  barPercentToPage,
  lockZoneStartPercent,
  pageToBarPercent,
  resolveJumpTarget,
} from "@/lib/readingPosition";

export interface ReadingPositionBarProps {
  /** 스토리 페이지(표지=0, 본문 1..N). flip 인덱스가 아니다. */
  currentPage: number;
  storyPageCount: number;
  /** Phase 2에서 4가 들어온다. Phase 1은 0. */
  appendixCount?: number;
  freePreviewPages: number;
  hasPaid: boolean;
  onJump: (storyPage: number) => void;
  className?: string;
}

/**
 * 읽는 위치를 보여주고 **탭 한 번으로 그 페이지로 보낸다.**
 *
 * 왜 탭이 1급인가 — 대상이 4~8세다. 드래그는 유아에게 어렵고, 탭은 4세도 한다.
 * (포인터를 누른 즉시 이동하므로 드래그해도 결과는 같다.)
 *
 * ⚠️ 이 바는 삽화 완성 진행바(`PreviewStory` `imageProgress`)와 **다른 물건**이다.
 *    저건 "그림이 몇 장 그려졌나", 이건 "지금 어디를 읽고 있나"다. 합치지 말 것.
 */
export function ReadingPositionBar({
  currentPage,
  storyPageCount,
  appendixCount = 0,
  freePreviewPages,
  hasPaid,
  onJump,
  className,
}: ReadingPositionBarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const lastPage = storyPageCount + appendixCount;

  const jumpFromClientX = useCallback(
    (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const percent = ((clientX - rect.left) / rect.width) * 100;
      const requested = barPercentToPage(percent, storyPageCount, appendixCount);
      onJump(resolveJumpTarget(requested, freePreviewPages, hasPaid));
    },
    [storyPageCount, appendixCount, freePreviewPages, hasPaid, onJump],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = currentPage + (e.key === "ArrowRight" ? 1 : -1);
      const clamped = Math.min(lastPage, Math.max(0, next));
      onJump(resolveJumpTarget(clamped, freePreviewPages, hasPaid));
    },
    [currentPage, lastPage, freePreviewPages, hasPaid, onJump],
  );

  const handlePct = pageToBarPercent(currentPage, storyPageCount, appendixCount);
  const lockPct = lockZoneStartPercent(freePreviewPages, storyPageCount, appendixCount, hasPaid);
  const appendixPct = appendixStartPercent(storyPageCount, appendixCount);

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="읽는 위치"
      aria-valuemin={0}
      aria-valuemax={lastPage}
      aria-valuenow={currentPage}
      aria-valuetext={currentPage === 0 ? "표지" : `${currentPage}쪽`}
      onKeyDown={handleKeyDown}
      onPointerDown={(e) => jumpFromClientX(e.clientX)}
      // 트랙은 12px이지만 히트 영역은 py-4로 44px를 만든다(DESIGN.md 터치 타깃 ≥44px).
      className={cn(
        "relative w-full cursor-pointer select-none py-4 outline-none",
        "focus-visible:ring-2 focus-visible:ring-primary/40 rounded-full",
        className,
      )}
    >
      <div
        ref={trackRef}
        data-testid="reading-bar-track"
        className="relative h-3 w-full rounded-full bg-primary/10 shadow-[inset_0_1px_2px_hsl(var(--primary)/.08)]"
      >
        <div className="absolute inset-0 overflow-hidden rounded-full">
          {/* 읽은 만큼 채워지는 구간 */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-primary to-peach transition-[width] duration-300 ease-out"
            style={{ width: `${handlePct}%` }}
          />
          {/* 부록 구간 — 본문과 간극을 두고 떨어져 붙는다 */}
          {appendixPct !== null && (
            <div
              data-testid="appendix-segment"
              aria-hidden
              className="absolute inset-y-0 right-0 rounded-full bg-sky/45"
              style={{ left: `${appendixPct}%` }}
            />
          )}
          {/* 미결제 잠금 구간 */}
          {lockPct !== null && (
            <div
              aria-hidden
              className="absolute inset-y-0 right-0 rounded-r-full border-l border-dashed border-primary/25 bg-lilac/15"
              style={{ left: `${lockPct}%` }}
            />
          )}
        </div>
        {/* 현재 위치 핸들 */}
        <span
          aria-hidden
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary bg-card shadow-md transition-[left] duration-300 ease-out"
          style={{ left: `${handlePct}%` }}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `npx vitest run src/components/book/ReadingPositionBar.test.tsx`
Expected: 7 passed

- [ ] **Step 5: 타입 확인**

Run: `npm run typecheck`
Expected: 에러 0

- [ ] **Step 6: 커밋**

```bash
git add src/components/book/ReadingPositionBar.tsx src/components/book/ReadingPositionBar.test.tsx
git commit -m "feat(reading-bar): ReadingPositionBar 컴포넌트

탭 1회 점프(4~8세 대상이라 드래그가 아니라 탭이 1급), 키보드 ←→,
미결제 잠금 구간 표시, 부록 세그먼트(Phase 2용 appendixCount prop).
히트 영역 44px, 색은 토큰만.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: `PreviewStory` 통합

**Files:**
- Modify: `src/pages/PreviewStory.tsx`
  - import 추가 (파일 상단 import 블록)
  - 점프 핸들러 추가 (`goToNext` 정의 **직후**, 현재 `:1354` 부근)
  - 모바일 배치 (현재 `:2823` `<div className="flex items-center gap-2">` **바로 위**)
  - 데스크탑 배치 (현재 `:2892` `<div className="space-y-3">` 안, 삽화 진행바 블록 **다음**)

**Interfaces:**
- Consumes (Task 2): `ReadingPositionBar` + 그 props
- Consumes (기존 코드, 신규 아님): `storyPageToFlipIndex`(`previewFlipIndex.ts`) · `readStoryPage`(`:2300`) · `mobileSpread`(`:1358`) · `hasPaidDigital` · `FREE_PREVIEW_PAGES` · `STORYBOOK_PAGE_COUNT`
- Produces: 없음 (최종 통합 태스크)

> ⚠️ **행 번호는 구현 시점에 밀려 있을 수 있다.** 위 숫자는 계획 작성 시점(커밋 `d13a1b90`) 기준이다. 각 지점은 **행 번호가 아니라 아래 앵커 문자열로 찾는다.**

- [ ] **Step 1: import를 추가한다**

`src/pages/PreviewStory.tsx`에서 앵커 `import { FREE_PREVIEW_PAGES, PREVIEW_EAGER_PAGES, STORYBOOK_PAGE_COUNT, ENABLE_PHYSICAL_GOODS }` 를 찾고, 그 아래 import 블록에 추가:

```tsx
import { ReadingPositionBar } from "@/components/book/ReadingPositionBar";
```

`storyPageToFlipIndex`는 이미 import돼 있다(`:2845`에서 쓰인다) — **중복 추가하지 말 것.** 없으면 `previewFlipIndex`에서 함께 가져온다.

- [ ] **Step 2: 점프 핸들러를 추가한다**

앵커 — `goToNext` 정의의 닫는 줄 `}, []);` 바로 다음(그 위에 `setCurrentPage((p) => p + 1);` 주석 블록이 있다). 거기에 삽입:

```tsx
  /**
   * 읽기 위치 바 → 임의 페이지 점프.
   *
   * `setCurrentPage`를 낙관적으로 함께 갱신하는 이유는 `goToNext`(위)와 같다 —
   * flipbook 콜백만 믿으면 currentPage 미러가 어긋나 CTA 게이트 판정이 틀어진다.
   * onFlip이 도착하면 실제값으로 보정된다.
   */
  const handleBarJump = useCallback((storyPage: number) => {
    const pf = flipBookRef.current?.pageFlip();
    if (!pf) return;
    const flipIndex = storyPageToFlipIndex(storyPage, mobileSpread);
    pf.turnToPage(flipIndex);
    setCurrentPage(flipIndex);
  }, [mobileSpread]);
```

⚠️ `mobileSpread`(`const mobileSpread = isMobile;`)는 `goToNext`보다 **아래**에 정의돼 있다. `const` 선언은 호이스팅되지 않으므로 `handleBarJump`는 **`mobileSpread` 정의 아래**에 두어야 한다. `goToNext` 직후가 아니라 **`const mobileSpread = isMobile;` 줄 바로 다음**에 삽입한다.

- [ ] **Step 3: 모바일에 배치한다**

앵커 — 모바일 분기(`{isMobile ? (`) 안의 `<div className="flex items-center gap-2">`. 그 **바로 위**에 삽입:

```tsx
                    <ReadingPositionBar
                      currentPage={readStoryPage}
                      storyPageCount={STORYBOOK_PAGE_COUNT}
                      freePreviewPages={FREE_PREVIEW_PAGES}
                      hasPaid={hasPaidDigital}
                      onJump={handleBarJump}
                      className="-my-2"
                    />
```

`-my-2`는 히트 영역 `py-4`가 모바일 고정 바에서 세로 공간을 과하게 먹는 것을 상쇄한다(시각 높이 ~28px 유지, 히트 영역은 그대로).

- [ ] **Step 4: 데스크탑에 배치한다**

앵커 — 데스크탑 분기의 `{/* 삽화 완성 리본 — storyPages.imageUrl 기준 (읽기 쪽수와 분리) */}` 주석으로 시작하는 `<div className="space-y-3">` 블록. 그 안, 삽화 진행바를 감싼 `<div className="flex items-center gap-3.5">` 가 **닫힌 다음**에 삽입:

```tsx
                  <ReadingPositionBar
                    currentPage={readStoryPage}
                    storyPageCount={STORYBOOK_PAGE_COUNT}
                    freePreviewPages={FREE_PREVIEW_PAGES}
                    hasPaid={hasPaidDigital}
                    onJump={handleBarJump}
                  />
```

⚠️ **삽화 진행바를 지우거나 고치지 않는다.** 둘은 다른 정보다(스펙 §2 F8) — 삽화 진행바는 "그림이 몇 장 그려졌나", 읽기 위치 바는 "어디를 읽나".

- [ ] **Step 5: 기계 검증**

Run: `npm run verify`
Expected: `npm test` 전부 통과 · typecheck 에러 0 · docs-lint OK

- [ ] **Step 6: 수동 검증 (사람이 그대로 따라할 수 있는 절차)**

```bash
npm run dev
```

| # | 절차 | 기대 |
|---|---|---|
| M1 | 완성된 책(결제 상태)을 연다. **데스크탑 폭**에서 삽화 진행바 **아래**에 새 바가 보인다 | 바 2개가 각각 보이고 겹치지 않는다 |
| M2 | 2쪽을 보는 상태에서 바의 오른쪽 1/3 지점을 **한 번 탭** | 그 근처 페이지로 즉시 이동. ▶ 연타 불필요 (S8) |
| M3 | 브라우저 폭을 모바일로 줄인다 | 하단 컨트롤 클러스터 **맨 윗줄**에 바가 보이고, `[◀][목소리][읽어줄게][▶][⛶]` 한 줄이 그대로 유지된다 |
| M4 | 모바일에서 바를 탭 | 이동한다. 책 높이가 눈에 띄게 줄지 않는다 |
| M5 | **미결제 미리보기**로 연다 | 바의 무료 4장 이후 구간이 자물쇠 톤(점선 경계 + 연보라)으로 구분된다 |
| M6 | 미결제 상태로 잠금 구간을 탭 | 본문 깊숙이 가지 않고 **CTA 게이트 페이지(5쪽)**로 간다 |
| M7 | 바에 포커스를 주고(Tab) ← → 를 누른다 | 한 페이지씩 이동한다 |
| M8 | 삽화 생성 중인 책을 연다 | 삽화 진행바 숫자가 **여전히 /20**이다 (S7 — 오염 없음) |

- [ ] **Step 7: `frontend` 스킬로 UI 검수**

이 태스크는 **프론트엔드 UI 변경**이고, 레포 전용 `frontend` 스킬이 *"UI 변경을 완료로 보고하기 직전, 커밋/PR 직전에 사용"*을 명시한다. 커밋 전에 그 스킬을 열고 지시를 따른다.

Run: `Skill(frontend)` — 그 스킬의 체크리스트를 통과한 뒤에만 Step 8로 간다.

- [ ] **Step 8: 커밋 + PR**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat(reading-bar): PreviewStory에 읽기 위치 바 배치

모바일 = 컨트롤 클러스터 맨 윗줄 / 데스크탑 = 삽화 진행바 아래.
점프는 기존 flipbook에 위임하고 currentPage는 goToNext와 같은
낙관적 갱신 + onFlip 보정 패턴을 따른다.
삽화 진행바(분모 20)는 건드리지 않는다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
git push -u origin feat/reading-position-bar
gh pr create --base main --title "feat: 읽기 위치 바 (부록 Phase 1)" --body "$(cat <<'EOF'
## 무엇

완성 동화책 뷰어에 **읽기 위치 바**를 추가한다. 탭 한 번으로 임의 페이지로 간다.

지금은 2쪽 → 6쪽에 ▶를 네 번 눌러야 하고, **모바일엔 페이지 점프 UI가 아예 없다**(`turnToPage`는 낭독 추종에만 쓰인다).

## 설계 근거

`docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` §8.4 (Phase 1).

부록 5장(Phase 2)이 이 바에 얹힐 예정이라 `appendixCount` prop을 미리 받되 **지금은 0**이다.

## 하지 않은 것

- **삽화 진행바를 건드리지 않았다.** 그건 "그림이 몇 장 그려졌나"고 이건 "어디를 읽나"다 — 분모 = 본문 페이지 수 유지(스펙 §2 F8).
- **`STORYBOOK_PAGE_COUNT`를 쪼개지 않았다.** Phase 1엔 소비자가 없어 orphan이 된다.

## 검증

- `npm run verify` 통과
- 수동 시나리오 M1~M8 = 계획 문서 Task 3 Step 6

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Self-Review 결과

**1. 스펙 커버리지 (Phase 1 범위 = §8.4 + §9 Phase 1 행)**

| 스펙 요구 | 태스크 |
|---|---|
| 탭한 지점으로 즉시 점프 | T1 `barPercentToPage` · T2 `jumpFromClientX` · M2 |
| 드래그도 되지만 탭이 1급 | T2 — `onPointerDown`에서 즉시 이동하므로 드래그 결과가 같다 |
| 부록은 gap 뒤 별도 세그먼트 | T1 `APPENDIX_GAP_RATIO`·`appendixStartPercent` · T2 `appendix-segment` |
| 미결제 = 무료 4장 이후 자물쇠 톤 | T1 `lockZoneStartPercent` · T2 잠금 오버레이 · M5 |
| 모바일 = 컨트롤 맨 윗줄 / 데스크탑 = 삽화 진행바 아래 | T3 Step 3·4 · M1·M3 |
| 높이 ~12px | T2 `h-3` |
| 삽화 진행바 분모 20 유지 (S7) | T3 Step 4 경고 + M8 |
| 1탭 이동 (S8) | M2 |

**갭 없음.** S1~S6·S9는 Phase 2 범위(단어 선택기)라 이 계획 대상이 아니다.

**2. 플레이스홀더**: 없음. 모든 코드 스텝이 실제 코드를 담고 있고, "적절히 처리" 류 표현 0.

**3. 타입 일관성**: T1이 내보낸 7개 심볼 이름·시그니처를 T2가 그대로 쓰고, T2의 `ReadingPositionBarProps`를 T3이 그대로 넘긴다. `currentPage`는 세 태스크 전부 **스토리 페이지**이며 T3에서 `readStoryPage`(= `flipIndexToStoryPage(...)`)를 넘겨 규약을 지킨다.

---

## 구현자에게: 고치고 싶어질 것 (고치지 말 것)

`PreviewStory.tsx`의 낭독 페이지 추종은 `spreadMode`를 **하드코딩**한다 — `:2845`는 `true`, `:2973`은 `false`. 버그처럼 보이지만 **아니다**: `:2845`는 모바일 분기(`isMobile ?`) 안이고 `:2973`은 데스크탑 분기 안이라, 각자 자기 분기에서 맞는 값이다(`mobileSpread === isMobile`, `:1358`).

**손대지 말 것.** 이 계획의 `handleBarJump`는 모바일·데스크탑 **양쪽에서 공유**되므로 하드코딩이 불가능하고, 그래서 `mobileSpread`를 받는다 — 다른 방식이지 고친 게 아니다.

같은 패턴의 선례: `:2313` `storyPageToFlipIndex(lastStoryPageRef.current, mobileSpread)`.
