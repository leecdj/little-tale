# UI 파운데이션 (디자인 시스템) Implementation Plan

> **Status (2026-07-05 코드 검증):** **✅ 완료 (main).** Fonts·토큰·모션·프리미티브·ChatBubble·ChoiceButtons·`/_design`(DEV). **후속(미완)** = DESIGN.md §8 화면별 배선 — BACKLOG "UI 잔여" 참고.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 화면 파일을 0 터치로, 전역 폰트·토큰·모션 + 공용 프리미티브를 [`docs/DESIGN.md`](../../DESIGN.md) 방향으로 재스타일해 앱 전체 룩을 새로 입힌다.

**Architecture:** 전부 표현 레이어 + append 방식. 기존 구조·API·핸들러·상태 무변경, 토큰·className·cva variant만 조정/추가. 검증 표면으로 임시 `/_design` 라우트를 만들어 폰트 후보·색·모션·프리미티브를 한 페이지에서 눈으로 확인한다. 순수 로직(별 채움 계산, 장면색 매핑)만 node:test로 TDD, 나머지 표현 작업은 typecheck + `/_design` 시각확인을 게이트로 삼는다.

**Tech Stack:** Vite + React 18 + TypeScript, Tailwind v3 + shadcn/ui + cva/cn, lucide-react, Google Fonts. 테스트 = `node --test`(순수 TS만, JSX 파일은 타입스트립 불가라 테스트 대상 아님).

## Global Constraints

- Tailwind v3 + shadcn/ui + `cva()` + `cn()`만. CSS Modules/CSS-in-JS 금지.
- 색·모션·라운딩은 **토큰만**. 컴포넌트에 하드코딩 hex 금지(HSL 채널값 토큰). 예외: DESIGN.md가 명시한 컬러 그림자 패턴 `shadow-[0_6px_16px_hsl(12_80%_60%/.4)]`.
- **화면 파일(`src/pages/`) 무변경** — 신규 `src/pages/DesignPreview.tsx` + `src/App.tsx` route 1줄 추가만 예외.
- 프리미티브 **props/시그니처/기본값 무변경**(리스타일 = className·variant만).
- 신규 variant/animation은 **append-only**(기존 제거 금지 — 소비처 침묵 파손 방지). 단 index.css `@keyframes pop`/`.animate-pop`은 DESIGN.md §6 값으로 갱신(시각 동일 계열).
- 폰트/토큰/모션 값은 **DESIGN.md와 일치**.
- typecheck는 `npm run typecheck`(=tsconfig.app.json=CI). `npm test`(`node --test`) 그린.
- 다크모드 없음(라이트 토큰만).
- 절대룰(CLAUDE.md): 브랜치 격리(`feat/ui-foundation`), main 직접 커밋/머지/배포 금지(사용자가 함). 커밋 메시지 끝에 Co-Authored-By 라인.

---

## Task 1: 폰트 도입 + CLAUDE.md 룰

**Files:**
- Modify: `index.html:8` (`<head>` 끝, og:type 다음 줄)
- Modify: `tailwind.config.ts:15` (`theme.extend` 안, `colors` 앞)
- Modify: `src/index.css:76` (body `@apply`에 `font-sans` 추가)
- Modify: `CLAUDE.md` (Tech Stack 섹션 근처 1줄)

**Interfaces:**
- Produces: Tailwind `font-sans`/`font-serif`/`font-display` 유틸이 Quicksand+Gowun Dodum / Newsreader+Gowun Batang / Quicksand+Jua 스택으로 동작. body 전역 폰트 = Quicksand+Gowun Dodum.

> ⚠️ **design-reviewer 발견:** 현재 body에 `font-sans`가 없어(`src/index.css:76`은 `bg-background text-foreground break-keep antialiased`뿐) 전역 폰트 전파가 Tailwind preflight 상속에 의존 = 버전 의존적. **body에 `font-sans`를 명시 추가**해 추측을 제거한다(0-터치 전파 보장).

- [ ] **Step 1: index.html `<head>`에 Google Fonts 추가**

`index.html` 12번 줄(`<meta property="og:type" ... />`) 다음에 삽입:

```html
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,500&family=Quicksand:wght@400;500;600;700&family=Gowun+Dodum&family=Gowun+Batang:wght@400;700&family=Jua&display=swap" rel="stylesheet" />
```

- [ ] **Step 2: tailwind.config.ts에 fontFamily 추가**

`theme.extend` 블록 안, `colors: {` 바로 앞(현재 15~16번 줄 사이)에 삽입:

```ts
      fontFamily: {
        sans: ['Quicksand', 'Gowun Dodum', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Gowun Batang', 'ui-serif', 'Georgia', 'serif'],
        display: ['Quicksand', 'Jua', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
```

- [ ] **Step 3: CLAUDE.md에 DESIGN.md 룰 추가**

`## 🏗️ Tech Stack` 섹션의 첫 줄(`- **Frontend**: ...`) 위에 삽입:

```markdown
- **UI 디자인 단일소스**: 새 UI를 만들거나 바꿀 때는 [`docs/DESIGN.md`](docs/DESIGN.md)를 유일 기준으로 따른다(색·폰트·모션·컴포넌트 스펙). 컴포넌트에 하드코딩 hex/폰트 금지 — 토큰만.
```

- [ ] **Step 4: body에 font-sans 명시 추가 (전파 보장)**

`src/index.css`의 body `@apply`(현재 76번 줄)를 아래로 교체:

```css
    @apply bg-background text-foreground font-sans break-keep antialiased;
```

- [ ] **Step 5: typecheck + dev 렌더로 폰트 로드/전파 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `npm run dev`, 브라우저에서 `/` 열고 ① DevTools Network 탭에서 `fonts.gstatic.com` 요청(Quicksand/Gowun Dodum/Jua) 200 확인, ② DevTools로 body의 computed `font-family`가 `Quicksand, "Gowun Dodum", ...`인지 확인, ③ 한글 텍스트가 시스템 폰트 대신 Gowun Dodum으로 렌더되는지 육안.
Expected: 폰트 로드됨 + body computed font-family = Quicksand 스택 + 한글 렌더 변화.

- [ ] **Step 6: Commit**

```bash
git add index.html tailwind.config.ts src/index.css CLAUDE.md
git commit -m "feat(ui): Google Fonts (한글 Gowun/Jua + 라틴 Quicksand/Newsreader) + body font-sans + DESIGN.md 룰

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 2: 색 토큰 추가 (paper/ink)

**Files:**
- Modify: `src/index.css:60` (`--sky-foreground` 다음, `:root` 안)
- Modify: `tailwind.config.ts` (`colors` 안, `sky` 매핑 다음)

**Interfaces:**
- Produces: `bg-paper`/`text-ink` 등 Tailwind 유틸 + `hsl(var(--paper))`/`hsl(var(--ink))` 토큰. (후속 플립북 spec에서 소비.)

- [ ] **Step 1: index.css `:root`에 토큰 추가**

`src/index.css`의 `--sky-foreground: ...;` 줄(약 60번) 다음에 삽입:

```css

    /* Flipbook paper + warm ink (DESIGN.md §3) */
    --paper: 40 50% 98%;
    --ink: 28 30% 22%;
```

- [ ] **Step 2: tailwind.config.ts colors에 매핑 추가**

`sky: { ... }` 블록(현재 62~65번 줄) 다음에 삽입:

```ts
        paper: "hsl(var(--paper))",
        ink: "hsl(var(--ink))",
```

- [ ] **Step 3: typecheck + 사용 확인**

Run: `npm run typecheck`
Expected: 에러 0.

임시 확인: 아무 요소에 `className="bg-paper text-ink"` 넣어 dev에서 색 적용되는지 본 뒤 되돌린다(또는 Task 8의 /_design 스와치에서 확인). 값: paper=아주 밝은 아이보리, ink=따뜻한 다크브라운.

- [ ] **Step 4: Commit**

```bash
git add src/index.css tailwind.config.ts
git commit -m "feat(ui): --paper/--ink 토큰 추가 (DESIGN.md §3)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 3: 모션 세트 (§6, additive)

**Files:**
- Modify: `tailwind.config.ts` (`keyframes`/`animation` 안)
- Modify: `src/index.css` (`@keyframes pop`·`.animate-pop` 갱신 + reduced-motion 가드 추가)

**Interfaces:**
- Produces: `animate-bob`/`animate-shim`/`animate-twinkle`/`animate-flip` 유틸(신규) + `animate-pop`(값 갱신). 로더 링은 Tailwind 내장 `animate-spin` 사용. 기존 `animate-fade-in`/`animate-scale-in`/`animate-float`/`animate-wiggle`/`animate-celebrate`/`animate-bounce-gentle`은 유지.

- [ ] **Step 1: tailwind.config.ts keyframes에 신규 4종 추가**

`theme.extend.keyframes` 안, `"scale-in": { ... }` 블록(현재 115~124번 줄) 다음에 삽입:

```ts
        bob: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-4px)" },
        },
        shim: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
        twinkle: {
          "0%, 100%": { transform: "scale(0.7)", opacity: "0.6" },
          "50%": { transform: "scale(1.15)", opacity: "1" },
        },
        flip: {
          "0%": { transform: "rotateY(0deg)" },
          "100%": { transform: "rotateY(-155deg)" },
        },
```

- [ ] **Step 2: tailwind.config.ts animation에 신규 4종 추가**

`theme.extend.animation` 안, `"scale-in": "scale-in 0.3s ease-out",` 줄(현재 132번) 다음에 삽입:

```ts
        bob: "bob 3.2s ease-in-out infinite",
        shim: "shim 2.3s linear infinite",
        twinkle: "twinkle 1.8s ease-in-out infinite",
        flip: "flip 0.6s ease-in-out forwards",
```

- [ ] **Step 3: index.css의 pop을 §6 값으로 갱신**

`src/index.css`의 기존 `@keyframes pop { ... }`(107~111번 줄)을 아래로 교체:

```css
  @keyframes pop {
    0% { transform: scale(0.85); opacity: 0; }
    60% { transform: scale(1.04); }
    100% { transform: scale(1); opacity: 1; }
  }
```

그리고 `.animate-pop` 유틸(122번 줄)을 아래로 교체:

```css
  .animate-pop { animation: pop 0.32s ease-out both; }
```

- [ ] **Step 4: index.css에 reduced-motion 가드 추가**

`@layer utilities {` 블록 맨 끝(현재 147번 `}` 앞)에 삽입:

```css

  /* 접근성: 장식용 무한 반복 모션만 정지 (DESIGN.md §6).
     animate-spin은 로딩 스피너(기능성)라 의도적으로 제외 — reduced-motion에서도
     "로딩 중" 피드백 유지. fade-in도 등장 애니라 제외. */
  @media (prefers-reduced-motion: reduce) {
    .animate-bob,
    .animate-shim,
    .animate-twinkle,
    .animate-float,
    .animate-bounce-gentle,
    .animate-wiggle {
      animation: none !important;
    }
  }
```

- [ ] **Step 5: typecheck 확인**

Run: `npm run typecheck`
Expected: 에러 0. (모션은 Task 8 /_design에서 시각 확인.)

- [ ] **Step 6: Commit**

```bash
git add tailwind.config.ts src/index.css
git commit -m "feat(ui): 모션 세트 pop/bob/shim/twinkle/flip + reduced-motion 가드 (DESIGN.md §6)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 4: ProgressStars 컴포넌트 (신규, 순수로직 TDD)

**Files:**
- Create: `src/lib/progressStars.ts`
- Create: `src/lib/progressStars.test.ts`
- Create: `src/components/ui/ProgressStars.tsx`

**Interfaces:**
- Produces:
  - `starStates(total: number, current: number): StarState[]` where `type StarState = 'done' | 'current' | 'upcoming'`
  - `<ProgressStars total={number} current={number} className?={string} />` (default export named `ProgressStars`)

- [ ] **Step 1: 실패 테스트 작성**

`src/lib/progressStars.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { starStates } from "./progressStars.ts";

test("starStates: 중간 진행 → done/current/upcoming", () => {
  assert.deepEqual(starStates(3, 2), ["done", "current", "upcoming"]);
});

test("starStates: 첫 단계", () => {
  assert.deepEqual(starStates(3, 1), ["current", "upcoming", "upcoming"]);
});

test("starStates: 마지막 단계", () => {
  assert.deepEqual(starStates(3, 3), ["done", "done", "current"]);
});

test("starStates: current가 total 초과 → 클램프", () => {
  assert.deepEqual(starStates(3, 9), ["done", "done", "current"]);
});

test("starStates: current 0/음수 → 1로 클램프", () => {
  assert.deepEqual(starStates(3, 0), ["current", "upcoming", "upcoming"]);
});

test("starStates: total 0 → 빈 배열", () => {
  assert.deepEqual(starStates(0, 1), []);
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test src/lib/progressStars.test.ts`
Expected: FAIL — `Cannot find module './progressStars.ts'`.

- [ ] **Step 3: 순수 로직 구현**

`src/lib/progressStars.ts`:

```ts
export type StarState = "done" | "current" | "upcoming";

/** total개 별 중 current(1-based)까지의 상태 배열. current는 [1,total]로 클램프. */
export function starStates(total: number, current: number): StarState[] {
  const t = Math.max(0, Math.floor(total));
  if (t === 0) return [];
  const c = Math.min(Math.max(1, Math.floor(current)), t);
  return Array.from({ length: t }, (_, i) =>
    i < c - 1 ? "done" : i === c - 1 ? "current" : "upcoming",
  );
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test src/lib/progressStars.test.ts`
Expected: PASS (6/6).

- [ ] **Step 5: ProgressStars 컴포넌트 작성**

`src/components/ui/ProgressStars.tsx`:

```tsx
import { cn } from "@/lib/utils";
import { starStates } from "@/lib/progressStars";

interface ProgressStarsProps {
  total: number;
  current: number;
  className?: string;
}

const STAR_CLIP =
  "polygon(50% 0,61% 35%,98% 35%,68% 57%,79% 91%,50% 70%,21% 91%,32% 57%,2% 35%,39% 35%)";

export const ProgressStars = ({ total, current, className }: ProgressStarsProps) => {
  const states = starStates(total, current);
  return (
    <div className={cn("flex items-center gap-1.5", className)} role="progressbar"
      aria-valuenow={current} aria-valuemin={1} aria-valuemax={total}>
      {states.map((state, i) => (
        <span
          key={i}
          className={cn(
            "inline-block h-4 w-4 transition-colors",
            state === "done" && "bg-primary",
            state === "current" &&
              "bg-primary [filter:drop-shadow(0_0_5px_hsl(12_80%_60%/0.8))] animate-twinkle",
            state === "upcoming" && "bg-primary/25",
          )}
          style={{ clipPath: STAR_CLIP, WebkitClipPath: STAR_CLIP }}
          aria-hidden
        />
      ))}
    </div>
  );
};
```

- [ ] **Step 6: typecheck 확인**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/progressStars.ts src/lib/progressStars.test.ts src/components/ui/ProgressStars.tsx
git commit -m "feat(ui): ProgressStars 별 트레일 컴포넌트 (DESIGN.md §7.6)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 5: IllustrationPlaceholder 컴포넌트 (신규, 순수로직 TDD)

**Files:**
- Create: `src/lib/illustrationPlaceholder.ts`
- Create: `src/lib/illustrationPlaceholder.test.ts`
- Create: `src/components/ui/IllustrationPlaceholder.tsx`

**Interfaces:**
- Produces:
  - `sceneColorClass(scene?: SceneColor): string` where `type SceneColor = 'lilac' | 'mint' | 'peach' | 'sky'`
  - `<IllustrationPlaceholder label?={string} sceneColor?={SceneColor} className?={string} />`

- [ ] **Step 1: 실패 테스트 작성**

`src/lib/illustrationPlaceholder.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { sceneColorClass } from "./illustrationPlaceholder.ts";

test("sceneColorClass: 각 장면색 매핑", () => {
  assert.equal(sceneColorClass("mint"), "bg-mint/20");
  assert.equal(sceneColorClass("peach"), "bg-peach/20");
  assert.equal(sceneColorClass("sky"), "bg-sky/20");
  assert.equal(sceneColorClass("lilac"), "bg-lilac/20");
});

test("sceneColorClass: 미지정 → lilac 기본", () => {
  assert.equal(sceneColorClass(undefined), "bg-lilac/20");
});
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `node --test src/lib/illustrationPlaceholder.test.ts`
Expected: FAIL — 모듈 없음.

- [ ] **Step 3: 순수 로직 구현**

`src/lib/illustrationPlaceholder.ts`:

```ts
export type SceneColor = "lilac" | "mint" | "peach" | "sky";

/** 장면색 → Tailwind 배경 클래스. 미지정/미상은 lilac. */
export function sceneColorClass(scene?: SceneColor): string {
  switch (scene) {
    case "mint":
      return "bg-mint/20";
    case "peach":
      return "bg-peach/20";
    case "sky":
      return "bg-sky/20";
    case "lilac":
    default:
      return "bg-lilac/20";
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `node --test src/lib/illustrationPlaceholder.test.ts`
Expected: PASS (2/2).

- [ ] **Step 5: IllustrationPlaceholder 컴포넌트 작성**

`src/components/ui/IllustrationPlaceholder.tsx`:

```tsx
import { cn } from "@/lib/utils";
import { sceneColorClass, type SceneColor } from "@/lib/illustrationPlaceholder";

interface IllustrationPlaceholderProps {
  label?: string;
  sceneColor?: SceneColor;
  className?: string;
}

const HATCH =
  "repeating-linear-gradient(45deg, rgba(0,0,0,.045) 0 7px, transparent 7px 14px)";

export const IllustrationPlaceholder = ({
  label,
  sceneColor,
  className,
}: IllustrationPlaceholderProps) => {
  return (
    <div
      className={cn(
        "relative w-full aspect-[3/4] rounded-2xl overflow-hidden border border-border/60",
        sceneColorClass(sceneColor),
        className,
      )}
    >
      <div className="absolute inset-0" style={{ backgroundImage: HATCH }} aria-hidden />
      {label && (
        <span className="absolute bottom-2 left-2 font-mono text-[11px] text-foreground/50 bg-card/70 rounded px-1.5 py-0.5">
          {label}
        </span>
      )}
    </div>
  );
};
```

- [ ] **Step 6: typecheck 확인**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 7: Commit**

```bash
git add src/lib/illustrationPlaceholder.ts src/lib/illustrationPlaceholder.test.ts src/components/ui/IllustrationPlaceholder.tsx
git commit -m "feat(ui): IllustrationPlaceholder 코팅 자리표시 (DESIGN.md §7.7)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 6: Mascot 컴포넌트 (신규, 표현)

**Files:**
- Create: `src/components/ui/Mascot.tsx`

**Interfaces:**
- Produces: `<Mascot size?={number} animate?={boolean} className?={string} />` — 표정 있는 원형 마스코트 얼굴, `animate` true면 `animate-bob`. ChatBubble(Task 9)·화면들이 소비.

이 태스크는 순수 표현이라 유닛 테스트 없음. 게이트 = typecheck + Task 8 /_design 육안.

- [ ] **Step 1: Mascot 컴포넌트 작성**

`src/components/ui/Mascot.tsx`:

```tsx
import { cn } from "@/lib/utils";

interface MascotProps {
  size?: number;
  animate?: boolean;
  className?: string;
}

/** "이야기 친구" 마스코트 — 둥근 얼굴 + 볼터치 + 웃는 눈. */
export const Mascot = ({ size = 40, animate = true, className }: MascotProps) => {
  return (
    <div
      className={cn(
        "flex-shrink-0 rounded-full bg-gradient-to-br from-primary/25 to-lilac/25 flex items-center justify-center",
        animate && "animate-bob",
        className,
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg viewBox="0 0 40 40" width={size * 0.7} height={size * 0.7} fill="none">
        <circle cx="14" cy="18" r="2.4" fill="hsl(var(--foreground))" />
        <circle cx="26" cy="18" r="2.4" fill="hsl(var(--foreground))" />
        <circle cx="11" cy="24" r="2.6" fill="hsl(var(--primary))" opacity="0.5" />
        <circle cx="29" cy="24" r="2.6" fill="hsl(var(--primary))" opacity="0.5" />
        <path
          d="M15 25 Q20 29 25 25"
          stroke="hsl(var(--foreground))"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
```

- [ ] **Step 2: typecheck 확인**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 3: Commit**

```bash
git add src/components/ui/Mascot.tsx
git commit -m "feat(ui): Mascot '이야기 친구' 아바타 (bob)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 7: Button / Card / Input 리스타일 (§7.1–7.3)

**Files:**
- Modify: `src/components/ui/button.tsx:18-19` (hero/cute variant)
- Modify: `src/components/ui/card.tsx` (CardTitle — serif 옵션은 소비처 결정이라 여기선 기본 유지, 확인만)
- Modify: `src/components/ui/input.tsx` (거의 유지 — placeholder 카피는 소비처 책임, 여기선 무변경)

**Interfaces:**
- Consumes: 없음.
- Produces: Button hero/cute variant가 `font-extrabold` + 컬러 그림자. variant/size 이름·개수·기본값 무변경.

> 주의: Card/Input은 DESIGN.md에서 [유지] 수준. 실제 변경은 Button variant 2개뿐. Card 제목 serif·Input placeholder는 화면 소비처 몫이라 이 파운데이션에서 안 건드린다(0-터치 원칙). 이 태스크는 Button만 수정.

- [ ] **Step 1: Button hero/cute variant에 굵기+컬러그림자 적용**

`src/components/ui/button.tsx`의 18~19번 줄을 아래로 교체:

```ts
        hero: "bg-gradient-to-r from-primary to-peach text-primary-foreground font-extrabold shadow-[0_6px_16px_hsl(12_80%_60%/.4)] hover:shadow-[0_8px_22px_hsl(12_80%_60%/.5)] hover:brightness-105",
        cute: "bg-gradient-to-r from-lilac to-sky text-white font-extrabold shadow-[0_6px_16px_hsl(265_45%_70%/.4)] hover:shadow-[0_8px_22px_hsl(265_45%_70%/.5)] hover:brightness-105",
```

- [ ] **Step 2: typecheck + 기존 소비처 무회귀 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `git grep -n 'variant="hero"\|variant="cute"' src/ | head`
확인: 소비처가 variant 이름을 그대로 쓰는지(이름 안 바꿨으므로 전부 유효).

- [ ] **Step 3: Commit**

```bash
git add src/components/ui/button.tsx
git commit -m "feat(ui): Button hero/cute — 아이 CTA 굵기+컬러 그림자 (DESIGN.md §7.1)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 8: /_design 검증 라우트 (폰트 후보·스와치·모션·프리미티브)

**Files:**
- Create: `src/pages/DesignPreview.tsx`
- Modify: `src/App.tsx:51` (`<Route path="*" ...>` 앞에 route 1줄)

**Interfaces:**
- Consumes: `ProgressStars`(Task 4), `IllustrationPlaceholder`(Task 5), `Mascot`(Task 6), `Button`(Task 7), `Card`, `Input`.
- Produces: `/_design` 라우트 — 폰트 후보 3쌍 비교 + 색 스와치 + 모션 데모 + 프리미티브 나열. ChatBubble/ChoiceButtons 섹션은 Task 9/10에서 추가.

> 후보 전용 폰트(Gaegu, Noto Sans KR, Nanum Myeongjo)는 이 페이지에서만 필요 → 컴포넌트 mount 시 `<link>`를 주입(전역 index.html은 확정 5종만 유지).

- [ ] **Step 1: DesignPreview 페이지 작성**

`src/pages/DesignPreview.tsx`:

```tsx
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { Mascot } from "@/components/ui/Mascot";

const SAMPLE = "루비가 반짝이는 숲으로 살금살금 들어갔어요. 무엇을 만나게 될까요?";

const FONT_CANDIDATES = [
  { name: "둥글·친근 (Jua + Gowun Dodum)", title: "'Jua', sans-serif", body: "'Gowun Dodum', sans-serif" },
  { name: "손글씨 (Gaegu)", title: "'Gaegu', cursive", body: "'Gaegu', cursive" },
  { name: "깔끔 (Noto Sans KR + Nanum Myeongjo)", title: "'Noto Sans KR', sans-serif", body: "'Nanum Myeongjo', serif" },
];

const SWATCHES = ["bg-primary", "bg-secondary", "bg-accent", "bg-lilac", "bg-mint", "bg-peach", "bg-sky", "bg-paper border", "bg-ink"];
const MOTIONS = ["animate-pop", "animate-bob", "animate-shim", "animate-twinkle", "animate-spin", "animate-flip"];

const DesignPreview = () => {
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Gaegu:wght@400;700&family=Noto+Sans+KR:wght@400;700&family=Nanum+Myeongjo:wght@400;700&display=swap";
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  return (
    <div className="min-h-screen bg-background p-5 sm:p-8 space-y-10 max-w-3xl mx-auto">
      <header className="space-y-1">
        <h1 className="font-display text-3xl text-primary">/_design 프리뷰</h1>
        <p className="text-muted-foreground text-sm">파운데이션 검증용 임시 페이지 (DESIGN.md 대조)</p>
      </header>

      <section className="space-y-4">
        <h2 className="font-serif text-2xl">폰트 후보 (한글 실렌더 비교)</h2>
        {FONT_CANDIDATES.map((f) => (
          <Card key={f.name}><CardContent className="pt-5 space-y-2">
            <p className="text-xs text-muted-foreground">{f.name}</p>
            <p style={{ fontFamily: f.title }} className="text-2xl">별이의 마법 동화책 ✨ Little Tale</p>
            <p style={{ fontFamily: f.body }} className="text-lg leading-relaxed">{SAMPLE}</p>
          </CardContent></Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">색 토큰</h2>
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((c) => (
            <div key={c} className="text-center">
              <div className={`h-14 w-14 rounded-xl ${c}`} />
              <span className="text-[10px] text-muted-foreground">{c.replace("bg-", "")}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">모션</h2>
        <div className="flex flex-wrap gap-6">
          {MOTIONS.map((m) => (
            <div key={m} className="text-center space-y-1" style={{ perspective: 600 }}>
              <div className={`h-12 w-12 rounded-xl bg-gradient-to-r from-primary to-peach bg-[length:200%_100%] ${m}`} />
              <span className="text-[10px] text-muted-foreground">{m.replace("animate-", "")}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-serif text-2xl">프리미티브</h2>
        <div className="flex flex-wrap gap-3">
          <Button variant="hero" size="lg">이야기 시작하기!</Button>
          <Button variant="cute" size="lg">다른 스타일</Button>
          <Button variant="default">기본</Button>
          <Button variant="outline">외곽선</Button>
        </div>
        <Input placeholder="예: 별이 ⭐" />
        <div className="flex items-center gap-3">
          <Mascot /> <span className="text-sm text-muted-foreground">이야기 친구</span>
        </div>
        <ProgressStars total={5} current={3} />
        <div className="w-40"><IllustrationPlaceholder label="page-3 · 숲속" sceneColor="mint" /></div>
      </section>
    </div>
  );
};

export default DesignPreview;
```

- [ ] **Step 2: App.tsx에 라우트 추가**

`src/App.tsx`의 `<Route path="*" element={<NotFound />} />` 줄(51번) 바로 앞에 삽입:

```tsx
            <Route path="/_design" element={<DesignPreview />} />
```

그리고 파일 상단 import 구역(다른 페이지 import들 근처)에 추가:

```tsx
import DesignPreview from "./pages/DesignPreview";
```

- [ ] **Step 3: typecheck + 렌더 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `npm run dev` → `/_design` 열기. 모바일 폭(DevTools 390px)에서 폰트 3후보·스와치·모션·프리미티브가 다 보이는지 확인. 6개 모션이 각각 움직이는지, ProgressStars 3번째 별이 빛나는지 육안.
Expected: 전 섹션 렌더, 모션 동작.

- [ ] **Step 4: Commit**

```bash
git add src/pages/DesignPreview.tsx src/App.tsx
git commit -m "feat(ui): /_design 검증 라우트 (폰트 후보·스와치·모션·프리미티브)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 9: ChatBubble 리스타일 (§7.4)

**Files:**
- Modify: `src/components/ChatBubble.tsx`
- Modify: `src/pages/DesignPreview.tsx` (ChatBubble 섹션 추가)

**Interfaces:**
- Consumes: `Mascot`(Task 6).
- Produces: ChatBubble 리스타일. **props 5개(`message/isAI/className/characterName/characterImageUrl`) 시그니처 무변경**. AI 라벨 텍스트만 `"Little Tale"→"이야기 친구"`로 교체(DESIGN.md §7.4). displayName 반환 *구조*(3항 연산)는 유지. 브랜드명 "Little Tale"(TopNav/Footer/HomePage 등 5곳)은 이 태스크에서 안 건드림.

> design-reviewer 정정: spec U5의 "displayName 로직 무변경"은 *반환 구조*를 뜻하며, AI **라벨 문자열**은 DESIGN.md §7.4대로 "이야기 친구"로 바꾼다. 채팅 아바타 라벨만 바뀌고 브랜드명은 유지 = 의도된 분기.

- [ ] **Step 1: ChatBubble AI 아바타를 Mascot으로 + 라벨 "이야기 친구"**

`src/components/ChatBubble.tsx`:
- 상단 import에 추가: `import { Mascot } from "@/components/ui/Mascot";`
- 19번 줄 `const displayName = isAI ? "Little Tale" : characterName;` → `const displayName = isAI ? "이야기 친구" : characterName;`
- 30~34번 줄 AI avatar 블록을 교체(Mascot이 `size`로 크기를 정하므로 w/h className 중복 금지):

```tsx
      {isAI && <Mascot size={40} />}
```

- 48~54번 줄 버블 컨테이너 className을 DESIGN.md §7.4 라운딩으로 교체:

```tsx
        <div
          className={cn(
            "px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm transition-all",
            isAI
              ? "bg-card text-card-foreground rounded-[18px_18px_18px_5px] border border-border/60"
              : "bg-primary text-primary-foreground rounded-[20px_20px_6px_20px] shadow-[0_4px_12px_hsl(12_80%_60%/.25)]",
          )}
        >
```

(나머지 구조·props·`animate-fade-in`·유저 아바타 블록은 유지.)

- [ ] **Step 2: typecheck + 소비처 무회귀 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `git grep -n "ChatBubble" src/pages src/components | grep -v "ChatBubble.tsx"`
확인: 소비처가 전달하는 props(message/isAI/characterName/characterImageUrl)가 그대로 유효(시그니처 안 바꿈).

- [ ] **Step 3: /_design에 ChatBubble 섹션 추가**

`src/pages/DesignPreview.tsx` 상단 import에 `import { ChatBubble } from "@/components/ChatBubble";` 추가. 프리미티브 section 다음에 삽입:

```tsx
      <section className="space-y-3">
        <h2 className="font-serif text-2xl">ChatBubble</h2>
        <ChatBubble isAI message="안녕! 오늘은 어떤 이야기를 만들어 볼까?" />
        <ChatBubble message="용이 나오는 이야기!" characterName="지우" />
      </section>
```

- [ ] **Step 4: typecheck + 렌더 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `npm run dev` → `/_design` ChatBubble 섹션에서 마스코트(bob)·"이야기 친구" 라벨·비대칭 라운딩 확인. 모바일 폭 육안.
Expected: 목업 §7.4 방향 일치.

- [ ] **Step 5: Commit**

```bash
git add src/components/ChatBubble.tsx src/pages/DesignPreview.tsx
git commit -m "feat(ui): ChatBubble 마스코트+비대칭 라운딩 (DESIGN.md §7.4)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 10: ChoiceButtons 리스타일 (§7.5)

**Files:**
- Modify: `src/components/ChoiceButtons.tsx`
- Modify: `src/pages/DesignPreview.tsx` (ChoiceButtons 섹션 추가)

**Interfaces:**
- Consumes: 없음.
- Produces: ChoiceButtons 리스타일. **props 4개(`choices/onSelect/disabled/selectedChoice`) 무변경**, `onSelect(choice)` 시그니처 무변경. 숫자 배지 → 장면색 아이콘 타일 + `pop` stagger 등장.

> ℹ️ **design-reviewer 정정:** ChoiceButtons는 현재 **라이브 소비처 0**(StoryStudio는 자체 `branchHintOptions` UI 사용). 이 리스타일은 DESIGN.md §7.5 재사용 프리미티브를 미리 만드는 것 — 실제 대화 화면 배선은 **후속 StoryStudio 화면 spec** 몫. 지금은 `/_design`에서만 보임(사용자 결정: 지금 리스타일). "프리미티브 자동 전파"가 이 컴포넌트엔 적용 안 됨을 인지.

- [ ] **Step 1: ChoiceButtons 카드형+장면색+pop stagger로 교체**

`src/components/ChoiceButtons.tsx`의 `return (...)` 전체(19~64번 줄)를 아래로 교체(상단 import·props·useState는 유지):

```tsx
  const tones = [
    { tile: "bg-sky/25 text-sky-foreground", ring: "border-sky/50" },
    { tile: "bg-mint/25 text-mint-foreground", ring: "border-mint/50" },
    { tile: "bg-peach/25 text-peach-foreground", ring: "border-peach/50" },
  ];

  return (
    <div className="flex flex-col gap-2.5">
      {choices.map((choice, index) => {
        const isSelected = selectedChoice === choice;
        const tone = tones[index % tones.length];

        return (
          <button
            key={index}
            disabled={disabled}
            onClick={() => onSelect(choice)}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            style={{ animationDelay: `${index * 70}ms` }}
            className={cn(
              "relative flex items-center gap-3 w-full text-left py-3 px-3.5 rounded-2xl border-2 bg-card shadow-md transition-all duration-150 touch-target animate-pop",
              "hover:-translate-y-0.5 active:scale-[0.97]",
              isSelected ? "border-primary ring-2 ring-primary/20" : tone.ring,
              disabled && "opacity-50 cursor-not-allowed",
            )}
          >
            <span
              className={cn(
                "flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center",
                isSelected ? "bg-primary text-primary-foreground" : tone.tile,
              )}
            >
              {isSelected ? (
                <Check className="w-5 h-5" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
            </span>
            <span className="flex-1 text-[15px] sm:text-base font-semibold text-foreground leading-snug break-keep">
              {choice}
            </span>
          </button>
        );
      })}
    </div>
  );
```

상단 import에 추가: `import { Check, Sparkles } from "lucide-react";`
(`hoveredIndex`/`setHoveredIndex`는 기존대로 유지 — onMouseEnter/Leave에서 사용. 미사용 경고 없으면 그대로.)

- [ ] **Step 2: typecheck + 소비처 무회귀 확인**

Run: `npm run typecheck`
Expected: 에러 0. (만약 `hoveredIndex` 미사용 lint 경고가 typecheck를 막으면, onMouseEnter/Leave 유지로 참조되므로 문제 없음.)

Run: `git grep -n "ChoiceButtons" src/pages src/components | grep -v "ChoiceButtons.tsx"`
확인: 소비처 props(choices/onSelect/disabled/selectedChoice) 그대로 유효.

- [ ] **Step 3: /_design에 ChoiceButtons 섹션 추가**

`src/pages/DesignPreview.tsx` 상단 import에 `import { ChoiceButtons } from "@/components/ChoiceButtons";` 추가. ChatBubble section 다음에 삽입:

```tsx
      <section className="space-y-3">
        <h2 className="font-serif text-2xl">ChoiceButtons</h2>
        <ChoiceButtons
          choices={["신비한 동굴로 들어간다", "반짝이는 강을 따라간다", "커다란 나무 위로 올라간다"]}
          onSelect={() => {}}
          selectedChoice={null}
        />
      </section>
```

- [ ] **Step 4: typecheck + 렌더 확인**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `npm run dev` → `/_design` ChoiceButtons 섹션에서 카드형·장면색 테두리·아이콘 타일·등장 pop stagger 확인. 모바일 폭 육안 + 목업 §7.5 대조.
Expected: 목업 방향 일치.

- [ ] **Step 5: Commit**

```bash
git add src/components/ChoiceButtons.tsx src/pages/DesignPreview.tsx
git commit -m "feat(ui): ChoiceButtons 카드형+장면색+pop stagger (DESIGN.md §7.5)

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 11: 전체 검증 + 회귀 게이트

**Files:** 없음(검증만).

- [ ] **Step 1: 전체 typecheck + 테스트**

Run: `npm run typecheck`
Expected: 에러 0.

Run: `npm test`
Expected: 기존 108 + 신규 8(progressStars 6 + illustrationPlaceholder 2) = 116 pass, fail 0.

- [ ] **Step 2: 화면 회귀 육안 (0-터치 증명)**

Run: `git diff main --stat -- src/pages`
Expected: `src/pages/DesignPreview.tsx`(신규)만. 기존 화면 파일 diff 0.

Run: `npm run dev` → `/`, `/story-studio/xxx`(임의 id), 미리보기 진입해 기존 화면이 새 폰트·색으로 자연스럽게 바뀌고 레이아웃 안 깨졌는지 육안(모바일 폭 우선).
Expected: 룩 개선, 파손 0.

- [ ] **Step 3: 모바일 스크린샷 대조 보고**

`/_design`과 주요 화면을 모바일 뷰포트로 캡처해 DESIGN.md/목업과 대조한 요약을 사용자에게 보고. 폰트 최종 선택을 사용자 Vercel preview 확인에 넘긴다.

- [ ] **Step 4: (커밋 없음 — 검증 태스크)**

---

## Self-Review 메모 (작성자 확인)

- **Spec 커버리지:** U1=T1(폰트/룰)+DESIGN.md(기커밋) · U2=T2 · U3=T2 · U4(모션)=T3 · U5(프리미티브)=T4~T7,T9,T10 · U6(/_design)=T8 · 검증=T11. 갭 없음.
- **placeholder 스캔:** 없음. 표현 태스크의 "테스트"는 typecheck+/_design 시각으로 명시(가짜 유닛테스트 안 씀).
- **타입 일관성:** `starStates`/`StarState`, `sceneColorClass`/`SceneColor`, 컴포넌트 props가 태스크 간 일치. ChatBubble/ChoiceButtons props 이름 원본과 동일.
- **안전:** 화면 0-터치는 T11 Step2 `git diff --stat`로 증명. 모션 additive(기존 animate-* 유지). variant 이름 무변경 → 소비처 무회귀.
- **구현 전 게이트:** 이 plan 확정 후 **design-reviewer** 1회(ChatBubble/ChoiceButtons blast radius, animate-* additive 안전, /_design 임시성).
