| Q7 | 테마 배경 6종이 `public/assets/scenes/{theme}.webp`에 배포돼 있고, **`sceneBgSrc(theme)` 헬퍼가 이미 있다**(테마 누락 시 adventure 폴백) | `sceneProgress.test.ts:46-48` · 스펙 F17 |# 부록 Phase 2b — 부록 5장을 책에 끼우고 무대를 세운다

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 완성 동화책의 본문 뒤에 **부록 5장이 실제로 끼워지고**, 그 아이 책에서 뽑힌 낱말 5개가 놓인 **무대**가 뜬다. 읽기 위치 바에도 부록 구간이 보인다.

**Architecture:** 데스크탑은 본문 1페이지 = 2리프이므로 부록도 그대로 따른다 — **왼쪽 리프 = 무대(낱말 5개), 오른쪽 리프 = 그 슬롯**. 그래서 무대가 슬롯을 넘겨도 계속 곁에 있다(스펙 §4.3). 모바일은 한 리프에 둘을 세로로 담는다. 낱말은 Phase 2a의 `selectAppendixWords`가 준다.

**Tech Stack:** React 18 + TS · `react-pageflip` · Tailwind(토큰만) · `node --test`(순수) + vitest/jsdom(컴포넌트)

## Global Constraints

- **스펙 원본**: `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` — 이 계획은 **Phase 2 중 화면 골격(2b)**이다.
- **범위 밖 (다음 계획서로)**: 슬롯 1 활동·문항·단어 오디오(**2c** — 클립이 아직 0개라 지금 못 만든다) · 지도·CTA 연출(**2d**) · 적응형 지원강도.
- **색·라운딩·그림자는 토큰만.** 하드코딩 hex 금지, 새 hex 발명 금지 (`docs/DESIGN.md` §0-1).
- **UI에 렌더되는 이모지 금지** (`docs/DESIGN.md` §7.11). 그림 요소는 `GameGlyph` SVG만.
- **터치 타깃 ≥ 44px.**
- **애니메이션은 한 화면에 최대 2개**(스펙 §6.2). `prefers-reduced-motion`에서는 성장 연출을 생략하고 **최종 상태로 즉시 전이**(상태 손실 0).
- **S7**: 삽화 진행바 분모는 `STORYBOOK_PAGE_COUNT`로 유지된다 — 부록 때문에 바뀌지 않는다.
- **S9**: 부록 경로에 이미지 생성 호출 0건.
- **F6 답습 금지**: `LetterPage`는 `mobileSpread`에서 빠지지만 **부록은 모바일에 반드시 렌더된다.**
- **react-pageflip 계약 2개**: 페이지 컴포넌트는 **`forwardRef` 필수**(`BookPages.tsx:11`). 자식 배열에 **falsy 금지** — 조건부는 반드시 `...[]` 스프레드(`PreviewStory.tsx:2677` 주석).
- **브랜치**: `feat/appendix-stage` (main에서 분기). main 직접 커밋·본인 머지 금지(절대룰 #9).
- **검증**: `npm run verify` + **브라우저 실측**(`frontend` 스킬 — UI 변경이므로 커밋 전 필수).

## 확정된 사실 (실측 — 이 계획의 전제)

| # | 사실 | 근거 |
|---|---|---|
| Q1 | 플립북 자식 = `[앞엔드페이퍼?] · 표지 · 본문 · 뒤표지 · [뒤블랭크?]` | `PreviewStory.tsx:2679-2737` |
| Q2 | 데스크탑 본문 1페이지 = `ImagePage` + `TextPage` **2리프** / 모바일 = `SpreadPage` **1리프** | 같은 곳 |
| Q3 | `flipIndexToStoryPage`의 `STORYBOOK_PAGE_COUNT` 하드코딩은 **`totalFlipPages`에서 역산 가능** — 모바일 `n = total-2`, 데스크탑 `n = (total-4)/2` | `previewFlipIndex.ts` `computeTotalFlipPages` |
| Q4 | 그래서 **함수 시그니처를 바꿀 필요가 없다** | Q3 |
| Q5 | `selectAppendixWords({theme, background, branch})`가 낱말 5개를 준다. 미저작이면 `null` | Phase 2a (main) |
| Q6 | `backgroundFromFactPack(factPack)`이 배경을 준다 | 같음 |
| Q7 | 테마 배경 6종 `{theme}.webp`가 이미 배포돼 있다 | 스타일 마스터(PR#149) · 스펙 F17 |

⚠️ **Q5의 귀결**: nature 외 테마는 지금 `null`이다. **그 경우 부록을 아예 안 끼운다** — 빈 부록을 그리면 무엇이 잘못됐는지 안 보인다.

## File Structure

| 파일 | 책임 |
|---|---|
| `src/lib/storyConstants.ts` (수정) | `APPENDIX_PAGE_COUNT` · `TOTAL_BOOK_PAGES` 추가. **`STORYBOOK_PAGE_COUNT`는 안 건드린다** |
| `src/lib/previewFlipIndex.ts` (수정) | 하드코딩 → `totalFlipPages` 역산 (시그니처 불변) |
| `src/lib/appendix/appendixJourney.ts` (신규) | 여정 서사 5줄 + 슬롯 메타(이름·층). 저작물, 순수 |
| `src/components/appendix/AppendixStage.tsx` (신규) | 무대 — 테마 배경 + 낱말 5개. `forwardRef` |
| `src/components/appendix/AppendixSlotPage.tsx` (신규) | 슬롯 1장 셸(서사 한 줄 + 활동 자리). `forwardRef` |
| `src/components/appendix/appendixPages.tsx` (신규) | 플립북에 넣을 리프 배열을 만드는 함수 하나 |

---

### Task 1: 상수 분리 + flip 인덱스 역산

**Files:**
- Modify: `src/lib/storyConstants.ts`
- Modify: `src/lib/previewFlipIndex.ts`
- Test: `src/lib/previewFlipIndex.test.ts` (기존 파일에 추가)

**Interfaces:**
- Produces — Task 2·3이 쓴다: `APPENDIX_PAGE_COUNT: 5` · `TOTAL_BOOK_PAGES: number`
- 시그니처 변경 **없음** — `flipIndexToStoryPage`·`computeTotalFlipPages`·`storyPageToFlipIndex`는 그대로

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/previewFlipIndex.test.ts` 맨 아래에 추가:

```ts
import { APPENDIX_PAGE_COUNT, STORYBOOK_PAGE_COUNT, TOTAL_BOOK_PAGES } from "./storyConstants.ts";

test("상수 분리: 총 페이지 = 본문 + 부록. 본문 수는 부록 때문에 바뀌지 않는다(S7)", () => {
  assert.equal(APPENDIX_PAGE_COUNT, 5);
  assert.equal(TOTAL_BOOK_PAGES, STORYBOOK_PAGE_COUNT + APPENDIX_PAGE_COUNT);
});

test("mobile: 부록을 포함한 총 페이지에서도 마지막 리프가 마지막 페이지로 매핑된다", () => {
  const total = computeTotalFlipPages(TOTAL_BOOK_PAGES, true);
  assert.equal(total, TOTAL_BOOK_PAGES + 2);
  assert.equal(flipIndexToStoryPage(total - 1, total, true), TOTAL_BOOK_PAGES);
  assert.equal(flipIndexToStoryPage(TOTAL_BOOK_PAGES, total, true), TOTAL_BOOK_PAGES);
  assert.equal(flipIndexToStoryPage(21, total, true), 21); // 부록 1장
});

test("desktop: 부록을 포함해도 리프 짝 매핑이 유지된다", () => {
  const total = computeTotalFlipPages(TOTAL_BOOK_PAGES, false);
  assert.equal(total, TOTAL_BOOK_PAGES * 2 + 4);
  assert.equal(flipIndexToStoryPage(42, total, false), 21); // 부록 1장 왼쪽 리프
  assert.equal(flipIndexToStoryPage(43, total, false), 21); // 오른쪽 리프
  assert.equal(flipIndexToStoryPage(total - 2, total, false), TOTAL_BOOK_PAGES); // 뒤표지
  assert.equal(storyPageToFlipIndex(21, false), 42);
});

test("음성 대조: 본문만(부록 0)일 때 기존 동작이 그대로다 — 회귀 0", () => {
  const total = computeTotalFlipPages(STORYBOOK_PAGE_COUNT, false);
  assert.equal(flipIndexToStoryPage(total - 2, total, false), STORYBOOK_PAGE_COUNT);
  const totalM = computeTotalFlipPages(STORYBOOK_PAGE_COUNT, true);
  assert.equal(flipIndexToStoryPage(totalM - 1, totalM, true), STORYBOOK_PAGE_COUNT);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test src/lib/previewFlipIndex.test.ts`
Expected: FAIL — `APPENDIX_PAGE_COUNT` export 없음

- [ ] **Step 3: 상수를 추가한다**

`src/lib/storyConstants.ts`에서 `STORYBOOK_PAGE_COUNT` 선언 **바로 아래**에 추가:

```ts
/**
 * 본문 뒤에 붙는 부록 장수(스펙 D-부록). 슬롯 = 만나기·의미·게임·인출·부모와.
 * ⚠️ 이 값을 STORYBOOK_PAGE_COUNT에 더하지 말 것 — 저건 **본문·삽화·결제 카피**의 수다.
 *    삽화 진행바 분모가 여기 오염되면 진행률이 영영 안 찬다(스펙 S7 · F8).
 */
export const APPENDIX_PAGE_COUNT = 5;

/** 플립북 리프 계산 전용 총 페이지 수. 읽기 위치·페이지 매핑만 이걸 쓴다. */
export const TOTAL_BOOK_PAGES = STORYBOOK_PAGE_COUNT + APPENDIX_PAGE_COUNT;
```

- [ ] **Step 4: 하드코딩을 역산으로 바꾼다**

`src/lib/previewFlipIndex.ts` — `STORYBOOK_PAGE_COUNT` import를 **지우고** 함수 본문을 이렇게 바꾼다:

```ts
// (import { STORYBOOK_PAGE_COUNT } from "./storyConstants.ts"; ← 삭제)

/**
 * 총 리프 수에서 페이지 수를 역산한다.
 * `computeTotalFlipPages`의 역함수 — 모바일 `n+2`, 데스크탑 `n*2+4`.
 *
 * 왜 인자를 새로 받지 않는가: 이미 `totalFlipPages`를 받고 있고 거기에 답이 들어 있다.
 * 상수를 직접 읽으면 **부록이 붙은 책에서 마지막 페이지가 본문 끝으로 잘린다.**
 */
function pageCountFromFlipTotal(totalFlipPages: number, spreadMode: boolean): number {
  return spreadMode ? totalFlipPages - 2 : (totalFlipPages - 4) / 2;
}

/** flip 인덱스 → 스토리 페이지 번호 (표지=0, 본문 1..N, 부록 N+1..) */
export function flipIndexToStoryPage(
  flipIndex: number,
  totalFlipPages: number,
  spreadMode: boolean,
): number {
  const lastPage = pageCountFromFlipTotal(totalFlipPages, spreadMode);
  if (spreadMode) {
    if (flipIndex <= 0) return 0;
    if (flipIndex >= totalFlipPages - 1) return lastPage;
    return flipIndex;
  }
  if (flipIndex <= 1) return 0;
  if (flipIndex >= totalFlipPages - 2) return lastPage;
  return Math.floor(flipIndex / 2);
}
```

⚠️ `storyPageToFlipIndex`·`computeTotalFlipPages`·`computeLastFreeFlipIndex`·`shouldOpenPaywallOnNext`는 **손대지 않는다** — 상수를 안 읽는다.

- [ ] **Step 5: 통과 + 회귀 확인**

Run: `node --test src/lib/previewFlipIndex.test.ts`
Expected: 기존 테스트 전부 + 신규 4건 통과, 실패 0

Run: `grep -rn "STORYBOOK_PAGE_COUNT" src/lib/previewFlipIndex.ts`
Expected: **출력 0줄** (역산으로 대체됐다)

- [ ] **Step 6: 커밋**

```bash
npm run typecheck
git checkout -b feat/appendix-stage
git add src/lib/storyConstants.ts src/lib/previewFlipIndex.ts src/lib/previewFlipIndex.test.ts
git commit -F - <<'MSG'
feat(appendix): 페이지 상수 분리 + flip 인덱스 역산

APPENDIX_PAGE_COUNT(5)·TOTAL_BOOK_PAGES 추가. STORYBOOK_PAGE_COUNT는
건드리지 않는다 — 삽화 진행바 분모가 오염되면 진행률이 영영 안 찬다(S7).

flipIndexToStoryPage가 상수를 직접 읽던 것을 totalFlipPages 역산으로
바꿨다. 새 인자가 필요 없다 — 이미 받고 있는 값에 답이 들어 있다.
시그니처 변경 0.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
MSG
```

---

### Task 2: 여정 서사 + 무대 + 슬롯 셸

**Files:**
- Create: `src/lib/appendix/appendixJourney.ts`
- Create: `src/lib/appendix/appendixJourney.test.ts`
- Create: `src/components/appendix/AppendixStage.tsx`
- Create: `src/components/appendix/AppendixSlotPage.tsx`
- Test: `src/components/appendix/AppendixStage.test.tsx`

**Interfaces:**
- Consumes (Phase 2a, main): `WordEntry` from `@/lib/appendix/appendixTypes` · `AppendixWordSet`
- Produces — Task 3이 쓴다:
  - `APPENDIX_SLOTS: readonly AppendixSlot[]` (길이 5)
  - `interface AppendixSlot { index: number; title: string; layer: string; narration: string }`
  - `AppendixStage` — props `{ words: WordEntry[]; theme: string; grownUpTo: number }`
  - `AppendixSlotPage` — props `{ slot: AppendixSlot; authorName: string; children?: ReactNode }`

- [ ] **Step 1: 서사 테스트를 쓴다**

`src/lib/appendix/appendixJourney.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { APPENDIX_SLOTS, narrationFor } from "./appendixJourney.ts";

test("슬롯이 정확히 5개이고 index가 1..5로 이어진다", () => {
  assert.equal(APPENDIX_SLOTS.length, 5);
  assert.deepEqual(APPENDIX_SLOTS.map((s) => s.index), [1, 2, 3, 4, 5]);
});

test("슬롯 3은 게임(위기), 슬롯 5는 부모와 — 스펙이 고정한 두 자리", () => {
  assert.equal(APPENDIX_SLOTS[2].layer, "위기·전환");
  assert.equal(APPENDIX_SLOTS[4].layer, "귀속");
});

test("서사 5줄이 전부 있고 아이 이름 자리를 갖는다", () => {
  for (const s of APPENDIX_SLOTS) {
    assert.ok(s.narration.length >= 8, `슬롯 ${s.index} 서사 없음`);
  }
  // 발단·결말은 아이를 부른다
  assert.ok(APPENDIX_SLOTS[0].narration.includes("{이름}"));
  assert.ok(APPENDIX_SLOTS[4].narration.includes("{이름}"));
});

test("voice-bible: 서사에 대시(—)가 없고 전부 존댓말로 끝난다", () => {
  for (const s of APPENDIX_SLOTS) {
    assert.ok(!s.narration.includes("—"), `슬롯 ${s.index} 대시`);
    assert.match(s.narration, /(요|죠|다)[.!?]$/, `슬롯 ${s.index} 종결`);
  }
});

test("narrationFor: 이름 토큰이 치환된다", () => {
  assert.ok(narrationFor(APPENDIX_SLOTS[0], "지우").includes("지우"));
  assert.ok(!narrationFor(APPENDIX_SLOTS[0], "지우").includes("{이름}"));
});

test("이름이 비면 토큰만 지우고 문장이 깨지지 않는다", () => {
  const s = narrationFor(APPENDIX_SLOTS[0], "");
  assert.ok(!s.includes("{이름}"));
  assert.ok(s.trim().length > 0);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/appendix/appendixJourney.test.ts`
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 서사를 쓴다**

`src/lib/appendix/appendixJourney.ts`:

```ts
/**
 * 부록의 여정 — 다섯 장이 문제집이 아니라 **한 이야기**가 되게 하는 층(스펙 §4.2).
 *
 * 5막이다: 발단 → 전개 → **위기(게임)** → 절정 → 결말.
 * 슬롯 3의 "흩어졌어요"가 게임이 왜 3번인지를 아이 언어의 **사건**으로 설명한다.
 *
 * 어투는 `docs/content/voice-bible.md` — 존댓말 · 대시 금지 · 문어체 금지.
 * 테마 무관 5줄로 시작한다(스펙 §4.2 "테마별 변주는 저작 여력이 생기면").
 */
export interface AppendixSlot {
  index: number;
  title: string;
  layer: string;
  narration: string;
}

export const APPENDIX_SLOTS: readonly AppendixSlot[] = [
  { index: 1, title: "듣고 찾기", layer: "만나기",
    narration: "{이름}의 책에서 다섯 낱말이 걸어 나왔어요." },
  { index: 2, title: "뜻 알기", layer: "의미",
    narration: "낱말들이 자기가 무슨 뜻인지 알려주고 싶대요." },
  { index: 3, title: "글자 조각 맞추기", layer: "위기·전환",
    narration: "어라, 낱말 하나가 조각조각 흩어졌어요!" },
  { index: 4, title: "다시 꺼내기", layer: "인출",
    narration: "이제 낱말들이 누구를 만났는지 기억하는지 볼까요?" },
  { index: 5, title: "같이 이야기해요", layer: "귀속",
    narration: "다섯 낱말이 {이름}의 것이 되었어요." },
] as const;

/** 서사의 이름 자리를 채운다. 이름이 비면 토큰만 지운다(문장은 그대로 성립). */
export function narrationFor(slot: AppendixSlot, authorName: string): string {
  const name = authorName.trim();
  if (!name) return slot.narration.replace(/\{이름\}의\s*/g, "").replace(/\{이름\}/g, "");
  return slot.narration.replace(/\{이름\}/g, name);
}
```

- [ ] **Step 4: 서사 테스트 통과 확인**

Run: `node --test src/lib/appendix/appendixJourney.test.ts`
Expected: **6 passed / 0 failed**

- [ ] **Step 5: 무대 컴포넌트 테스트를 쓴다**

`src/components/appendix/AppendixStage.test.tsx`:

```tsx
import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { AppendixStage } from './AppendixStage';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '졸졸졸'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

test('낱말 다섯 개가 전부 무대에 놓인다', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} />);
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(5);
});

test('성장 단계가 낱말마다 data 속성으로 드러난다 — 무대가 곧 진행 표시다', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={3} />);
  for (const el of container.querySelectorAll('[data-testid="stage-word"]')) {
    expect(el.getAttribute('data-grown')).toBe('3');
  }
});

test('성장 단계는 1~5로 잘린다 — 범위 밖 값이 와도 깨지지 않는다', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={99} />);
  expect(container.querySelector('[data-testid="stage-word"]')!.getAttribute('data-grown')).toBe('5');
});

test('낱말이 없으면 무대를 그리지 않는다 — 빈 무대는 무엇이 잘못됐는지 안 보여준다', () => {
  const { container } = render(<AppendixStage words={[]} theme="nature" grownUpTo={1} />);
  expect(container.querySelector('[data-testid="appendix-stage"]')).toBeNull();
});

test('테마 배경을 배경 이미지로 쓴다 — 신규 이미지 생성 0(S9)', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} />);
  const stage = container.querySelector<HTMLElement>('[data-testid="appendix-stage"]')!;
  expect(stage.style.backgroundImage).toContain('/assets/scenes/nature.webp');
});
```

- [ ] **Step 6: 실패 확인**

Run: `npx vitest run src/components/appendix/AppendixStage.test.tsx`
Expected: FAIL — 모듈 없음

- [ ] **Step 7: 무대를 구현한다**

✅ 경로·색 두 가지는 **계획 작성 시 실측 확인했다**(추측 아님):
- 테마 배경 = `/assets/scenes/{theme}.webp` (`public/assets/scenes/nature.webp` 실존). 직접 조립하지 말고 **기존 `sceneBgSrc(theme)`**를 쓴다 — 테마 누락 방어가 이미 들어 있다.
- `pieceColor(i)`는 **완성된 색 문자열**을 준다(`hsl(var(--sky))`). 한 번 더 감싸면 깨진다.

`src/components/appendix/AppendixStage.tsx`:

```tsx
import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { pieceColor } from "@/lib/rewardPieces";
import { sceneBgSrc } from "@/lib/sceneProgress";

export interface AppendixStageProps {
  words: WordEntry[];
  theme: string;
  /** 낱말이 자란 단계 1~5(스펙 §4.1). 슬롯을 지날 때마다 오른다. */
  grownUpTo: number;
  className?: string;
}

/**
 * 부록의 무대 — **별도 진행바가 없다. 이 화면이 곧 진행 표시다**(스펙 §4.1).
 *
 * 같은 낱말 다섯 개가 슬롯을 지날 때마다 한 단계씩 자란다:
 * 심긴다 → 색이 든다 → 빛난다 → 움직인다 → 내 것이 된다.
 *
 * 배경은 이미 배포된 테마 배경을 쓴다 — **신규 이미지 0장**(스펙 S9 · F17).
 */
export const AppendixStage = forwardRef<HTMLDivElement, AppendixStageProps>(
  ({ words, theme, grownUpTo, className }, ref) => {
    if (words.length === 0) return null;
    const grown = Math.min(5, Math.max(1, Math.round(grownUpTo)));
    return (
      <div
        ref={ref}
        data-testid="appendix-stage"
        className={cn(
          "relative w-full h-full rounded-2xl overflow-hidden bg-cover bg-center",
          className,
        )}
        // 경로를 직접 조립하지 않는다 — `sceneBgSrc`가 이미 있고 **테마 누락 방어까지** 한다
        //   (`sceneProgress.test.ts:48` — 빈 테마면 adventure로 떨어진다).
        style={{ backgroundImage: `url(${sceneBgSrc(theme)})` }}
      >
        {/* 낱말이 읽히도록 배경을 눌러 둔다 — 무대는 배경이지 주인공이 아니다 */}
        <div className="absolute inset-0 bg-card/55" aria-hidden />
        <ul className="relative flex h-full flex-col justify-center gap-3 px-6 py-8">
          {words.map((w, i) => (
            <li
              key={w.id}
              data-testid="stage-word"
              data-grown={String(grown)}
              className={cn(
                "rounded-2xl border-[3px] px-4 py-2.5 text-center font-bold",
                // 클레이 언어(스펙 §6.1) — 두께 + 이중 그림자 + 소프트 프레스
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                "transition-[opacity,transform] duration-300 ease-out",
                grown >= 2 ? "bg-card" : "bg-card/70",
                grown >= 1 ? "opacity-100" : "opacity-40",
              )}
              style={{
                // pieceColor는 토큰 이름이 아니라 **완성된 색 문자열**(`hsl(var(--sky))`)을 준다.
                // 한 번 더 감싸면 깨진다 — 실측 확인함(`rewardPieces.ts:18-21`).
                borderColor: pieceColor(i),
                // 1단계는 아직 흐린 실루엣, 2단계부터 또렷해진다
                filter: grown >= 2 ? undefined : "saturate(.5)",
              }}
            >
              {w.word}
            </li>
          ))}
        </ul>
      </div>
    );
  },
);
AppendixStage.displayName = "AppendixStage";
```

- [ ] **Step 8: 슬롯 셸을 구현한다**

`src/components/appendix/AppendixSlotPage.tsx`:

```tsx
import { forwardRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { narrationFor, type AppendixSlot } from "@/lib/appendix/appendixJourney";

export interface AppendixSlotPageProps {
  slot: AppendixSlot;
  authorName: string;
  /** 활동은 2c에서 들어온다. 지금은 비어 있다. */
  children?: ReactNode;
  className?: string;
}

/**
 * 부록 한 장의 셸 — 서사 한 줄 + 활동 자리.
 *
 * react-pageflip 계약: 페이지 컴포넌트는 **forwardRef 필수**(`BookPages.tsx:11`).
 */
export const AppendixSlotPage = forwardRef<HTMLDivElement, AppendixSlotPageProps>(
  ({ slot, authorName, children, className }, ref) => (
    <div ref={ref} className={cn("book-page h-full font-sans", className)}>
      <div className="flex h-full flex-col gap-4 px-6 py-8">
        <header className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {slot.index} / 5 · {slot.layer}
          </span>
          <h2 className="text-xl font-bold tracking-tight">{slot.title}</h2>
          <p className="text-sm text-muted-foreground">{narrationFor(slot, authorName)}</p>
        </header>
        <div className="flex-1" data-testid="slot-activity">{children}</div>
      </div>
    </div>
  ),
);
AppendixSlotPage.displayName = "AppendixSlotPage";
```

- [ ] **Step 9: 통과 확인 + 커밋**

Run: `npx vitest run src/components/appendix/AppendixStage.test.tsx`
Expected: **5 passed / 0 failed**

Run: `npm run typecheck`
Expected: 에러 0

```bash
git add src/lib/appendix/appendixJourney.ts src/lib/appendix/appendixJourney.test.ts src/components/appendix/
git commit -F - <<'MSG'
feat(appendix): 여정 서사 5줄 + 무대 + 슬롯 셸

무대는 별도 진행바가 없다 — 낱말 다섯 개가 자라는 그 화면이 곧 진행
표시다(스펙 §4.1). 배경은 이미 배포된 테마 배경이라 신규 이미지 0장.

서사는 5막이다: 발단·전개·위기(게임)·절정·결말. 슬롯 3의
"흩어졌어요"가 게임이 왜 3번인지를 아이 언어의 사건으로 설명한다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
MSG
```

---

### Task 3: 플립북에 끼우고 브라우저로 확인한다

**Files:**
- Create: `src/components/appendix/appendixPages.tsx`
- Create: `src/components/appendix/appendixPages.test.tsx`
- Modify: `src/pages/PreviewStory.tsx`

**Interfaces:**
- Consumes: `APPENDIX_SLOTS`·`AppendixStage`·`AppendixSlotPage`·`TOTAL_BOOK_PAGES`·`selectAppendixWords`·`backgroundFromFactPack`
- Produces: `buildAppendixLeaves(args): ReactElement[]`

- [ ] **Step 1: 리프 조립 테스트를 쓴다**

`src/components/appendix/appendixPages.test.tsx`:

```tsx
import { test, expect } from 'vitest';
import { buildAppendixLeaves } from './appendixPages';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '가'), W('b', '나'), W('c', '다'), W('d', '라'), W('e', '마')];

test('모바일: 슬롯당 리프 1장 → 총 5장', () => {
  expect(buildAppendixLeaves({ words: WORDS, theme: 'nature', authorName: '지우', mobileSpread: true }))
    .toHaveLength(5);
});

test('데스크탑: 슬롯당 리프 2장(무대+슬롯) → 총 10장. 본문 1페이지=2리프 규칙과 같다', () => {
  expect(buildAppendixLeaves({ words: WORDS, theme: 'nature', authorName: '지우', mobileSpread: false }))
    .toHaveLength(10);
});

test('낱말이 없으면 리프 0장 — 부록을 아예 안 끼운다(빈 부록 금지)', () => {
  expect(buildAppendixLeaves({ words: [], theme: 'nature', authorName: '지우', mobileSpread: true }))
    .toHaveLength(0);
});

test('모든 리프에 key가 있다 — react-pageflip이 Children.map으로 복제한다', () => {
  for (const leaf of buildAppendixLeaves({ words: WORDS, theme: 'nature', authorName: '지우', mobileSpread: false })) {
    expect(leaf.key).toBeTruthy();
  }
});

test('falsy 자식이 없다 — react-pageflip은 cloneElement(null)로 크래시한다', () => {
  const leaves = buildAppendixLeaves({ words: WORDS, theme: 'nature', authorName: '지우', mobileSpread: true });
  expect(leaves.every(Boolean)).toBe(true);
});
```

- [ ] **Step 2: 실패 확인**

Run: `npx vitest run src/components/appendix/appendixPages.test.tsx`
Expected: FAIL — 모듈 없음

- [ ] **Step 3: 리프 조립을 구현한다**

`src/components/appendix/appendixPages.tsx`:

```tsx
import type { ReactElement } from "react";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";
import { AppendixStage } from "./AppendixStage";
import { AppendixSlotPage } from "./AppendixSlotPage";

export interface BuildAppendixLeavesArgs {
  words: WordEntry[];
  theme: string;
  authorName: string;
  mobileSpread: boolean;
}

/**
 * 부록 리프 배열.
 *
 * 데스크탑은 본문 1페이지 = 2리프이므로 부록도 그대로 따른다 —
 * **왼쪽 = 무대, 오른쪽 = 그 슬롯**. 그래서 무대가 슬롯을 넘겨도 계속 곁에 있다(스펙 §4.3).
 * 모바일은 한 리프에 무대와 슬롯을 세로로 담는다.
 *
 * ⚠️ 낱말이 없으면 **빈 배열**을 낸다 — 빈 부록을 그리면 무엇이 잘못됐는지 안 보인다.
 * ⚠️ 반환 배열에 falsy가 섞이면 react-pageflip이 `cloneElement(null)`로 크래시한다.
 */
export function buildAppendixLeaves({
  words, theme, authorName, mobileSpread,
}: BuildAppendixLeavesArgs): ReactElement[] {
  if (words.length === 0) return [];
  return APPENDIX_SLOTS.flatMap((slot) => {
    // 낱말은 슬롯을 지날수록 자란다 — 슬롯 번호가 곧 성장 단계다(스펙 §4.1).
    const stage = (
      <AppendixStage key={`apx-stage-${slot.index}`} words={words} theme={theme} grownUpTo={slot.index} />
    );
    const page = (
      <AppendixSlotPage key={`apx-slot-${slot.index}`} slot={slot} authorName={authorName} />
    );
    if (!mobileSpread) return [stage, page];
    return [
      <div key={`apx-m-${slot.index}`} className="book-page h-full font-sans">
        <div className="flex h-full flex-col">
          <div className="h-[46%] p-3">{stage}</div>
          <div className="flex-1 min-h-0">{page}</div>
        </div>
      </div>,
    ];
  });
}
```

⚠️ 모바일 분기에서 `stage`·`page`는 `forwardRef` 컴포넌트지만 **일반 자식으로 들어간다** — 그건 정상이다. react-pageflip이 ref를 다는 것은 **최상위 리프**뿐이고, 그 자리는 바깥 `div`가 맡는다.

- [ ] **Step 4: 통과 확인**

Run: `npx vitest run src/components/appendix/appendixPages.test.tsx`
Expected: **5 passed / 0 failed**

- [ ] **Step 5: `PreviewStory`에 배선한다**

⚠️ 행 번호는 밀릴 수 있다. **앵커 문자열로 찾는다.**

**⒜ import 추가** — 앵커 `import { ReadingPositionBar } from "@/components/book/ReadingPositionBar";` 아래:

```tsx
import { buildAppendixLeaves } from "@/components/appendix/appendixPages";
import { selectAppendixWords, backgroundFromFactPack } from "@/lib/appendix/selectAppendixWords";
import { APPENDIX_PAGE_COUNT, TOTAL_BOOK_PAGES } from "@/lib/storyConstants";
```
(`FREE_PREVIEW_PAGES …` import 줄에 이미 `storyConstants`가 있으면 **그 줄에 합쳐** 중복 import를 만들지 않는다.)

**⒝ 낱말 계산** — 앵커 `const mobileSpread = isMobile;` **바로 아래**:

```tsx
  /**
   * 부록 낱말 — 미저작 테마면 null이고, 그때는 부록을 **아예 안 끼운다**.
   * 빈 부록을 그리면 낱말 0개 화면이 떠서 무엇이 잘못됐는지 안 보인다.
   */
  const appendixWords = useMemo(() => {
    const theme = typeof storyData?.theme === "string" ? storyData.theme : "";
    const background = backgroundFromFactPack(storyData?.factPack);
    if (!theme || !background) return null;
    return selectAppendixWords({ theme, background, branch: 0 });
  }, [storyData?.theme, storyData?.factPack]);

  const hasAppendix = !!appendixWords && hasPaidDigital;
```

⚠️ **`branch: 0` 고정은 이번 범위의 한계다.** 분기 값이 `factPack`에 실려 오는지 아직 확인되지 않았다 — 2c에서 배선한다. 지금은 A 분기 낱말이 나온다.
⚠️ **`hasPaidDigital` 게이트**: 부록은 유료 구간이다. 무료 유저용 티저·CTA는 **2d** 범위이므로 지금은 결제자에게만 보인다.

**⒞ 총 페이지 수 교체** — 앵커 `computeTotalFlipPages(STORYBOOK_PAGE_COUNT, mobileSpread)`:

```tsx
      computeTotalFlipPages(hasAppendix ? TOTAL_BOOK_PAGES : STORYBOOK_PAGE_COUNT, mobileSpread),
```

**⒟ 리프 삽입** — 앵커 `<BackCover key="backcover"` 줄 **바로 위**:

```tsx
                    ...(hasAppendix
                      ? buildAppendixLeaves({
                          words: appendixWords!.all,
                          theme: typeof storyData?.theme === "string" ? storyData.theme : "nature",
                          authorName,
                          mobileSpread,
                        })
                      : []),

```

**⒠ 읽기 위치 바에 부록 구간** — `<ReadingPositionBar` 두 곳(모바일·데스크탑) 각각에 prop 하나씩 추가:

```tsx
                      appendixCount={hasAppendix ? APPENDIX_PAGE_COUNT : 0}
```

- [ ] **Step 6: 기계 검증**

Run: `npm run verify`
Expected: 테스트 전부 통과 · typecheck 0 · docs-lint OK

Run: `grep -rn "generateImage\|callGenerate" src/lib/appendix src/components/appendix`
Expected: **출력 0줄** (S9)

- [ ] **Step 7: `frontend` 스킬로 브라우저 검증**

UI 변경이므로 **커밋 전에** 레포 전용 `frontend` 스킬을 열고 그 절차를 따른다.

검증 시나리오(그 스킬의 스크린샷·상호작용·콘솔 항목을 이걸로 채운다):

| # | 절차 | 기대 |
|---|---|---|
| B1 | `http://localhost:8080/story-studio/preview?_state=paid-complete` (데스크탑 1440×900) | 본문 20쪽 뒤로 넘기면 **부록 5장**이 나온다 |
| B2 | 부록 첫 장 | **왼쪽 = 무대(낱말 5개)**, 오른쪽 = "1 / 5 · 만나기 / 듣고 찾기" + 서사 한 줄 |
| B3 | 부록을 계속 넘긴다 | 슬롯이 1→5로 바뀌고 **무대의 낱말이 또렷해진다**(`data-grown` 증가) |
| B4 | 읽기 위치 바 | 오른쪽 끝에 **부록 구간**(간극 뒤 별도 세그먼트)이 보인다 |
| B5 | 그 부록 구간을 **탭** | 부록으로 바로 간다 |
| B6 | 모바일 390×844 | 부록이 **보인다**(F6 답습 금지). 한 화면에 무대 위 + 슬롯 아래 |
| B7 | 삽화 진행바 | 분모가 **여전히 /20**이다 (S7) |
| B8 | 콘솔 | 이번 변경으로 생긴 에러·경고 **0** |

⚠️ `_state=paid-complete`는 dev 전용이며 **`factPack`이 없을 수 있다.** 그 경우 `appendixWords`가 null이라 부록이 안 나온다 — 그때는 콘솔에서 `sessionStorage.getItem("storyGenRequestBase")`의 `factPack.keyLocations`를 확인하고, 없으면 **테스트용으로 `keyLocations: ["시냇가"]`를 주입해** 검증한다(주입은 검증용이고 커밋하지 않는다).

- [ ] **Step 8: 커밋 + PR**

```bash
git add src/components/appendix/ src/pages/PreviewStory.tsx
git commit -F - <<'MSG'
feat(appendix): 부록 5장을 플립북에 끼우고 무대를 세운다

데스크탑은 본문 1페이지 = 2리프라 부록도 그대로 따른다 — 왼쪽 무대,
오른쪽 슬롯. 그래서 무대가 슬롯을 넘겨도 계속 곁에 있다(스펙 §4.3).
모바일은 한 리프에 세로로 담는다(LetterPage처럼 빼지 않는다 — F6).

낱말이 없으면(미저작 테마) 부록을 아예 안 끼운다. 빈 부록을 그리면
낱말 0개 화면이 떠서 무엇이 잘못됐는지 안 보인다.

읽기 위치 바에 부록 구간을 켰다 — Phase 1이 이미 appendixCount를
prop으로 받고 있어 숫자만 넘기면 됐다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>
MSG
git push -u origin feat/appendix-stage
```

---

## Self-Review 결과

**1. 스펙 커버리지 (2b 범위)**

| 스펙 요구 | 태스크 |
|---|---|
| §8.3 상수 분리 · 삽화 진행바 불변(S7) | T1 + B7 |
| §7 부록도 1장 = 1스프레드(F7) | T3 — 데스크탑 2리프 |
| F6 모바일에 반드시 렌더 | T3 + B6 |
| §4.1 무대가 곧 진행 표시 · 5단계 성장 | T2 `AppendixStage` + T3 `grownUpTo={slot.index}` |
| §4.2 서사 5줄 · 5막 | T2 `APPENDIX_SLOTS` |
| §4.3 슬롯 간 무대 유지 | T3 — 데스크탑 왼쪽 리프 고정 |
| §6.1 클레이 언어 | T2 — 두께 3px + 이중 그림자 + 토큰 색 |
| S9 신규 이미지 0 | T3 Step 6 grep + 테마 배경 재사용 |
| 읽기 위치 바에 부록 | T3 ⒠ + B4·B5 |

**범위 밖(명시)**: 슬롯 1 활동·문항·단어 오디오(2c) · 지도·CTA·무료 티저(2d) · 적응형 지원강도(2c) · S5·S6·S10·S12.

**2. 플레이스홀더**: 없음. 초안에는 두 곳에 "실측하고 맞춰라"는 지시가 있었는데, **계획 작성 중에 내가 직접 실측해 코드에 반영했다** — 둘 다 초안이 틀렸다: 배경 경로는 `/assets/scenes/`였고(그리고 `sceneBgSrc` 헬퍼가 이미 있었다), `pieceColor`는 토큰 이름이 아니라 완성된 색 문자열을 준다. 확인 명령을 구현자에게 넘기는 대신 답을 넣었다.

**3. 타입 일관성**: `AppendixSlot`의 `index/title/layer/narration`이 T2 정의 → T3 소비까지 동일. `AppendixStage`의 `words/theme/grownUpTo`, `AppendixSlotPage`의 `slot/authorName`이 T2 정의와 T3 호출에서 일치. `buildAppendixLeaves`의 인자 4개도 테스트·구현·호출부가 같다.

## 구현자에게: 알려진 함정

- **react-pageflip 자식에 falsy를 넣으면 크래시한다**(`cloneElement(null)`). 조건부는 반드시 `...[]` 스프레드 — `{cond && <X/>}` 금지. `PreviewStory.tsx:2677`에 그 주석이 이미 있다.
- **페이지 컴포넌트는 `forwardRef`가 필수**다. 빼면 조용히 안 넘어간다.
- **`STORYBOOK_PAGE_COUNT`를 `TOTAL_BOOK_PAGES`로 일괄 치환하지 말 것.** 결제 카피·삽화 진행바·완성 판정은 **본문 수**를 뜻한다. 바꿀 곳은 `computeTotalFlipPages` 호출 **한 군데**뿐이다.
- **`branch: 0` 고정**은 이번 범위의 알려진 한계다. 2c에서 실제 분기를 배선한다.
