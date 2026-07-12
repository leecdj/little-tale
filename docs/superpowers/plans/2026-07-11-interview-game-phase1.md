# 인터뷰 게임화 1단계 "살아나는 채팅" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 10문항 인터뷰의 로직·데이터 계약은 그대로 두고 프레젠테이션만 교체 — 그림 선택지 카드·SFX·마스코트 리액션·장면 인터스티셜·이야기 조각 수집.

**Architecture:** 순수 로직은 `src/lib/*.ts`(node --test로 TDD), 표현은 신규 컴포넌트(`GameGlyph`·`ChoiceCards`·`MascotReaction`·`SceneInterstitial`·`StoryFragments`), 배선은 `StoryStudio.tsx`의 최소 수정(선택 핸들러 래핑 + 헤더 스왑). 에셋은 전부 폴백 보장 — 이미지 없으면 테마 글리프 SVG 카드, SFX 실패는 무음 통과.

**Tech Stack:** Vite + React 18 + TypeScript, Tailwind(토큰만), node --test, **`motion`(LazyMotion+`m.*` 스프링 물리) + `canvas-confetti`(파티클)** — 기존 CSS keyframes는 보조.

**스펙:** `docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md` (§3 1단계가 이 플랜의 범위)

## Global Constraints

- 브랜치: `feat/interview-game-presentation` (이미 존재 — 여기에 커밋 누적, PR base는 main)
- **새 hex·새 keyframe 발명 금지** — 색은 토큰(`--card/--sky/--lilac/--peach/--mint/--stage-top/--stage-bottom`), 모션은 기존 keyframes만 (스펙 §6)
- typecheck는 **반드시 `npm run typecheck`** (tsc -p tsconfig.app.json — CI 동일). `tsc -p tsconfig.json` 금지
- 테스트는 `npm test` (node --test, `*.test.ts`). **vitest 금지(hang)**. 테스트 import는 `./모듈.ts` 확장자 포함 (기존 관례: `src/lib/choiceOptions.test.ts` 참조)
- pre-commit이 `npm test`를 돌림 — 커밋마다 테스트 통과 상태 유지
- Edge Function·서버 계약 무변경 (스펙 §1 불변 계약). `PREVIEW_AFTER_QUESTION` 등 게이트 상수 무변경
- **소리는 가산점, 의존 아님** — 오디오 전부 실패해도 플로우 성립 (스펙 §3.2)
- **글리프 폴백 항상 성립** — 에셋 0장 상태로도 출시 가능 (스펙 §3.1·§5). **이모지는 시각 요소 금지**(스펙 §2 2026-07-12 프리미엄 결정) — 폴백·파티클·장식 전부 GameGlyph SVG, display 선두 이모지는 라벨에서 strip
- 절대룰 #5(Sprout/Strong)·#6(Free/유료) — 신규 연출은 `isSproutLevel && isCompanionChatEnabled()` 가드, OFF/Strong 경로는 기존 동작 유지 확인
- 280장 카드 일러스트·30장 장면 배경 생성은 **이 플랜 범위 밖** (스펙 §5 병행 에셋 워크스트림). 이 플랜은 코드+SFX만 — 카드/배경은 폴백으로 출시 가능
- **모션 스택 (스펙 §2 결정 로그 2026-07-11 수정 — "최신 기술·게임같이")**: 스프링 물리 = `motion` 라이브러리, 반드시 `LazyMotion(domAnimation) strict` + `m.*` 컴포넌트만 (`motion.*` 직접 import 금지 — strict가 throw로 강제, 번들 보호). 파티클 = `canvas-confetti`, 호출마다 `disableForReducedMotion: true` 필수. **색 규율 불변** — confetti 색도 토큰 런타임 참조(`src/lib/confettiColors.ts`), 새 hex 금지
- **게임필 극대화**: 스프링 오버슛 등장·squash&stretch 리액션·파티클 버스트 + 사운드 피치 변주 + 햅틱 — 전부 progressive enhancement(미지원 기기 무해 통과)
- 접근성: 루트에 `MotionConfig reducedMotion="user"`, 잔존 장식성 무한 CSS 애니메이션(twinkle 등)에 `motion-reduce:animate-none`
- 커밋 컨벤션: `feat(studio): …` / `docs: …` 형식, 메시지는 한국어

---

### Task 1: 카드 아트 해석 — `choiceCardArt`

**Files:**
- Create: `src/lib/choiceCardArt.ts`
- Test: `src/lib/choiceCardArt.test.ts`

**Interfaces:**
- Consumes: `ChoiceOption`(`src/lib/choiceOptions.ts` — `{ display: string; value: string; id?: string }`)
- Produces (Task 4가 사용):
  - `type CardArt = { kind: "image"; src: string } | { kind: "glyph" }` — glyph = 테마 글리프 SVG 폴백 (이모지 시각 요소 금지 — 스펙 §2 2026-07-12 결정)
  - `choiceCardArt(option: { id?: string }): CardArt`
  - `firstEmoji(display: string): string | null` / `stripLeadingEmoji(display: string): string` — 라벨 정리 전용 (display 선두 이모지를 시각으로 안 쓰므로 텍스트에서 제거)

- [ ] **Step 1: Write the failing test**

`src/lib/choiceCardArt.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceCardArt, firstEmoji, stripLeadingEmoji } from "./choiceCardArt.ts";

// ── firstEmoji ──────────────────────────────────────────────────────────────

test("firstEmoji: 이모지 선두 display → 그 이모지", () => {
  assert.equal(firstEmoji("🥾 신발 끈 꽉 묶고 출발!"), "🥾");
  assert.equal(firstEmoji("📣 야호~ 하고 외치고 출발!"), "📣");
});

test("firstEmoji: 이모지 없음/빈 문자열 → null", () => {
  assert.equal(firstEmoji("앞으로 가볼래!"), null);
  assert.equal(firstEmoji(""), null);
});

test("firstEmoji: 변형 선택자(FE0F) 붙은 이모지도 통째로", () => {
  assert.equal(firstEmoji("⭐️ 반짝 조약돌"), "⭐️");
});

// ── stripLeadingEmoji ───────────────────────────────────────────────────────

test("stripLeadingEmoji: 선두 이모지+공백 제거", () => {
  assert.equal(stripLeadingEmoji("🥾 신발 끈 꽉 묶고 출발!"), "신발 끈 꽉 묶고 출발!");
});

test("stripLeadingEmoji: 이모지 없으면 원문 유지", () => {
  assert.equal(stripLeadingEmoji("앞으로 가볼래!"), "앞으로 가볼래!");
});

// ── choiceCardArt ───────────────────────────────────────────────────────────

test("choiceCardArt: id 있으면 image kind + webp 경로", () => {
  assert.deepEqual(choiceCardArt({ id: "adventure.goal.0" }), {
    kind: "image",
    src: "/assets/choice-cards/adventure.goal.0.webp",
  });
});

test("choiceCardArt: id 없으면 glyph 폴백 (레거시 string[] 경로) — 절대 깨지지 않음", () => {
  assert.deepEqual(choiceCardArt({}), { kind: "glyph" });
  assert.deepEqual(choiceCardArt({ id: "" }), { kind: "glyph" });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd ~/Desktop/wonder-words-ai && node --test src/lib/choiceCardArt.test.ts`
Expected: FAIL — `Cannot find module … choiceCardArt.ts`

- [ ] **Step 3: Write minimal implementation**

`src/lib/choiceCardArt.ts`:

```ts
/**
 * [게임화 1단계] 그림 선택지 카드 아트 해석 — 스펙 §3.1
 * option.id → /assets/choice-cards/{id}.webp, 폴백 = 테마 글리프 SVG(GameGlyph — Task 2).
 * 이모지는 시각 요소 금지(스펙 §2 2026-07-12) — display 선두 이모지는 라벨에서 strip만.
 * 카드 크롬(배경·테두리·라벨 띠)은 이미지에 굽지 않고 ChoiceCards가 CSS로 렌더.
 */

/** 선두 이모지(변형선택자 FE0F·ZWJ 시퀀스 포함). 없으면 null.
 * ⚠️ 보이지 않는 문자는 반드시 ️·‍ 이스케이프로 (리터럴 붙여넣기 금지 — 유실 위험) */
const LEADING_EMOJI_RE =
  /^(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}️?)*)/u;

export function firstEmoji(display: string): string | null {
  const m = display.trim().match(LEADING_EMOJI_RE);
  return m ? m[1] : null;
}

export function stripLeadingEmoji(display: string): string {
  const t = display.trim();
  const e = firstEmoji(t);
  return e ? t.slice(e.length).trim() : t;
}

export type CardArt = { kind: "image"; src: string } | { kind: "glyph" };

export function choiceCardArt(option: { id?: string }): CardArt {
  if (option.id) {
    return { kind: "image", src: `/assets/choice-cards/${option.id}.webp` };
  }
  return { kind: "glyph" };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/lib/choiceCardArt.test.ts`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/choiceCardArt.ts src/lib/choiceCardArt.test.ts
git commit -m "feat(studio): 선택지 카드 아트 해석 — id→webp 매핑 + 글리프 폴백, 라벨 이모지 strip"
```

---

### Task 2: 테마 톤 매핑 + 게임 글리프 SVG 세트 — `cardTone` · `GameGlyph`

**Files:**
- Create: `src/lib/cardTone.ts`, `src/lib/gameGlyphs.ts`
- Create: `src/components/GameGlyph.tsx`
- Test: `src/lib/cardTone.test.ts`, `src/lib/gameGlyphs.test.ts`

**Interfaces:**
- Produces (Task 4·5·6·7이 사용):
  - `type CardTone = { border: string; band: string; tile: string }` — Tailwind 클래스 문자열 (JIT를 위해 전부 정적 리터럴)
  - `cardTone(theme?: string): CardTone`
  - `type GlyphName = "star"|"heart"|"sparkle"|"swirl"|"piece"|"compass"|"wand"|"bond"|"home"|"sprout"|"leaf"` + `GLYPH_NAMES`/`GLYPH_GRADIENTS`
  - `themeGlyphName(theme?: string): GlyphName` — 카드 폴백용 테마 아이콘 (adventure=compass · magic=wand · friendship=bond · family=home · growth=sprout · nature=leaf · 미지=sparkle)
  - `GameGlyph({ name, className? })` — 토큰 색 그라데이션 SVG (이모지 대체 — 스펙 §2 2026-07-12 프리미엄 결정)
- 매핑(스펙 §6): adventure=sky · magic=lilac · friendship/family=peach · growth/nature=mint · 미지/누락=sky

- [ ] **Step 1: Write the failing test**

`src/lib/cardTone.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { cardTone } from "./cardTone.ts";

test("cardTone: 스펙 §6 테마 매핑 — adventure=sky, magic=lilac", () => {
  assert.equal(cardTone("adventure").border, "border-sky/50");
  assert.equal(cardTone("magic").border, "border-lilac/50");
});

test("cardTone: friendship·family → peach, growth·nature → mint", () => {
  assert.equal(cardTone("friendship").border, "border-peach/50");
  assert.equal(cardTone("family").border, "border-peach/50");
  assert.equal(cardTone("growth").border, "border-mint/50");
  assert.equal(cardTone("nature").border, "border-mint/50");
});

test("cardTone: 미지 테마·undefined → sky 폴백", () => {
  assert.equal(cardTone("unknown-theme").border, "border-sky/50");
  assert.equal(cardTone(undefined).border, "border-sky/50");
});

test("cardTone: band·tile 클래스도 같은 색 계열", () => {
  const t = cardTone("magic");
  assert.equal(t.band, "bg-lilac/25");
  assert.equal(t.tile, "bg-lilac/15");
});
```

`src/lib/gameGlyphs.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPH_NAMES, GLYPH_GRADIENTS, themeGlyphName } from "./gameGlyphs.ts";

test("GLYPH_GRADIENTS: 전 글리프 등재 + 허용 토큰만 (새 hex 금지)", () => {
  const allowed = new Set(["--sky", "--lilac", "--peach", "--mint", "--primary"]);
  for (const name of GLYPH_NAMES) {
    const grad = GLYPH_GRADIENTS[name];
    assert.ok(grad, `${name} 그라데이션 누락`);
    assert.equal(grad.length, 2);
    for (const tok of grad) assert.ok(allowed.has(tok), `${name}: ${tok} 비허용 토큰`);
  }
});

test("themeGlyphName: 6테마 전수 매핑 + 미지/누락 폴백", () => {
  assert.equal(themeGlyphName("adventure"), "compass");
  assert.equal(themeGlyphName("magic"), "wand");
  assert.equal(themeGlyphName("friendship"), "bond");
  assert.equal(themeGlyphName("family"), "home");
  assert.equal(themeGlyphName("growth"), "sprout");
  assert.equal(themeGlyphName("nature"), "leaf");
  assert.equal(themeGlyphName("unknown"), "sparkle");
  assert.equal(themeGlyphName(undefined), "sparkle");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/cardTone.test.ts`
Expected: FAIL — `Cannot find module … cardTone.ts`

- [ ] **Step 3: Write minimal implementation**

`src/lib/cardTone.ts`:

```ts
/**
 * [게임화 1단계] 카드 크롬 테마 톤 — 스펙 §6 매핑, DESIGN.md 동화적 팔레트 4색만.
 * 새 hex 금지. Tailwind JIT를 위해 클래스는 전부 정적 리터럴.
 * 라벨 띠 텍스트는 톤 무관 text-foreground (peach-foreground=white는 25% 배경 위 대비 부족).
 */

export type CardTone = { border: string; band: string; tile: string };

const TONES = {
  sky: { border: "border-sky/50", band: "bg-sky/25", tile: "bg-sky/15" },
  lilac: { border: "border-lilac/50", band: "bg-lilac/25", tile: "bg-lilac/15" },
  peach: { border: "border-peach/50", band: "bg-peach/25", tile: "bg-peach/15" },
  mint: { border: "border-mint/50", band: "bg-mint/25", tile: "bg-mint/15" },
} as const satisfies Record<string, CardTone>;

const THEME_TO_TONE: Record<string, keyof typeof TONES> = {
  adventure: "sky",
  magic: "lilac",
  friendship: "peach",
  family: "peach",
  growth: "mint",
  nature: "mint",
};

export function cardTone(theme?: string): CardTone {
  return TONES[THEME_TO_TONE[theme ?? ""] ?? "sky"];
}
```

`src/lib/gameGlyphs.ts`:

```ts
/**
 * [게임화 1단계] 게임 글리프 레지스트리 (순수 — SVG 렌더는 GameGlyph.tsx)
 * 이모지 시각 요소 대체 (스펙 §2 2026-07-12 프리미엄 결정). 색은 토큰 그라데이션만.
 */

export type GlyphName =
  | "star" | "heart" | "sparkle" | "swirl" // 리액션 파티클
  | "piece" // 이야기 조각 (진행 표시)
  | "compass" | "wand" | "bond" | "home" | "sprout" | "leaf"; // 테마 폴백 아이콘

export const GLYPH_NAMES: GlyphName[] = [
  "star", "heart", "sparkle", "swirl", "piece",
  "compass", "wand", "bond", "home", "sprout", "leaf",
];

/** 글리프별 그라데이션 [from, to] — CSS 변수명 (GameGlyph가 hsl(var(…))로 해석) */
export const GLYPH_GRADIENTS: Record<GlyphName, [string, string]> = {
  star: ["--peach", "--primary"],
  heart: ["--peach", "--primary"],
  sparkle: ["--sky", "--lilac"],
  swirl: ["--lilac", "--sky"],
  piece: ["--primary", "--peach"],
  compass: ["--sky", "--lilac"],
  wand: ["--lilac", "--sky"],
  bond: ["--peach", "--primary"],
  home: ["--peach", "--mint"],
  sprout: ["--mint", "--sky"],
  leaf: ["--mint", "--sky"],
};

const THEME_GLYPH: Record<string, GlyphName> = {
  adventure: "compass",
  magic: "wand",
  friendship: "bond",
  family: "home",
  growth: "sprout",
  nature: "leaf",
};

export function themeGlyphName(theme?: string): GlyphName {
  return THEME_GLYPH[theme ?? ""] ?? "sparkle";
}
```

`src/components/GameGlyph.tsx`:

```tsx
/**
 * [게임화 1단계] 게임 글리프 SVG — 이모지 대체 (스펙 §2 2026-07-12)
 * 토큰 색 그라데이션 채움, viewBox 24 라인/실루엣 아이콘. 새 hex 금지.
 * useId로 인스턴스별 gradient id (같은 글리프 다중 렌더 시 defs 충돌 방지).
 */
import { useId } from "react";
import type { ReactNode } from "react";
import { GLYPH_GRADIENTS, type GlyphName } from "@/lib/gameGlyphs";

const SHAPES: Record<GlyphName, (g: string) => ReactNode> = {
  star: (g) => (
    <path
      d="M12 2.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z"
      fill={g} stroke={g} strokeWidth="1.5" strokeLinejoin="round"
    />
  ),
  heart: (g) => (
    <path
      d="M12 20.5S3.5 15 3.5 8.9C3.5 5.9 5.9 4 8.2 4c1.6 0 3 .8 3.8 2.1C12.8 4.8 14.2 4 15.8 4c2.3 0 4.7 1.9 4.7 4.9C20.5 15 12 20.5 12 20.5z"
      fill={g}
    />
  ),
  sparkle: (g) => (
    <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill={g} />
  ),
  swirl: (g) => (
    <path
      d="M12 4a8 8 0 1 1-8 8 6 6 0 1 1 6 6 4 4 0 1 1-4-4"
      fill="none" stroke={g} strokeWidth="2.2" strokeLinecap="round"
    />
  ),
  piece: (g) => (
    <path d="M6 3h12a1.5 1.5 0 0 1 1.5 1.5V21l-7.5-4-7.5 4V4.5A1.5 1.5 0 0 1 6 3z" fill={g} />
  ),
  compass: (g) => (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke={g} strokeWidth="2" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" fill={g} />
    </>
  ),
  wand: (g) => (
    <>
      <path d="M5 19L14 10" stroke={g} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M17.5 2.5l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill={g} />
    </>
  ),
  bond: (g) => (
    <>
      <path
        d="M9 16.5S3.5 13 3.5 9.2C3.5 7.2 5 6 6.5 6c1 0 2 .5 2.5 1.4C9.5 6.5 10.5 6 11.5 6 13 6 14.5 7.2 14.5 9.2c0 3.8-5.5 7.3-5.5 7.3z"
        fill={g} opacity=".5"
      />
      <path
        d="M15 18.5S9.5 15 9.5 11.2C9.5 9.2 11 8 12.5 8c1 0 2 .5 2.5 1.4C15.5 8.5 16.5 8 17.5 8c1.5 0 3 1.2 3 3.2 0 3.8-5.5 7.3-5.5 7.3z"
        fill={g}
      />
    </>
  ),
  home: (g) => (
    <path
      d="M4 11l8-7 8 7v8.5A1.5 1.5 0 0 1 18.5 21h-4v-6h-5v6h-4A1.5 1.5 0 0 1 4 19.5z"
      fill={g}
    />
  ),
  sprout: (g) => (
    <>
      <path d="M12 21v-8" stroke={g} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 13C12 9 9 6.5 4.5 6.5 4.5 11 7.5 13 12 13z" fill={g} />
      <path d="M12 11c0-3.2 2.4-5.2 6-5.2 0 3.6-2.4 5.2-6 5.2z" fill={g} opacity=".7" />
    </>
  ),
  leaf: (g) => (
    <>
      <path d="M20 4C10 4 4.5 9.5 4.5 19.5 14.5 19.5 20 14 20 4z" fill={g} />
      <path
        d="M7.5 16.5C10 13.5 13 10.5 16.5 7.5"
        stroke="hsl(var(--card))" strokeWidth="1.4" strokeLinecap="round" fill="none"
      />
    </>
  ),
};

export const GameGlyph = ({ name, className }: { name: GlyphName; className?: string }) => {
  const id = useId();
  const [from, to] = GLYPH_GRADIENTS[name];
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden focusable="false">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(var(${from}))`} />
          <stop offset="1" stopColor={`hsl(var(${to}))`} />
        </linearGradient>
      </defs>
      {SHAPES[name](`url(#${id})`)}
    </svg>
  );
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/lib/cardTone.test.ts src/lib/gameGlyphs.test.ts && npm run typecheck`
Expected: PASS (6 tests), typecheck 에러 0

- [ ] **Step 5: Commit**

```bash
git add src/lib/cardTone.ts src/lib/cardTone.test.ts src/lib/gameGlyphs.ts src/lib/gameGlyphs.test.ts src/components/GameGlyph.tsx
git commit -m "feat(studio): 테마 톤 매핑 + 게임 글리프 SVG 세트 11종 (이모지 시각 요소 대체)"
```

---

### Task 3: SFX 시스템 — `sfxCore` + `useSfx`

**Files:**
- Create: `src/lib/sfxCore.ts`
- Create: `src/hooks/useSfx.ts`
- Test: `src/lib/sfxCore.test.ts`

**Interfaces:**
- Produces (Task 4·6이 사용):
  - `type SfxCue = "card-appear" | "card-select" | "scene-complete" | "fragment-collect" | "page-flip"` (page-flip은 2단계용 큐 예약 — 스펙 §3.2 목록)
  - `pickSfxSrc(cue: SfxCue, rand?: () => number): string`
  - `pickPlaybackRate(rand?: () => number): number` — 0.92~1.08 피치 변주 (같은 파일도 매번 다르게 — 반복 지루함 방지, 에셋 추가 없이 변형 수 체감 ×3)
  - `vibrateForCue(cue: SfxCue, nav: { vibrate?: (p: number | number[]) => boolean }): void` — 햅틱 (Android 즉각 타격감, iOS는 vibrate 부재 → 무해 통과)
  - `readSfxMuted(storage: Pick<Storage, "getItem">): boolean` / `writeSfxMuted(storage: Pick<Storage, "setItem">, muted: boolean): void`
  - 훅: `useSfx(): { play: (cue: SfxCue) => void; muted: boolean; toggleMuted: () => void }` — play가 피치 변주·햅틱까지 담당 (컴포넌트는 큐 이름만 알면 됨)
- 오디오 언락: 별도 처리 불필요 — SFX는 전부 탭(제스처) 시점 재생이고, `unlockAudioOnGesture`는 HomePage/StoryStudio에서 이미 호출됨

- [ ] **Step 1: Write the failing test**

`src/lib/sfxCore.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SFX_VARIANTS,
  pickSfxSrc,
  pickPlaybackRate,
  vibrateForCue,
  readSfxMuted,
  writeSfxMuted,
} from "./sfxCore.ts";

test("SFX_VARIANTS: card-select는 3종(스펙 §3.2), 나머지 큐는 1종 이상", () => {
  assert.equal(SFX_VARIANTS["card-select"].length, 3);
  for (const paths of Object.values(SFX_VARIANTS)) {
    assert.ok(paths.length >= 1);
    for (const p of paths) assert.match(p, /^\/sfx\/[a-z0-9-]+\.mp3$/);
  }
});

test("pickSfxSrc: rand로 변형 선택 — 경계값 안전", () => {
  assert.equal(pickSfxSrc("card-select", () => 0), SFX_VARIANTS["card-select"][0]);
  assert.equal(pickSfxSrc("card-select", () => 0.999), SFX_VARIANTS["card-select"][2]);
  assert.equal(pickSfxSrc("scene-complete", () => 0.5), SFX_VARIANTS["scene-complete"][0]);
});

test("pickPlaybackRate: 0.92~1.08 범위 — 피치 변주", () => {
  assert.equal(pickPlaybackRate(() => 0), 0.92);
  assert.equal(pickPlaybackRate(() => 1), 1.08);
  assert.equal(pickPlaybackRate(() => 0.5), 1);
});

test("vibrateForCue: 탭 계열은 짧게(≤20ms), vibrate 부재(iOS)·예외 무해", () => {
  const calls: Array<number | number[]> = [];
  vibrateForCue("card-select", { vibrate: (p) => (calls.push(p), true) });
  assert.ok(typeof calls[0] === "number" && calls[0] <= 20);
  vibrateForCue("scene-complete", { vibrate: (p) => (calls.push(p), true) });
  assert.ok(Array.isArray(calls[1])); // 팡파레는 패턴
  vibrateForCue("card-select", {}); // iOS — vibrate 없음, throw 금지
  vibrateForCue("card-select", { vibrate: () => { throw new Error("blocked"); } }); // 권한 차단도 무해
});

test("mute: 저장·복원 round-trip + 저장소 예외 무해(폴백 false)", () => {
  const mem = new Map<string, string>();
  const storage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
  };
  assert.equal(readSfxMuted(storage), false); // 기본값
  writeSfxMuted(storage, true);
  assert.equal(readSfxMuted(storage), true);
  writeSfxMuted(storage, false);
  assert.equal(readSfxMuted(storage), false);
  const broken = { getItem: () => { throw new Error("private mode"); } };
  assert.equal(readSfxMuted(broken), false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/sfxCore.test.ts`
Expected: FAIL — `Cannot find module … sfxCore.ts`

- [ ] **Step 3: Write minimal implementation**

`src/lib/sfxCore.ts`:

```ts
/**
 * [게임화 1단계] SFX 큐 레지스트리 + 음소거 영속 — 스펙 §3.2
 * 소리는 가산점, 의존 아님 — 재생 실패는 전부 무음 통과 (useSfx가 담당).
 * 짧은 타악기형만 (TTS 내레이션 위에 깔리지 않게) — 에셋 큐레이션 기준은 Task 8.
 */

export type SfxCue =
  | "card-appear"
  | "card-select"
  | "scene-complete"
  | "fragment-collect"
  | "page-flip"; // 2단계 책장 넘김용 예약 큐

export const SFX_VARIANTS: Record<SfxCue, string[]> = {
  "card-appear": ["/sfx/card-appear.mp3"],
  "card-select": ["/sfx/card-select-1.mp3", "/sfx/card-select-2.mp3", "/sfx/card-select-3.mp3"],
  "scene-complete": ["/sfx/scene-complete.mp3"],
  "fragment-collect": ["/sfx/fragment-collect.mp3"],
  "page-flip": ["/sfx/page-flip.mp3"],
};

export function pickSfxSrc(cue: SfxCue, rand: () => number = Math.random): string {
  const variants = SFX_VARIANTS[cue];
  return variants[Math.min(variants.length - 1, Math.floor(rand() * variants.length))];
}

/** 피치 변주 0.92~1.08 — 같은 파일도 매번 다르게 들리게 (에셋 추가 없는 변형) */
export function pickPlaybackRate(rand: () => number = Math.random): number {
  return 0.92 + rand() * 0.16;
}

/** 큐별 햅틱 — 탭 계열은 한 틱, 완성 계열은 짧은 패턴. 미지원(iOS)·차단 무해 통과. */
const HAPTIC_BY_CUE: Partial<Record<SfxCue, number | number[]>> = {
  "card-select": 12,
  "fragment-collect": 18,
  "scene-complete": [24, 60, 36],
};

export function vibrateForCue(
  cue: SfxCue,
  nav: { vibrate?: (pattern: number | number[]) => boolean },
): void {
  const pattern = HAPTIC_BY_CUE[cue];
  if (!pattern) return;
  try {
    nav.vibrate?.(pattern);
  } catch {
    /* 권한 차단 등 — 햅틱은 가산점 */
  }
}

const MUTE_KEY = "lt-sfx-muted";

export function readSfxMuted(storage: Pick<Storage, "getItem">): boolean {
  try {
    return storage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSfxMuted(storage: Pick<Storage, "setItem">, muted: boolean): void {
  try {
    storage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* private mode 등 — 무해 통과 */
  }
}
```

`src/hooks/useSfx.ts`:

```ts
/**
 * [게임화 1단계] SFX 재생 훅 — 스펙 §3.2
 * 탭 시점 재생(제스처 내)이라 별도 언락 불필요. 실패는 전부 무음 통과.
 */
import { useCallback, useState } from "react";
import {
  pickSfxSrc,
  pickPlaybackRate,
  vibrateForCue,
  readSfxMuted,
  writeSfxMuted,
  type SfxCue,
} from "@/lib/sfxCore";

export function useSfx() {
  const [muted, setMuted] = useState(() => readSfxMuted(localStorage));

  const play = useCallback((cue: SfxCue) => {
    vibrateForCue(cue, navigator); // 햅틱은 음소거와 독립 (무음 환경에서도 타격감)
    if (readSfxMuted(localStorage)) return;
    try {
      const audio = new Audio(pickSfxSrc(cue));
      audio.volume = 0.55;
      audio.playbackRate = pickPlaybackRate();
      void audio.play().catch(() => {});
    } catch {
      /* 소리는 가산점 — 실패해도 시각 리액션만으로 경험 성립 */
    }
  }, []);

  const toggleMuted = useCallback(() => {
    setMuted((m) => {
      writeSfxMuted(localStorage, !m);
      return !m;
    });
  }, []);

  return { play, muted, toggleMuted };
}
```

- [ ] **Step 4: Run test + typecheck**

Run: `node --test src/lib/sfxCore.test.ts && npm run typecheck`
Expected: 3 tests PASS, typecheck 에러 0

- [ ] **Step 5: Commit**

```bash
git add src/lib/sfxCore.ts src/lib/sfxCore.test.ts src/hooks/useSfx.ts
git commit -m "feat(studio): SFX 시스템 — 큐 레지스트리·음소거 영속·useSfx 훅"
```

---

### Task 4: 모션 스택 도입 + `ChoiceCards` 컴포넌트 + StoryStudio 스왑 + 음소거 토글

**Files:**
- Create: `src/components/MotionProvider.tsx`, `src/components/ChoiceCards.tsx`
- Create: `public/assets/choice-cards/.gitkeep`, `public/assets/scenes/.gitkeep`
- Modify: `package.json` (deps), `src/App.tsx` (MotionProvider 래핑)
- Modify: `src/pages/StoryStudio.tsx` (import·선택지 렌더 ~2142행·헤더 ~1985행)
- Modify: `src/pages/DesignPreview.tsx` (ChoiceButtons 섹션 → ChoiceCards)
- Delete: `src/components/ChoiceButtons.tsx`

**Interfaces:**
- Consumes: Task 1 `choiceCardArt`/`stripLeadingEmoji`, Task 2 `cardTone`, Task 3 `useSfx`/`SfxCue`, 기존 `ChoiceOption`
- Produces:
  - `MotionProvider({ children })` — LazyMotion strict + MotionConfig (Task 5·6·7의 모든 `m.*` 사용 전제)
  - `ChoiceCards({ options, onSelect, theme?, disabled?, selectedValue?, playSfx? })` — `onSelect(option: ChoiceOption)` 시그니처는 기존 ChoiceButtons와 동일 (Task 5·6이 이 onSelect를 래핑)

- [ ] **Step 0: 모션 스택 설치 + MotionProvider**

```bash
npm i motion canvas-confetti && npm i -D @types/canvas-confetti
```

`src/components/MotionProvider.tsx`:

```tsx
/**
 * [게임화 1단계] 모션 스택 루트 — 스펙 §6 (스프링 물리 1급)
 * LazyMotion strict: m.* 외 motion.* 직접 사용 시 throw — 번들 보호 가드레일.
 * reducedMotion="user": OS 모션 감소 설정 존중 (m.* 트랜스폼 애니메이션 자동 비활성).
 */
import { LazyMotion, domAnimation, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

export const MotionProvider = ({ children }: { children: ReactNode }) => (
  <LazyMotion features={domAnimation} strict>
    <MotionConfig reducedMotion="user">{children}</MotionConfig>
  </LazyMotion>
);
```

`src/App.tsx`: 최상위 프로바이더 트리 안쪽(라우터 바깥)을 `<MotionProvider>…</MotionProvider>`로 감싼다 (기존 프로바이더 순서 무변경, import 추가).

- [ ] **Step 1: 컴포넌트 작성**

`src/components/ChoiceCards.tsx`:

```tsx
/**
 * [게임화 1단계] 그림 선택지 카드 — ChoiceButtons 대체 (스펙 §3.1)
 * 카드 크롬(배경·테두리·라벨 띠)은 CSS, 일러스트는 /assets/choice-cards/{id}.webp.
 * 에셋 없음/로드 실패 → 테마 글리프 SVG(GameGlyph) 색상 카드. 절대 깨지지 않음 (이모지 금지).
 * 등장 = 스프링 오버슛 + stagger, 탭 = 스프링 스쿼시 (MotionProvider 전제).
 */
import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChoiceOption } from "@/lib/choiceOptions";
import { choiceCardArt, stripLeadingEmoji } from "@/lib/choiceCardArt";
import { cardTone, type CardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";
import type { SfxCue } from "@/lib/sfxCore";

interface ChoiceCardsProps {
  options: ChoiceOption[];
  onSelect: (option: ChoiceOption) => void;
  /** 카드 크롬 테마 톤 (스펙 §6 매핑) — 없으면 sky */
  theme?: string;
  disabled?: boolean;
  /** 선택 표시 — option.value 기준 */
  selectedValue?: string | null;
  playSfx?: (cue: SfxCue) => void;
}

export const ChoiceCards = ({
  options,
  onSelect,
  theme,
  disabled = false,
  selectedValue = null,
  playSfx,
}: ChoiceCardsProps) => {
  const tone = cardTone(theme);

  // 등장 SFX — 같은 옵션 세트에 1회만
  const appearKeyRef = useRef("");
  useEffect(() => {
    const key = options.map((o) => o.value).join("|");
    if (options.length < 2 || key === appearKeyRef.current) return;
    appearKeyRef.current = key;
    playSfx?.("card-appear");
    // playSfx는 useCallback로 안정 — options 변화에만 반응
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options]);

  return (
    <div className="grid grid-cols-2 gap-2.5">
      {options.map((option, index) => (
        <ChoiceCard
          key={`${option.value}-${index}`}
          option={option}
          tone={tone}
          theme={theme}
          index={index}
          disabled={disabled}
          isSelected={selectedValue === option.value}
          onPick={() => {
            playSfx?.("card-select");
            onSelect(option);
          }}
        />
      ))}
    </div>
  );
};

const ChoiceCard = ({
  option,
  tone,
  theme,
  index,
  disabled,
  isSelected,
  onPick,
}: {
  option: ChoiceOption;
  tone: CardTone;
  theme?: string;
  index: number;
  disabled: boolean;
  isSelected: boolean;
  onPick: () => void;
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const art = choiceCardArt(option);
  const showImage = art.kind === "image" && !imgFailed;

  return (
    <m.button
      disabled={disabled}
      onClick={onPick}
      initial={{ opacity: 0, scale: 0.7, y: 24 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 22, delay: index * 0.07 }}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.92, rotate: index % 2 === 0 ? -1.5 : 1.5 }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border-2 bg-card shadow-lg text-left touch-target",
        isSelected ? "border-primary ring-2 ring-primary/20" : tone.border,
        disabled && "opacity-50 cursor-not-allowed",
      )}
    >
      <span className={cn("relative flex aspect-square w-full items-center justify-center", tone.tile)}>
        {showImage ? (
          <img
            src={art.src}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setImgFailed(true)}
          />
        ) : (
          <GameGlyph name={themeGlyphName(theme)} className="h-16 w-16 drop-shadow-sm" />
        )}
        {isSelected && (
          <span className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-4 w-4" />
          </span>
        )}
      </span>
      <span
        className={cn(
          "flex-1 w-full px-2.5 py-2 text-[13px] sm:text-sm font-semibold leading-snug break-keep text-foreground",
          tone.band,
        )}
      >
        {stripLeadingEmoji(option.display)}
      </span>
    </m.button>
  );
};
```

- [ ] **Step 2: 에셋 디렉토리 예약**

```bash
mkdir -p public/assets/choice-cards public/assets/scenes
touch public/assets/choice-cards/.gitkeep public/assets/scenes/.gitkeep
```

- [ ] **Step 3: StoryStudio 스왑**

`src/pages/StoryStudio.tsx` 수정 3곳:

(a) import 교체 (4행) + useSfx 추가:

```tsx
// 기존: import { ChoiceButtons } from "@/components/ChoiceButtons";
import { ChoiceCards } from "@/components/ChoiceCards";
import { useSfx } from "@/hooks/useSfx";
```

lucide import 줄에 `Bell, BellOff` 추가 (Volume2/VolumeX는 기존 TTS 토글 전용 — 채널별 아이콘 분리).

(b) 컴포넌트 본문, `const questionAudio = useQuestionAudio({…})` 위에 훅 추가:

```tsx
const sfx = useSfx();
```

(c) 선택지 렌더(~2142행) — `<ChoiceButtons options={…} disabled={…} onSelect={…} />`를 다음으로 교체 (onSelect 내용은 그대로):

```tsx
<ChoiceCards
  options={branchHintOptions}
  theme={storyTheme}
  disabled={isLoading}
  playSfx={sfx.play}
  onSelect={(option) =>
    handleSendMessage(option.value, {
      source: "hint",
      displayLabel: option.display,
    })
  }
/>
```

(d) 헤더 우측 버튼 그룹(~1985행, DEV 미리보기 버튼 앞)에 음소거 토글 추가:

```tsx
<Button
  variant="ghost"
  size="sm"
  onClick={sfx.toggleMuted}
  aria-label={sfx.muted ? "효과음 켜기" : "효과음 끄기"}
  aria-pressed={!sfx.muted}
  className={`h-9 w-9 p-0 rounded-xl ${sfx.muted ? "text-muted-foreground" : "text-primary bg-primary/5"}`}
>
  {sfx.muted ? <BellOff className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
</Button>
```

- [ ] **Step 4: DesignPreview 갱신 + ChoiceButtons 삭제**

`src/pages/DesignPreview.tsx`: `import { ChoiceButtons }` → `import { ChoiceCards } from "@/components/ChoiceCards";`, ChoiceButtons 섹션(98행 인근)을 다음으로 교체:

```tsx
<h2 className="font-sans text-2xl">ChoiceCards</h2>
<ChoiceCards
  theme="adventure"
  options={[
    { display: "🥾 신발 끈 꽉 묶고 출발!", value: "a", id: "adventure.play.0" }, // 에셋 없으면 compass 글리프 폴백, 라벨 이모지 strip
    { display: "앞으로 가볼래!", value: "b" }, // id 없음 → 글리프 폴백
  ]}
  onSelect={() => {}}
/>
<h2 className="font-sans text-2xl">GameGlyph</h2>
<div className="flex flex-wrap items-center gap-3">
  {GLYPH_NAMES.map((n) => (
    <div key={n} className="flex flex-col items-center gap-1">
      <GameGlyph name={n} className="h-8 w-8" />
      <span className="text-[10px] text-muted-foreground">{n}</span>
    </div>
  ))}
</div>
```

(DesignPreview 상단에 `import { GameGlyph } from "@/components/GameGlyph";`·`import { GLYPH_NAMES } from "@/lib/gameGlyphs";` 추가)

그 후:

```bash
grep -rn "ChoiceButtons" src/  # 남은 참조 0건 확인
git rm src/components/ChoiceButtons.tsx
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck && npm test`
Expected: 에러 0, 전체 테스트 PASS

Run: `grep -n "DesignPreview" src/App.tsx` → 표시된 라우트로 `npm run dev` 접속 → ChoiceCards 2장이 스프링 오버슛으로 등장(둘 다 compass 글리프 폴백, 라벨에 이모지 없음), GameGlyph 11종 렌더, 탭 시 스프링 스쿼시+미세 회전 확인

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(studio): 모션 스택(motion+canvas-confetti) 도입, 그림 선택지 카드 ChoiceCards — ChoiceButtons 대체, SFX 배선, 음소거 토글"
```

---

### Task 5: 선택 직후 마스코트 리액션

**Files:**
- Create: `src/lib/mascotReaction.ts`
- Create: `src/components/MascotReaction.tsx`
- Modify: `src/pages/StoryStudio.tsx` (state + onSelect 래핑 + 렌더)
- Test: `src/lib/mascotReaction.test.ts`

**Interfaces:**
- Consumes: Task 4의 ChoiceCards onSelect 지점 + MotionProvider(`m.*`)
- Produces (Task 6이 같은 onSelect 래퍼를 확장):
  - `type Reaction = { name: string; anim: Record<string, number[]>; particles: GlyphName[]; durationMs: number }` — anim은 `m.img`의 animate 키프레임 트랙(y/rotate/scale/scaleY…), 파티클은 GameGlyph SVG(이모지 금지)
  - `pickReaction(rand?: () => number): Reaction`
  - `MascotReaction({ reaction, imageUrl? })`

- [ ] **Step 1: Write the failing test**

`src/lib/mascotReaction.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { REACTIONS, pickReaction } from "./mascotReaction.ts";
import { GLYPH_NAMES } from "./gameGlyphs.ts";

test("REACTIONS: 3~4종(스펙 §3.3), duration 0.8~1.2초, 트랙은 제자리 복귀", () => {
  assert.ok(REACTIONS.length >= 3 && REACTIONS.length <= 4);
  for (const r of REACTIONS) {
    assert.ok(r.durationMs >= 800 && r.durationMs <= 1200, `${r.name} duration`);
    const tracks = Object.entries(r.anim);
    assert.ok(tracks.length >= 1, `${r.name} 트랙 존재`);
    for (const [prop, frames] of tracks) {
      assert.ok(Array.isArray(frames) && frames.length >= 3, `${r.name}.${prop} 키프레임 3+`);
      // 제자리 리액션 불변식: 시작≡끝 (rotate는 mod 360 — 잔여 트랜스폼 0, 레이아웃 안 흔듦)
      const first = frames[0];
      const last = frames[frames.length - 1];
      const ok = prop === "rotate"
        ? ((last - first) % 360 + 360) % 360 === 0
        : first === last;
      assert.ok(ok, `${r.name}.${prop} 복귀`);
    }
    assert.ok(r.particles.length >= 2);
    for (const p of r.particles) {
      assert.ok(GLYPH_NAMES.includes(p), `${r.name} 파티클 ${p}는 글리프여야 (이모지 금지)`);
    }
  }
});

test("pickReaction: rand 경계값 안전", () => {
  assert.equal(pickReaction(() => 0), REACTIONS[0]);
  assert.equal(pickReaction(() => 0.999), REACTIONS[REACTIONS.length - 1]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/mascotReaction.test.ts`
Expected: FAIL — `Cannot find module … mascotReaction.ts`

- [ ] **Step 3: Write implementation**

`src/lib/mascotReaction.ts`:

```ts
/**
 * [게임화 1단계] 선택 직후 마스코트 리액션 — 스펙 §3.3
 * 선택 → 다음 질문 도착 전 0.8~1.2초. m.img 키프레임 트랙(스프링 물리 세대).
 * 불변식: 모든 트랙 시작≡끝 (rotate는 mod 360 — 잔여 트랜스폼 없음, 레이아웃 안 흔듦).
 * 텍스트 리액션 추가 금지 — 다음 say[]가 선택을 받아줌 (대화 계약 보존).
 * 파티클은 GameGlyph SVG 이름 — 이모지 금지 (스펙 §2 2026-07-12).
 */
import type { GlyphName } from "./gameGlyphs";

export type Reaction = {
  name: string;
  /** m.img animate 키프레임 트랙 — y(px)/rotate(deg)/scale/scaleY */
  anim: Record<string, number[]>;
  particles: GlyphName[];
  durationMs: number;
};

export const REACTIONS: Reaction[] = [
  {
    name: "jump", // 점프 + squash&stretch
    anim: { y: [0, -30, 0, -14, 0], scaleY: [1, 1.08, 0.9, 1.05, 1] },
    particles: ["star", "sparkle", "star"],
    durationMs: 1000,
  },
  {
    name: "spin", // 빙글 한 바퀴 (CSS 세대엔 불가능했던 리액션)
    anim: { rotate: [0, -15, 375, 360, 360], scale: [1, 1.1, 1.1, 1.02, 1] },
    particles: ["swirl", "sparkle", "swirl"],
    durationMs: 1100,
  },
  {
    name: "heart", // 두근두근 펄스
    anim: { scale: [1, 1.18, 0.95, 1.12, 1] },
    particles: ["heart", "heart", "sparkle"],
    durationMs: 900,
  },
  {
    name: "wiggle", // 신나는 좌우 흔들기
    anim: { rotate: [0, -9, 9, -7, 7, 0] },
    particles: ["sparkle", "star", "sparkle"],
    durationMs: 850,
  },
];

export function pickReaction(rand: () => number = Math.random): Reaction {
  return REACTIONS[Math.min(REACTIONS.length - 1, Math.floor(rand() * REACTIONS.length))];
}
```

`src/components/MascotReaction.tsx`:

```tsx
/**
 * [게임화 1단계] 마스코트 리액션 오버레이 — 스펙 §3.3
 * 입력 영역 위 중앙에 0.8~1.2초 표시 (표시/해제는 StoryStudio가 durationMs 타이머로).
 * 마스코트 = 키프레임 트랙 재생, 파티클 = 글리프 SVG가 솟구치며 페이드 (전부 m.* — reducedMotion 자동 존중).
 */
import { m } from "motion/react";
import type { Reaction } from "@/lib/mascotReaction";
import { GameGlyph } from "@/components/GameGlyph";

interface MascotReactionProps {
  reaction: Reaction;
  /** 동반자 마스코트 초상 — 없으면 파티클만 */
  imageUrl?: string;
}

export const MascotReaction = ({ reaction, imageUrl }: MascotReactionProps) => {
  const sec = reaction.durationMs / 1000;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center" aria-hidden>
      <div className="relative">
        {imageUrl && (
          <m.img
            src={imageUrl}
            alt=""
            animate={reaction.anim}
            transition={{ duration: sec, ease: "easeInOut" }}
            className="h-20 w-20 rounded-full border-2 border-card object-cover shadow-lg"
          />
        )}
        {reaction.particles.map((p, i) => (
          <m.span
            key={i}
            initial={{ opacity: 0, y: 0, scale: 0.4, rotate: 0 }}
            animate={{
              opacity: [0, 1, 1, 0],
              y: -44 - i * 14,
              scale: [0.4, 1.2, 1, 0.9],
              rotate: i % 2 === 0 ? 24 : -24,
            }}
            transition={{ duration: sec, delay: i * 0.09, ease: "easeOut" }}
            className="absolute"
            style={{ top: "-6px", left: `${i * 36 - 24}px` }}
          >
            <GameGlyph name={p} className="h-6 w-6" />
          </m.span>
        ))}
      </div>
    </div>
  );
};
```

- [ ] **Step 4: StoryStudio 배선**

(a) import 추가:

```tsx
import { MascotReaction } from "@/components/MascotReaction";
import { pickReaction, type Reaction } from "@/lib/mascotReaction";
```

(b) state + 자동 해제 (다른 useState 블록 인근, ~430행):

```tsx
// [게임화 1단계] 선택 직후 마스코트 리액션 (스펙 §3.3)
const [reaction, setReaction] = useState<Reaction | null>(null);
useEffect(() => {
  if (!reaction) return;
  const t = setTimeout(() => setReaction(null), reaction.durationMs);
  return () => clearTimeout(t);
}, [reaction]);
```

(c) Task 4의 ChoiceCards onSelect를 래핑 (sprout+companion 가드):

```tsx
onSelect={(option) => {
  if (isSproutLevel && isCompanionChatEnabled()) {
    setReaction(pickReaction());
  }
  handleSendMessage(option.value, {
    source: "hint",
    displayLabel: option.display,
  });
}}
```

(d) 루트 div 닫기 직전(Input Area 아래)에 렌더:

```tsx
{reaction && <MascotReaction reaction={reaction} imageUrl={character?.imageUrl} />}
```

- [ ] **Step 5: Verify + Commit**

Run: `node --test src/lib/mascotReaction.test.ts && npm run typecheck && npm test`
Expected: 전부 PASS

수동: dev 서버에서 카드 탭 → 마스코트 점프(squash&stretch)/빙글/하트 랜덤 + 파티클 솟구침 ~1초 후 소멸

```bash
git add -A
git commit -m "feat(studio): 선택 직후 마스코트 리액션 — 스프링 키프레임 4종 랜덤 (점프·빙글·하트·흔들기)"
```

---

### Task 6: 장면 경계 인터스티셜 + 컨페티 버스트

**Files:**
- Create: `src/lib/sceneProgress.ts`, `src/lib/confettiColors.ts`
- Create: `src/components/SceneInterstitial.tsx`
- Modify: `src/pages/StoryStudio.tsx` (state + onSelect 래퍼 확장 + 렌더)
- Test: `src/lib/sceneProgress.test.ts`, `src/lib/confettiColors.test.ts`

**Interfaces:**
- Consumes: Task 3 `sfx.play`, Task 4 MotionProvider(`m.*`)+`canvas-confetti`, Task 5의 onSelect 래퍼
- Produces (Task 7이 조각 상태 파생에 같은 규칙 사용):
  - `completedSceneIndex(answeredQuestion: number): number | null` — q2/4/6/8/10 → 1~5 (스펙 §5 sceneIndex 1~5), 그 외 null
  - `postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial"` — 장면 완성 시 리액션 대신 인터스티셜 (연출 3초 중첩 방지)
  - `sceneBgSrc(theme: string, sceneIndex: number): string` — `/assets/scenes/{theme}-{i}.webp`
  - `fragmentMessage(sceneIndex: number): string` — "첫/두/세/네/다섯 번째 이야기 조각을 모았어!"
  - `tokenColorList(read: (name: string) => string): string[]` (순수 — 테스트 대상) / `confettiColors(): string[]` (DOM 래퍼) — 컨페티 색 = 토큰 런타임 참조, 새 hex 금지

- [ ] **Step 1: Write the failing test**

`src/lib/sceneProgress.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completedSceneIndex,
  postAnswerPresentation,
  sceneBgSrc,
  fragmentMessage,
} from "./sceneProgress.ts";

test("completedSceneIndex: 짝수 질문(2턴=장면 완성)만 1~5", () => {
  assert.equal(completedSceneIndex(2), 1);
  assert.equal(completedSceneIndex(4), 2);
  assert.equal(completedSceneIndex(10), 5);
  assert.equal(completedSceneIndex(1), null);
  assert.equal(completedSceneIndex(3), null);
  assert.equal(completedSceneIndex(0), null);
  assert.equal(completedSceneIndex(12), null); // 10문항 밖 방어
});

test("postAnswerPresentation: 장면 완성=인터스티셜, 그 외=리액션", () => {
  assert.equal(postAnswerPresentation(2), "interstitial");
  assert.equal(postAnswerPresentation(3), "reaction");
});

test("sceneBgSrc: 스펙 §5 파일 규약 {theme}-{sceneIndex}.webp", () => {
  assert.equal(sceneBgSrc("adventure", 3), "/assets/scenes/adventure-3.webp");
  assert.equal(sceneBgSrc("", 1), "/assets/scenes/adventure-1.webp"); // 테마 누락 방어
});

test("fragmentMessage: 한국어 서수", () => {
  assert.equal(fragmentMessage(1), "첫 번째 이야기 조각을 모았어!");
  assert.equal(fragmentMessage(5), "다섯 번째 이야기 조각을 모았어!");
});
```

`src/lib/confettiColors.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { tokenColorList } from "./confettiColors.ts";

test("tokenColorList: 토큰 HSL raw값 → hsl() 문자열, 누락 토큰은 스킵", () => {
  const vars: Record<string, string> = {
    "--sky": "205 65% 78%",
    "--lilac": "265 45% 78%",
    "--peach": "18 85% 72%",
    "--mint": "155 35% 68%",
    "--primary": "12 80% 60%",
  };
  const colors = tokenColorList((n) => vars[n] ?? "");
  assert.deepEqual(colors, [
    "hsl(205 65% 78%)",
    "hsl(265 45% 78%)",
    "hsl(18 85% 72%)",
    "hsl(155 35% 68%)",
    "hsl(12 80% 60%)",
  ]);
  // 토큰 하나가 없어도(테마 개편 등) 깨지지 않고 나머지로 동작
  assert.equal(tokenColorList((n) => (n === "--sky" ? "205 65% 78%" : "")).length, 1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/sceneProgress.test.ts`
Expected: FAIL — `Cannot find module … sceneProgress.ts`

- [ ] **Step 3: Write implementation**

`src/lib/sceneProgress.ts`:

```ts
/**
 * [게임화 1단계] 장면 진행 규칙 — 스펙 §3.4·§3.5
 * SCENES_SPROUT 계약: 10문항 = 5장면×2턴 → 짝수 질문 답변 = 장면 완성.
 */

/** 방금 답한 질문이 장면을 완성했으면 sceneIndex(1~5), 아니면 null */
export function completedSceneIndex(answeredQuestion: number): number | null {
  if (answeredQuestion < 2 || answeredQuestion > 10 || answeredQuestion % 2 !== 0) return null;
  return answeredQuestion / 2;
}

/** 풀스크린 인터스티셜은 피날레(5번째 장면)만 — 중간 장면은 리액션+수집음 (실플레이 피드백 2026-07-12) */
export function postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial" {
  return completedSceneIndex(answeredQuestion) === 5 ? "interstitial" : "reaction";
}

/** 스펙 §5 파일 규약: /assets/scenes/{theme}-{sceneIndex}.webp */
export function sceneBgSrc(theme: string, sceneIndex: number): string {
  return `/assets/scenes/${theme || "adventure"}-${sceneIndex}.webp`;
}

const ORDINALS = ["첫", "두", "세", "네", "다섯"] as const;

export function fragmentMessage(sceneIndex: number): string {
  return `${ORDINALS[sceneIndex - 1]} 번째 이야기 조각을 모았어!`;
}
```

`src/lib/confettiColors.ts`:

```ts
/**
 * [게임화 1단계] 컨페티 색 = 토큰 런타임 참조 — 새 hex 금지 (스펙 §6)
 * tokenColorList는 순수(테스트 대상), confettiColors가 DOM 래퍼.
 */

const TOKEN_NAMES = ["--sky", "--lilac", "--peach", "--mint", "--primary"];

export function tokenColorList(read: (name: string) => string): string[] {
  return TOKEN_NAMES.map((n) => read(n).trim())
    .filter(Boolean)
    .map((hsl) => `hsl(${hsl})`);
}

export function confettiColors(): string[] {
  const style = getComputedStyle(document.documentElement);
  return tokenColorList((n) => style.getPropertyValue(n));
}
```

`src/components/SceneInterstitial.tsx`:

```tsx
/**
 * [게임화 1단계] 장면 경계 인터스티셜 — 스펙 §3.4
 * 장면 완성 시 풀스크린 1.8초(스펙 1.5~2초), 탭 즉시 스킵.
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지(없으면 그라데이션만 — 폴백 성립).
 * 입장 시 컨페티 버스트(토큰 색) + 메시지 카드 스프링 팝. 장식은 글리프 SVG (이모지 금지).
 */
import { useEffect, useState } from "react";
import { m } from "motion/react";
import confetti from "canvas-confetti";
import { sceneBgSrc, fragmentMessage } from "@/lib/sceneProgress";
import { confettiColors } from "@/lib/confettiColors";
import { GameGlyph } from "@/components/GameGlyph";

interface SceneInterstitialProps {
  theme: string;
  sceneIndex: number; // 1~5
  onDone: () => void;
  durationMs?: number;
}

export const SceneInterstitial = ({
  theme,
  sceneIndex,
  onDone,
  durationMs = 1800,
}: SceneInterstitialProps) => {
  const [bgFailed, setBgFailed] = useState(false);

  useEffect(() => {
    try {
      confetti({
        particleCount: 90,
        spread: 75,
        startVelocity: 38,
        origin: { y: 0.55 },
        colors: confettiColors(),
        disableForReducedMotion: true,
      });
    } catch {
      /* 파티클은 가산점 */
    }
    const t = setTimeout(onDone, durationMs);
    return () => clearTimeout(t);
    // onDone은 마운트 시점 값으로 고정 — 재무장 방지
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <m.button
      type="button"
      onClick={onDone}
      aria-label="계속하기"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4"
      style={{ background: "linear-gradient(180deg, hsl(var(--stage-top)), hsl(var(--stage-bottom)))" }}
    >
      {!bgFailed && (
        <img
          src={sceneBgSrc(theme, sceneIndex)}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setBgFailed(true)}
        />
      )}
      <m.span
        initial={{ scale: 0.5, y: 30 }}
        animate={{ scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 380, damping: 16 }}
        className="relative flex items-center gap-2.5 rounded-2xl bg-card/90 px-6 py-4 text-xl font-bold text-foreground shadow-lg"
      >
        <GameGlyph name="piece" className="h-7 w-7" />
        {fragmentMessage(sceneIndex)}
      </m.span>
      <span className="relative text-sm text-foreground/70">탭하면 계속</span>
    </m.button>
  );
};
```

- [ ] **Step 4: StoryStudio 배선**

(a) import 추가:

```tsx
import { SceneInterstitial } from "@/components/SceneInterstitial";
import { completedSceneIndex, postAnswerPresentation } from "@/lib/sceneProgress";
```

(b) state 추가 (reaction state 옆):

```tsx
// [게임화 1단계] 장면 경계 인터스티셜 (스펙 §3.4)
const [interstitialScene, setInterstitialScene] = useState<number | null>(null);
```

(c) Task 5의 onSelect 래퍼를 확장 — 최종형:

```tsx
onSelect={(option) => {
  if (isSproutLevel && isCompanionChatEnabled()) {
    if (postAnswerPresentation(currentQuestion) === "interstitial") {
      setInterstitialScene(completedSceneIndex(currentQuestion));
      sfx.play("scene-complete");
    } else {
      setReaction(pickReaction());
      if (completedSceneIndex(currentQuestion) !== null) {
        window.setTimeout(() => sfx.play("fragment-collect"), 200); // 중간 장면 완성 — 풀스크린 없이 수집음만
      }
    }
  }
  handleSendMessage(option.value, {
    source: "hint",
    displayLabel: option.display,
  });
}}
```

(d) 렌더 (MascotReaction 옆):

```tsx
{interstitialScene !== null && (
  <SceneInterstitial
    theme={storyTheme || "adventure"}
    sceneIndex={interstitialScene}
    onDone={() => {
      sfx.play("fragment-collect");
      setInterstitialScene(null);
    }}
  />
)}
```

- [ ] **Step 5: Verify + Commit**

Run: `node --test src/lib/sceneProgress.test.ts src/lib/confettiColors.test.ts && npm run typecheck && npm test`
Expected: 전부 PASS

수동: q2 답변 → 풀스크린 인터스티셜 + 컨페티 버스트(토큰 색) + 메시지 카드 스프링 팝, 1.8초(탭 스킵 가능) → 채팅 복귀. **Q4 답변 시 인터스티셜 후 미리보기 티저가 정상 노출되는지 필수 확인** (결제 게이트 경로 — 절대룰 #6)

```bash
git add -A
git commit -m "feat(studio): 장면 경계 인터스티셜 — 컨페티 버스트·스프링 팝, 탭 스킵"
```

---

### Task 6.5: 글리프 컨페티 — `shapeFromPath` (2026-07-12 lane 판정 채택)

**Files:**
- Modify: `src/lib/gameGlyphs.ts` (path 문자열 단일소스화), `src/components/GameGlyph.tsx` (같은 상수 소비)
- Create: `src/lib/confettiShapes.ts`
- Modify: `src/components/SceneInterstitial.tsx` (confetti 호출에 `shapes`)
- Test: `src/lib/gameGlyphs.test.ts` 확장

**Interfaces:**
- Produces: `GLYPH_PATHS: { star, heart, piece }` (SVG path d 문자열 — GameGlyph와 컨페티가 공유하는 단일소스), `glyphConfettiShapes(): confetti.Shape[] | undefined` (모듈 레벨 1회 캐시, 미지원 환경 try/catch → undefined = canvas-confetti 기본 shape 폴백)

- [ ] **Step 1: gameGlyphs.ts에 path 단일소스 추가 + 테스트**

`src/lib/gameGlyphs.ts`에 추가 (star/heart/piece의 d 문자열은 GameGlyph.tsx SHAPES의 것을 그대로 이동):

```ts
/** 컨페티 파티클로도 쓰는 글리프 path 단일소스 — GameGlyph.tsx SHAPES와 공유 */
export const GLYPH_PATHS = {
  star: "M12 2.5l2.6 5.6 6.1.7-4.5 4.2 1.2 6-5.4-3-5.4 3 1.2-6-4.5-4.2 6.1-.7z",
  heart:
    "M12 20.5S3.5 15 3.5 8.9C3.5 5.9 5.9 4 8.2 4c1.6 0 3 .8 3.8 2.1C12.8 4.8 14.2 4 15.8 4c2.3 0 4.7 1.9 4.7 4.9C20.5 15 12 20.5 12 20.5z",
  piece: "M6 3h12a1.5 1.5 0 0 1 1.5 1.5V21l-7.5-4-7.5 4V4.5A1.5 1.5 0 0 1 6 3z",
} as const;
```

`src/components/GameGlyph.tsx`: star/heart/piece의 `<path d="...">`를 `<path d={GLYPH_PATHS.star} ...>` 형태로 교체(import 추가) — 시각 결과 무변경.

`src/lib/gameGlyphs.test.ts`에 테스트 추가:

```ts
test("GLYPH_PATHS: 컨페티 공유 path — 3종, 유효 SVG path 형태", () => {
  const keys = Object.keys(GLYPH_PATHS);
  assert.deepEqual(keys.sort(), ["heart", "piece", "star"]);
  for (const d of Object.values(GLYPH_PATHS)) {
    assert.ok(d.startsWith("M") && d.length > 10, "path는 M으로 시작");
  }
});
```

- [ ] **Step 2: confettiShapes.ts**

```ts
/**
 * [게임화 1단계] 글리프 컨페티 — 기본 사각 조각 대신 별·하트·이야기조각이 터진다 (lane 판정 2026-07-12)
 * shapeFromPath는 Path2D 의존 — 미지원(구형 브라우저/테스트 환경) try/catch → undefined = 기본 shape 폴백.
 * 모듈 레벨 1회 캐시 (호출마다 Path2D 생성 방지).
 */
import confetti from "canvas-confetti";
import { GLYPH_PATHS } from "./gameGlyphs";

let cached: confetti.Shape[] | null | undefined;

export function glyphConfettiShapes(): confetti.Shape[] | undefined {
  if (cached !== undefined) return cached ?? undefined;
  try {
    cached = Object.values(GLYPH_PATHS).map((path) => confetti.shapeFromPath({ path }));
  } catch {
    cached = null; // 미지원 → 기본 shape
  }
  return cached ?? undefined;
}
```

- [ ] **Step 3: SceneInterstitial 호출에 shapes 추가**

confetti 호출 객체에 `shapes: glyphConfettiShapes(),` 한 줄 추가 (import 포함). `colors`·`disableForReducedMotion` 유지. `scalar: 1.4`도 추가 — path 파티클은 기본 크기가 작게 렌더되므로 한 단계 키움.

- [ ] **Step 4: Verify + Commit**

Run: `node --test src/lib/gameGlyphs.test.ts && npm run typecheck && npm run build && npm test`
Expected: 전부 PASS (confettiShapes는 DOM 의존이라 node 테스트 없음 — typecheck+build 게이트)

```bash
git add -A
git commit -m "feat(studio): 글리프 컨페티 — 별·하트·이야기조각 파티클 (shapeFromPath, 기본 shape 폴백)"
```

---

### Task 7: 진행 표시 — 이야기 조각 5개 (`StoryFragments`)

**Files:**
- Create: `src/lib/storyFragments.ts`
- Create: `src/components/ui/StoryFragments.tsx`
- Modify: `src/pages/StoryStudio.tsx` (헤더 진행 표시 ~1962·1974행)
- Modify: `src/pages/DesignPreview.tsx` (쇼케이스 1줄 추가)
- Test: `src/lib/storyFragments.test.ts`

**Interfaces:**
- Consumes: Task 6과 동일한 장면 규칙 (scene = ceil(q/2))
- Produces: `StoryFragments({ currentQuestion, className? })`, `fragmentStates(currentQuestion: number): ("done"|"current"|"upcoming")[]`
- **주의**: `ProgressStars`는 삭제하지 않음 — `StoryDetailsCard`·`BookCreationCard`(3단계 진행)가 계속 사용. StoryStudio 헤더만 스왑, 가드 밖(Strong/OFF)은 기존 표시 유지 (절대룰 #5)

- [ ] **Step 1: Write the failing test**

`src/lib/storyFragments.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { fragmentStates, TOTAL_FRAGMENTS } from "./storyFragments.ts";

test("fragmentStates: q1~2=1장면 진행 중", () => {
  assert.deepEqual(fragmentStates(1), ["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  assert.deepEqual(fragmentStates(2), ["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
});

test("fragmentStates: q3=1장면 완료·2장면 진행 (인터스티셜 후 조각이 박힘)", () => {
  assert.deepEqual(fragmentStates(3), ["done", "current", "upcoming", "upcoming", "upcoming"]);
});

test("fragmentStates: q10=4개 완료·5장면 진행", () => {
  assert.deepEqual(fragmentStates(10), ["done", "done", "done", "done", "current"]);
});

test("fragmentStates: 범위 밖 방어 (0, 11+)", () => {
  assert.equal(fragmentStates(0)[0], "current");
  assert.equal(fragmentStates(15).filter((s) => s === "done").length, 4);
  assert.equal(TOTAL_FRAGMENTS, 5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test src/lib/storyFragments.test.ts`
Expected: FAIL — `Cannot find module … storyFragments.ts`

- [ ] **Step 3: Write implementation**

`src/lib/storyFragments.ts`:

```ts
/**
 * [게임화 1단계] 이야기 조각 5개 진행 상태 — 스펙 §3.5 (별 10개 → 조각 5개)
 * scene = ceil(q/2). currentQuestion은 답변 후 다음 질문 도착 시 증가하므로
 * q3 진입 시점에 1번 조각이 done — 인터스티셜 연출과 타이밍 일치.
 */

export type FragmentState = "done" | "current" | "upcoming";

export const TOTAL_FRAGMENTS = 5;

export function fragmentStates(currentQuestion: number): FragmentState[] {
  const currentScene = Math.min(TOTAL_FRAGMENTS, Math.max(1, Math.ceil(currentQuestion / 2)));
  return Array.from({ length: TOTAL_FRAGMENTS }, (_, i) => {
    const scene = i + 1;
    if (scene < currentScene) return "done";
    if (scene === currentScene) return "current";
    return "upcoming";
  });
}
```

`src/components/ui/StoryFragments.tsx` (책갈피 글리프 SVG — 토큰 그라데이션, done 전환 시 스프링 오버슛으로 박힘):

```tsx
/**
 * [게임화 1단계] 이야기 조각 진행 표시 — 스펙 §3.5
 * 조각 = GameGlyph piece(토큰 그라데이션 SVG — 이모지·clip-path 아님).
 * done 전환 시 스프링 오버슛(날아와 박히는 연출), current는 twinkle 글로우.
 */
import { m } from "motion/react";
import { cn } from "@/lib/utils";
import { fragmentStates, TOTAL_FRAGMENTS } from "@/lib/storyFragments";
import { GameGlyph } from "@/components/GameGlyph";

interface StoryFragmentsProps {
  currentQuestion: number;
  className?: string;
}

export const StoryFragments = ({ currentQuestion, className }: StoryFragmentsProps) => {
  const states = fragmentStates(currentQuestion);
  const done = states.filter((s) => s === "done").length;
  return (
    <div
      className={cn("flex items-center gap-1.5", className)}
      role="progressbar"
      aria-valuenow={done}
      aria-valuemin={0}
      aria-valuemax={TOTAL_FRAGMENTS}
      aria-label={`이야기 조각 ${done}/${TOTAL_FRAGMENTS}`}
    >
      {states.map((state, i) => (
        <m.span
          key={i}
          initial={false}
          animate={state === "done" ? { scale: [1.6, 1], rotate: [8, 0] } : { scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 18 }}
          className={cn(
            "inline-block h-4 w-3.5",
            state === "current" &&
              "[filter:drop-shadow(0_0_5px_hsl(12_80%_60%/0.8))] animate-twinkle motion-reduce:animate-none",
            state === "upcoming" && "opacity-25 saturate-0",
          )}
          aria-hidden
        >
          <GameGlyph name="piece" className="h-full w-full" />
        </m.span>
      ))}
    </div>
  );
};
```

- [ ] **Step 4: StoryStudio 헤더 스왑**

import 추가: `import { StoryFragments } from "@/components/ui/StoryFragments";`

(a) 모바일 블록(~1962행) — `<Progress value={…} …/>`를 가드 분기로 교체 (질문 n/10 라벨은 유지):

```tsx
{isSproutLevel && isCompanionChatEnabled() ? (
  <StoryFragments currentQuestion={currentQuestion} className="justify-center" />
) : (
  <Progress
    value={questionProgressPercent}
    className="h-1.5 bg-muted/40 [&>div]:bg-gradient-to-r [&>div]:from-primary [&>div]:to-peach [&>div]:transition-all [&>div]:duration-300"
    aria-label={`질문 ${currentQuestion}/${totalQuestions}`}
  />
)}
```

(b) 데스크톱 블록(~1974행) — `<ProgressStars total={totalQuestions} …/>`를 같은 가드로 교체:

```tsx
{isSproutLevel && isCompanionChatEnabled() ? (
  <StoryFragments currentQuestion={currentQuestion} className="justify-center" />
) : (
  <ProgressStars
    total={totalQuestions}
    current={currentQuestion}
    className="justify-center flex-wrap gap-1"
  />
)}
```

(c) `src/pages/DesignPreview.tsx`에 import 추가 후, `<ProgressStars total={5} current={3} />` 아래 한 줄 추가:

```tsx
import { StoryFragments } from "@/components/ui/StoryFragments";
// …
<StoryFragments currentQuestion={5} />
```

- [ ] **Step 5: Verify + Commit**

Run: `node --test src/lib/storyFragments.test.ts && npm run typecheck && npm test`
Expected: 전부 PASS

수동: sprout 플로우에서 헤더에 조각 5개(현재 조각 twinkle), q3 진입 시 1번 조각 채워짐. **Strong/OFF 경로에서 기존 별·바 유지 확인** (절대룰 #5)

```bash
git add -A
git commit -m "feat(studio): 진행 표시 이야기 조각 5개 — sprout+companion 한정, 기존 별은 유지"
```

---

### Task 8: SFX 에셋 큐레이션 (CC0)

**Files:**
- Create: `public/sfx/card-appear.mp3`, `card-select-1.mp3`, `card-select-2.mp3`, `card-select-3.mp3`, `scene-complete.mp3`, `fragment-collect.mp3`, `page-flip.mp3`
- Create: `public/sfx/LICENSE.md`

**Interfaces:**
- Consumes: Task 3의 `SFX_VARIANTS` 경로 계약 — 파일명이 정확히 일치해야 함

- [ ] **Step 1: CC0 팩 다운로드**

Kenney(전부 CC0): 브라우저 또는 curl로 https://kenney.nl/assets/interface-sounds 와 https://kenney.nl/assets/casual-game-sounds 다운로드 → `/private/tmp/claude-501/-Users-jueunlee/*/scratchpad/sfx-raw/`에 압축 해제. (직링크가 바뀌었으면 kenney.nl에서 "Interface Sounds"·"Casual Game Sounds" 검색 — 페이지에 CC0 명시 확인.)

- [ ] **Step 2: 큐별 선별 (기준: 탭 계열 ≤0.5초 타악기형·팡파레 ≤2초 — TTS 내레이션 위에 깔리지 않게)**

| 큐 | 성격 | 후보 (팩 내 파일명 예) |
|---|---|---|
| card-appear | 짧은 휙/뾰롱 | interface `open_001` / `swipe_001` |
| card-select-1~3 | 밝은 클릭/뿅 3종 | interface `click_001`·`confirmation_001`, casual `jingle_short` |
| scene-complete | 팡파레 ≤2초 | casual `jingles_complete_01` 계열 |
| fragment-collect | 반짝 수집음 | casual `collect_coin` / `powerup` 계열 |
| page-flip | 종이 넘김 (2단계 예약) | casual/interface 중 스와이프·페이퍼 계열 |

각 후보를 `afplay <파일>`로 들어보고 선정.

- [ ] **Step 3: mp3 변환·배치 (Kenney는 ogg — iOS Safari는 ogg 미재생)**

```bash
which ffmpeg || brew install ffmpeg
# 선정한 각 파일에 대해:
ffmpeg -i <선정.ogg> -codec:a libmp3lame -qscale:a 4 public/sfx/<큐이름>.mp3
```

- [ ] **Step 4: LICENSE.md 작성**

`public/sfx/LICENSE.md`:

```markdown
# SFX 라이선스

이 디렉토리의 효과음은 전부 [Kenney](https://kenney.nl) CC0 (퍼블릭 도메인) 에셋에서 선별·mp3 변환했다.
- 출처 팩: Interface Sounds, Casual Game Sounds (https://kenney.nl/assets)
- 라이선스: CC0 1.0 Universal — 표기 의무 없음 (자발적 크레딧)
- 변환: ogg → mp3 (libmp3lame q4)
```

- [ ] **Step 5: Verify + Commit**

```bash
ls -la public/sfx/   # 7개 mp3 + LICENSE.md, 각 ≤100KB 권장
du -sh public/sfx/   # 총 ≤500KB
```

수동: dev 서버에서 카드 등장·선택·q2 완성 팡파레 재생 확인, 헤더 음소거 토글 시 전부 무음 + localStorage `lt-sfx-muted=1` 확인

```bash
git add public/sfx/
git commit -m "feat(studio): SFX 에셋 — Kenney CC0 큐레이션 7종 + 라이선스 표기"
```

---

### Task 9: DESIGN.md 갱신 + 전체 검증 + PR

**Files:**
- Modify: `docs/DESIGN.md` (§7.5·§7.6 교체, §7에 신규 항목 추가, §8.2 갱신)

**Interfaces:**
- Consumes: Task 1~8 전부 완료 상태

- [ ] **Step 1: DESIGN.md §7.5 교체** (기존 ChoiceButton 항목 — sage 드리프트도 이 교체로 해소)

150행 인근 `### 7.5 ChoiceButton **[추가]** (선택형 분기)` 블록 전체를 다음으로 교체:

```markdown
### 7.5 ChoiceCards **[교체]** (그림 선택지 카드 — 게임화 1단계)
`src/components/ChoiceCards.tsx` — 2열 그리드 카드. 카드 크롬은 CSS(이미지에 굽지 않음):
- 바탕 `bg-card rounded-2xl shadow-lg border-2`, 일러스트 영역 정방형, 하단 라벨 띠.
- 테마 톤(테두리·띠·타일) = 동화적 팔레트 고정 매핑: adventure=`sky` · magic=`lilac` · friendship/family=`peach` · growth/nature=`mint` (`src/lib/cardTone.ts`). 라벨 텍스트는 `text-foreground`(선두 이모지 strip).
- 일러스트: `/assets/choice-cards/{optionId}.webp` → 없으면 테마 글리프 SVG(§7.11 GameGlyph) 대형 표시 — 절대 깨지지 않는 폴백(`src/lib/choiceCardArt.ts`). 이모지 시각 요소 금지.
- 등장 = 스프링 오버슛(`m.button`, stiffness 420) + stagger 70ms + 등장 SFX, 탭 = 스프링 스쿼시 `whileTap scale .92` + 선택 SFX 3종 랜덤(피치 변주).
```

- [ ] **Step 2: §7.6 ProgressStars 항목에 한 줄 추가** (교체 아님 — 3단계 진행에서 계속 사용):

`### 7.6 ProgressStars` 블록 용도 줄을 다음으로 수정:

```markdown
- 용도: 캐릭터 3단계(1·2·3), 플립북(쪽수). AI 대화(sprout·companion)는 §7.8 StoryFragments로 대체 — Strong/OFF 경로만 별 유지.
```

- [ ] **Step 3: §7.7 뒤에 신규 항목 3개 추가**

```markdown
### 7.8 StoryFragments **[추가]** (이야기 조각 진행 — 게임화 1단계)
`src/components/ui/StoryFragments.tsx` — 조각 5개(5장면) = §7.11 GameGlyph `piece`(토큰 그라데이션 SVG). done=스프링 오버슛으로 박힘(`m.span` scale 1.6→1), current=twinkle+drop-shadow 글로우, upcoming=`opacity-25 saturate-0`.

### 7.9 SceneInterstitial **[추가]** (장면 경계 — 게임화 1단계)
`src/components/SceneInterstitial.tsx` — 장면 완성(2문항)마다 풀스크린 1.8초, 탭 스킵. 배경 `--stage-top→--stage-bottom` 그라데이션 + `/assets/scenes/{theme}-{i}.webp`(없으면 그라데이션만). 입장 시 `canvas-confetti` 버스트(색=토큰 런타임 참조 `src/lib/confettiColors.ts`, `disableForReducedMotion`) + 메시지 카드 스프링 팝(stiffness 380) + 팡파레 SFX.

### 7.10 MascotReaction **[추가]** (선택 직후 리액션 — 게임화 1단계)
`src/components/MascotReaction.tsx` — 선택 직후 0.8~1.2초, 마스코트 초상 키프레임 트랙(점프 squash&stretch·빙글·하트·흔들기 랜덤, 제자리 복귀 불변식) + 글리프 파티클 솟구침. 텍스트 리액션 금지(다음 say[]가 받아줌). SFX·햅틱은 `useSfx`(localStorage `lt-sfx-muted`)를 따름.

### 7.11 GameGlyph **[추가]** (게임 글리프 SVG 세트 — 이모지 대체)
`src/components/GameGlyph.tsx` + `src/lib/gameGlyphs.ts` — 파티클(star/heart/sparkle/swirl)·진행 조각(piece)·테마 폴백(compass/wand/bond/home/sprout/leaf) 11종. 색은 토큰 그라데이션만(`hsl(var(--sky))` 등 — 새 hex 금지). **게임화 화면에서 이모지는 시각 요소로 사용 금지** — 선택지 display의 선두 이모지는 라벨에서 strip.
```

- [ ] **Step 4: §8.2 갱신** (184~188행 블록을 교체):

```markdown
### 8.2 AI 대화 — StoryStudio
레퍼런스: `Little Tale - AI Chat (kid-friendly)` + 게임화 1단계 스펙(`docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md`).
- 마스코트 + "이야기 친구" 라벨. 읽어주기 · 타이핑 인디케이터.
- 선택지 = 그림 카드 2열(§7.5 ChoiceCards) — 자유 입력 없음(D2). 이모지 시각 요소 금지(§7.11).
- 선택 직후 마스코트 리액션(§7.10) + SFX(피치 변주)·햅틱, 장면 완성(2문항)마다 인터스티셜(§7.9, 컨페티).
- 진행 = 이야기 조각 5개(§7.8, sprout·companion). 헤더에 효과음 음소거 토글(부모용).
```

이어서 §6(모션 언어) 헤딩 바로 아래에 승격 배너 추가:

```markdown
> **[승격 — 게임화 1단계]** StoryStudio 인터뷰 화면의 모션은 스프링 물리가 1급: `motion`(LazyMotion `domAnimation` strict + `m.*`만, 루트 `MotionConfig reducedMotion="user"`) + `canvas-confetti`(호출마다 `disableForReducedMotion`, 색=토큰 런타임 참조 `src/lib/confettiColors.ts`). 아래 CSS keyframes는 정적·주변 UI용 보조. 색 규율(토큰만·새 hex 금지)은 모든 수단에 동일.
```

- [ ] **Step 5: docs-lint + 전체 게이트**

Run: `npm run docs-lint && npm run typecheck && npm test`
Expected: 전부 PASS·에러 0

- [ ] **Step 6: 수동 테스트 시나리오 (스펙 §7 — 전부 통과해야 완료)**

`npm run dev` 후:
1. **결제 게이트 경로**: 새 스토리 → 카드 탭으로 10문항 완주 → Q4 티저 → 미리보기 → 결제 게이트 도달 (인터스티셜 5회·컨페티·탭 스킵 동작 포함)
2. **음소거 완주**: 헤더 음소거 → SFX 0건·TTS(읽어주기)는 유지 → 완주
3. **에셋 미존재 폴백**: `/assets/choice-cards` 빈 상태(현 기본)에서 전 카드 테마 글리프 폴백 렌더 — 화면 어디에도 이모지 시각 요소 없음
4. **Strong/OFF 경로**: 기존 별·바·버튼 동작 회귀 없음 (절대룰 #5)
5. **모션 감소**: OS 모션 감소 설정 켜고 완주 — 스프링·컨페티 비활성에도 플로우 성립

- [ ] **Step 7: Reviewer 에이전트 → 커밋 → PR**

reviewer 에이전트에 DoD 채점 요청 (CLAUDE.md DoD 기준). 통과 후:

```bash
git add docs/DESIGN.md
git commit -m "docs(design): 게임화 1단계 컴포넌트 스펙 — ChoiceCards·StoryFragments·SceneInterstitial·MascotReaction"
git push -u origin feat/interview-game-presentation
gh pr create --base main --title "feat: 인터뷰 게임화 1단계 — 살아나는 채팅" --body "스펙: docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md §3

- 모션 스택: motion(LazyMotion strict+m.*) 스프링 물리 + canvas-confetti (reducedMotion 존중)
- 게임 글리프 SVG 11종(GameGlyph) — 이모지 시각 요소 전면 대체, 토큰 그라데이션
- 그림 선택지 카드(ChoiceCards) — CSS 크롬 + 테마 글리프 폴백(에셋 0장 출시 가능), 스프링 등장/스쿼시
- SFX 시스템(useSfx) — CC0 7종 + 피치 변주 + 햅틱, 부모용 음소거 토글, 소리 비의존
- 선택 직후 마스코트 리액션 — 스프링 키프레임 4종(점프·빙글·하트·흔들기) + 글리프 파티클
- 장면 경계 인터스티셜 — 컨페티 버스트 + 스프링 팝, 탭 스킵
- 진행 = 이야기 조각 5개 (sprout·companion 한정, Strong/OFF는 기존 유지)

로직·데이터 계약 무변경 (질문 10개·팔레트 280·게이트 상수·TTS 시퀀서·Edge 응답 형식).
머지 후: 아이 1명 실플레이 체크포인트 → 2단계 범위 조정."
```

PR 링크를 사용자에게 제시 (머지는 사람이).

---

## 병행 워크스트림 (이 플랜 범위 밖 — 별도 세션)

스펙 §5의 에셋 생성은 코드와 독립적으로 진행 (전량 완성은 출시 게이트 아님):
- 스타일 마스터 1~3장 확정 → 280장 카드 배치 생성 → 페어 시트 육안 검수
- 장면 배경 30장 (6테마×5장면)
- 파일명이 이 플랜의 경로 계약(`{optionId}.webp` · `{theme}-{sceneIndex}.webp`)과 일치하면 코드 수정 없이 폴백→이미지 자동 전환
- 권장: 에셋 세션에서 **커버리지 체크 스크립트** 1개 — `PALETTES_V2`의 280개 id 전수 vs `public/assets/choice-cards/*.webp` 대조 → 누락·고아 파일 리포트 (진행률 추적 + 파일명 오타 즉시 검출. 코드 폴백이 있으므로 게이트는 아님)
