# 모바일 동화책 읽기 UI 개편 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 모바일 동화책 읽기 화면을 세로 스크롤 0의 한 화면으로 만들고, 크게 보기에서도 넘김·복귀 버튼을 유지하며, 본문 폰트를 1.2배 키운다.

**Architecture:** `PreviewStory.tsx`의 모바일 렌더만 손댄다 — ①본문 폰트 상수 ②크게 모드 구석 알약을 플로팅 미니 컨트롤로 교체 ③`flipbookDims.computeMobileSpreadDims`가 책 높이를 가용 높이 안으로 보장(스크롤/클립 방지, TDD) ④읽기 화면 루트를 뷰포트에 고정(`h-[100dvh] overflow-hidden`, 모바일 한정). 새 컴포넌트·라이브러리 없음.

**Tech Stack:** Vite + React 18 + TypeScript, Tailwind, react-pageflip(`size="fixed"` — px 치수 계산 필요), lucide-react 아이콘.

## Global Constraints

- 모바일 본문 폰트: `text-[22px]` → `text-[26px]`. 데스크탑 `sm:text-[25px]`는 **불변**.
- 스크롤 0은 **작게·크게 둘 다** 성립해야 한다(성공기준).
- 크게 보기에 남기는 컨트롤: **이전 · 다음 · 작게보기(복귀)** 만, 작은 크기. 읽어줄게·목소리선택은 크게 모드에서 숨김.
- **안 건드림**: 데스크탑 읽기 레이아웃, 결제 게이트 페이지 구조(`ImagePage`/`TextPage` 잠금·티저), `HTMLFlipBook` 넘김 로직(스와이프·`turnToPage`), 가로(`short`) 책 **사이징**.
- 검증: `npm run typecheck`(=`tsc -p tsconfig.app.json`) + `npm test`(=`node --test`). 시각(폰트·레이아웃·스크롤)은 **브라우저 기기 에뮬 수동**이 게이트 — 컴포넌트 렌더는 이 레포에서 유닛 대상 아님(vitest hang).
- 브랜치: `feat/mobile-storybook-reading-ui`(이미 생성됨, base=main). main 직접 커밋·본인 머지·본인 배포 금지.
- 관련 참조: 설계 `docs/superpowers/specs/2026-07-22-mobile-storybook-reading-ui-design.md`.

---

### Task 1: 모바일 본문 폰트 1.2배

**Files:**
- Modify: `src/pages/PreviewStory.tsx:198` (TextPage 본문 `<p>` className)

**Interfaces:**
- Consumes: 없음
- Produces: 없음 (시각 변경만)

- [ ] **Step 1: 폰트 크기 상수 교체**

`src/pages/PreviewStory.tsx` 198행의 본문 문단 className에서 모바일 크기만 바꾼다(데스크탑 `sm:` 유지):

```tsx
// 변경 전
"text-[22px] sm:text-[25px] leading-[1.85] text-foreground/90 text-center break-keep transition-colors duration-300",
// 변경 후
"text-[26px] sm:text-[25px] leading-[1.85] text-foreground/90 text-center break-keep transition-colors duration-300",
```

- [ ] **Step 2: typecheck**

Run: `npm run typecheck`
Expected: 클린(에러 없음).

- [ ] **Step 3: 시각 확인 (수동)**

Run: `npm run dev` → 브라우저에서 개발자도구 기기 모드(예: iPhone 12, 390×844)로 `/story-studio/new`를 거쳐 미리보기 진입 → 동화책 본문 글자가 이전보다 뚜렷이 큼(≈26px). 데스크탑 뷰(기기 모드 끄기)에서는 글자 크기 변화 없음(25px 유지).
Expected: 모바일 본문만 커지고 데스크탑 불변.

- [ ] **Step 4: Commit**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat(preview): 모바일 동화책 본문 폰트 1.2배 (22px→26px, 데스크탑 유지)"
```

---

### Task 2: 크게 보기 — 플로팅 미니 컨트롤(이전·다음·작게보기)

**Files:**
- Modify: `src/pages/PreviewStory.tsx:1809-1818` (현 구석 "도구 보기" 알약을 미니 컨트롤 뭉치로 교체)

**Interfaces:**
- Consumes (모두 같은 컴포넌트 스코프에 이미 존재):
  - `goToPrev: () => void`
  - `handleGoToNext: () => void`
  - `setControlsHidden: (v: boolean) => void`
  - `currentPage: number`, `totalBookPages: number`, `showLockOnNext: boolean`, `storyPages: unknown[]`, `controlsHidden: boolean`
  - 아이콘 `ChevronLeft`, `ChevronRight`, `Minimize2` (5행에서 이미 import됨)
- Produces: 없음

- [ ] **Step 1: 구석 알약 블록을 미니 컨트롤 뭉치로 교체**

`src/pages/PreviewStory.tsx` 1809~1818행의 블록 전체를 아래로 교체한다. (기존 주석 1807-1808은 유지하되 내용 갱신)

```tsx
{/* 읽기 몰입(크게 보기) — 하단 바를 숨기는 대신, 책 위에 떠 있는 반투명 미니 컨트롤을 남긴다.
    이전/다음(넘김) + 작게보기(복귀). 작은 크기라 책을 거의 안 가린다. 모바일·가로(short) 공통. */}
{storyPages.length > 0 && controlsHidden && (
  <div className="hidden max-md:flex short:flex fixed bottom-3 left-1/2 -translate-x-1/2 z-30 items-center gap-1.5 rounded-full bg-card/80 backdrop-blur-md border border-border/50 shadow-lg px-2 py-1.5">
    <button
      type="button"
      onClick={goToPrev}
      disabled={currentPage === 0}
      aria-label="이전 페이지"
      className="grid place-items-center h-9 w-9 rounded-full text-foreground disabled:opacity-30 active:scale-95 transition touch-target"
    >
      <ChevronLeft className="w-4 h-4" aria-hidden />
    </button>
    <button
      type="button"
      onClick={() => setControlsHidden(false)}
      aria-label="읽기 도구 보기 (작게 보기)"
      className="grid place-items-center h-9 w-9 rounded-full bg-primary/90 text-primary-foreground active:scale-95 transition touch-target"
    >
      <Minimize2 className="w-4 h-4" aria-hidden />
    </button>
    <button
      type="button"
      onClick={handleGoToNext}
      disabled={currentPage >= totalBookPages - 1}
      aria-label="다음 페이지"
      className="relative grid place-items-center h-9 w-9 rounded-full text-foreground disabled:opacity-30 active:scale-95 transition touch-target"
    >
      <ChevronRight className="w-4 h-4" aria-hidden />
      {showLockOnNext && (
        <span className="absolute -top-0.5 -right-0.5 text-[9px]" aria-hidden>🔒</span>
      )}
    </button>
  </div>
)}
```

> 주: 이 뭉치는 기존 알약과 동일한 `max-md`/`short` 가시성을 유지한다 — 가로(short) 모드도 넘김 버튼이 생기는 개선을 받되, short의 **책 사이징**은 건드리지 않는다(오버레이라 레이아웃 공간 0).

- [ ] **Step 2: typecheck**

Run: `npm run typecheck`
Expected: 클린. (`goToPrev`·`handleGoToNext`·`showLockOnNext` 등은 같은 스코프에 이미 정의돼 있어 미정의 참조 없음.)

- [ ] **Step 3: 시각 확인 (수동)**

Run: `npm run dev` → 모바일 기기 모드로 미리보기 진입 → 하단 바의 ⛶(크게보기) 탭 → 하단 바가 사라지고 **책 하단 중앙에 반투명 알약(◀ ⤡ ▶)** 이 뜸. ◀/▶로 페이지가 넘어가고, 가운데(⤡ Minimize2) 탭 시 하단 바가 다시 나온다(작게 보기 복귀). 표지(page 0)에서 ◀ 비활성, 마지막에서 ▶ 비활성, 무료 경계에서 ▶에 🔒 표시.
Expected: 크게 보기에서 넘김·복귀 모두 버튼으로 가능.

- [ ] **Step 4: Commit**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat(preview): 크게 보기에 플로팅 미니 컨트롤(이전·다음·작게보기) — 넘김/복귀 버튼 복구"
```

---

### Task 3: 책 높이가 가용 높이를 넘지 않게 보장 (스크롤/클립 방지, TDD)

**Files:**
- Modify: `src/lib/flipbookDims.ts:32-34` (`computeMobileSpreadDims`의 `spreadH` 산출)
- Test: `src/lib/flipbookDims.test.ts` (신규 케이스 추가)

**Interfaces:**
- Consumes: `computeMobileSpreadDims(vw, vh, opts?) => { spreadW, spreadH }` (기존 시그니처 불변)
- Produces: 정상 뷰포트(vh≥520)에서 `spreadH <= availableH` 불변식. (`availableH = vh - headerPx - bottomBarPx - mainPaddingPx`)

- [ ] **Step 1: 실패하는 테스트 작성**

`src/lib/flipbookDims.test.ts` 하단에 추가. iPhone SE(375×568)는 정상 뷰포트지만 `availableH=364 < minSpreadH(400)`이라 현재 `spreadH=400`으로 넘친다:

```ts
test("computeMobileSpreadDims: 작은 세로 폰(375×568) — spreadH가 가용 높이를 안 넘김(스크롤/클립 방지)", () => {
  const vw = 375, vh = 568;
  const { spreadH } = computeMobileSpreadDims(vw, vh);
  // 정상 뷰포트 기본 크롬: headerPx 56 + bottomBarPx 108 + mainPaddingPx 40
  const availableH = vh - 56 - 108 - 40; // 364
  assert.ok(spreadH <= availableH, `spreadH(${spreadH}) > availableH(${availableH})`);
});

test("computeMobileSpreadDims: 큰 세로 폰(390×844) — 여전히 가용 높이를 채움(잘리지도 남지도 않음)", () => {
  const vw = 390, vh = 844;
  const { spreadH } = computeMobileSpreadDims(vw, vh);
  const availableH = vh - 56 - 108 - 40; // 640
  assert.strictEqual(spreadH, availableH);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `npm test 2>&1 | grep -A3 "375×568"`
Expected: FAIL — `spreadH(400) > availableH(364)`.

- [ ] **Step 3: 최소 구현 — 정상 뷰포트 spreadH를 availableH로**

`src/lib/flipbookDims.ts`에서 두 곳을 바꾼다. 정상 뷰포트에서 `minSpreadH` 하한이 넘침의 원인이므로 제거하고, 정상 뷰포트 `spreadH`를 `availableH`로 둔다(짧은 뷰포트 경로는 불변).

1) 24행의 `minSpreadH` 선언을 **삭제**(이제 안 씀 — 안 지우면 `noUnusedLocals` 에러):

```ts
// 삭제
const minSpreadH = minW + minTextH;
```

2) 32-34행 `spreadH` 산출:

```ts
// 변경 전
const spreadH = shortViewport
  ? Math.max(Math.min(availableH, vh), minW)
  : Math.max(availableH, minSpreadH);
// 변경 후 — 정상 뷰포트 = 가용 높이 그대로: 뷰포트 밖으로 안 나가고(스크롤/클립 방지), 남기지도 않음(꽉 채움)
const spreadH = shortViewport
  ? Math.max(Math.min(availableH, vh), minW)
  : availableH;
```

> 검증: 작은 폰(375×568) availableH=364 → spreadH=364 ≤ 364 ✓. 큰 폰(390×844) availableH=640 → spreadH=640=availableH ✓. `minTextH`는 spreadW 계산(27행)에서 계속 쓰이므로 **삭제하지 않는다**(minSpreadH만 삭제).

- [ ] **Step 4: 테스트 통과 확인 (기존 케이스 포함)**

Run: `npm test 2>&1 | grep -E "computeMobileSpreadDims|fail |pass "`
Expected: 신규 2개 PASS + 기존 `computeMobileSpreadDims` 케이스(667×375 등, 짧은 뷰포트라 경로 불변) 그대로 PASS.

- [ ] **Step 5: typecheck**

Run: `npm run typecheck`
Expected: 클린.

- [ ] **Step 6: Commit**

```bash
git add src/lib/flipbookDims.ts src/lib/flipbookDims.test.ts
git commit -m "fix(flipbook): 정상 뷰포트에서도 책 높이를 가용 높이로 캡 — 작은 폰 스크롤/클립 제거"
```

---

### Task 4: 읽기 화면 루트를 뷰포트에 고정 (스크롤 0)

**Files:**
- Modify: `src/pages/PreviewStory.tsx:1652` (읽기 화면 루트 `<div>` className)

**Interfaces:**
- Consumes: `isMobile: boolean` (같은 스코프에 이미 존재)
- Produces: 없음

- [ ] **Step 1: 루트 높이/오버플로 조건부 적용**

`src/pages/PreviewStory.tsx` 1652행을 바꾼다. 모바일에서만 뷰포트 높이에 고정 + 오버플로 숨김(데스크탑은 기존 `min-h-screen` 유지). `cn`은 이미 import됨:

```tsx
// 변경 전
<div className="min-h-screen relative bg-background">
// 변경 후
<div className={cn("relative bg-background", isMobile ? "h-[100dvh] overflow-hidden" : "min-h-screen")}>
```

- [ ] **Step 2: typecheck**

Run: `npm run typecheck`
Expected: 클린.

- [ ] **Step 3: 시각 확인 (수동) — 스크롤 0, 클립 없음**

Run: `npm run dev` → 기기 모드로 **작은 폰(375×568)**과 **큰 폰(390×844)** 둘 다에서 미리보기 진입.
- 작게 보기: 세로로 **스크롤 안 됨**, 책 위/아래가 **안 잘림**, 하단 바 보임.
- ⛶ 크게 보기: 책이 커지고 **스크롤 안 됨**, 미니 컨트롤 보임, 책 **안 잘림**.
- 회전(가로↔세로) 후에도 백지/깨짐 없음(기존 remount 경로 유지).
Expected: 두 화면·두 모드 모두 스크롤 0 + 클립 0.

> Task 3(fit 보장)이 먼저 들어가야 이 `overflow-hidden`에서 책이 잘리지 않는다. 만약 여기서 책이 잘리면 Task 3의 캡이 안 먹은 것 → `flipbookDims` 값과 실제 하단 바 높이(safe-area 포함)를 비교해 `bottomBarPx` 기본값(108/84)을 실측으로 보정.

- [ ] **Step 4: 전체 검증 + Commit**

Run: `npm run typecheck && npm test 2>&1 | grep -E "^ℹ (tests|pass|fail)"`
Expected: typecheck 클린, 전체 테스트 pass.

```bash
git add src/pages/PreviewStory.tsx
git commit -m "fix(preview): 모바일 읽기 화면을 뷰포트에 고정(h-[100dvh] overflow-hidden) — 세로 스크롤 제거"
```

---

## Self-Review

**Spec coverage:**
- 성공기준1(스크롤0) → Task 3(fit) + Task 4(루트 고정). ✓
- 성공기준2(크게보기 넘김·복귀 버튼) → Task 2. ✓
- 성공기준3(책 꽉참) → Task 3(availableH 채움) + Task 4. ✓
- 성공기준4(폰트 1.2배) → Task 1. ✓
- 설계 ①~④ 모두 태스크 존재. 엣지(iOS dvh)=Task 4가 `dvh` 사용으로 대응. flipbookDims 예산 오차=Task 3 + Task 4 Step 3 보정 노트. ✓

**Placeholder scan:** "TBD/TODO/적절히/나중에" 없음. 모든 코드 스텝에 실제 코드 포함. Task 3 Step 3에 대체 경로(단순형)를 명시해 애매성 제거. ✓

**Type consistency:** `goToPrev`·`handleGoToNext`·`setControlsHidden`·`showLockOnNext`·`isMobile`·`cn`·`ChevronLeft/Right`·`Minimize2` 모두 기존 스코프/‌import 참조(신규 심볼 없음). `computeMobileSpreadDims` 시그니처 불변. ✓

---

## Execution Handoff

계획을 `docs/superpowers/plans/2026-07-22-mobile-storybook-reading-ui.md`에 저장했다.
