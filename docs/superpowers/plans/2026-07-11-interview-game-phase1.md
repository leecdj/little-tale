# 인터뷰 게임화 1단계 "살아나는 채팅" Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 10문항 인터뷰의 로직·데이터 계약은 그대로 두고 프레젠테이션만 교체 — 그림 선택지 카드·SFX·마스코트 리액션·장면 인터스티셜·이야기 조각 수집.

**Architecture:** 순수 로직은 `src/lib/*.ts`(node --test로 TDD), 표현은 신규 컴포넌트(`ChoiceCards`·`MascotReaction`·`SceneInterstitial`·`StoryFragments`), 배선은 `StoryStudio.tsx`의 최소 수정(선택 핸들러 래핑 + 헤더 스왑). 에셋은 전부 폴백 보장 — 이미지 없으면 이모지 카드, SFX 실패는 무음 통과.

**Tech Stack:** Vite + React 18 + TypeScript, Tailwind(토큰만), node --test, 기존 keyframes(pop/bob/twinkle/celebrate/wiggle/float/confetti-fall)만 사용.

**스펙:** `docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md` (§3 1단계가 이 플랜의 범위)

## Global Constraints

- 브랜치: `feat/interview-game-presentation` (이미 존재 — 여기에 커밋 누적, PR base는 main)
- **새 hex·새 keyframe 발명 금지** — 색은 토큰(`--card/--sky/--lilac/--peach/--mint/--stage-top/--stage-bottom`), 모션은 기존 keyframes만 (스펙 §6)
- typecheck는 **반드시 `npm run typecheck`** (tsc -p tsconfig.app.json — CI 동일). `tsc -p tsconfig.json` 금지
- 테스트는 `npm test` (node --test, `*.test.ts`). **vitest 금지(hang)**. 테스트 import는 `./모듈.ts` 확장자 포함 (기존 관례: `src/lib/choiceOptions.test.ts` 참조)
- pre-commit이 `npm test`를 돌림 — 커밋마다 테스트 통과 상태 유지
- Edge Function·서버 계약 무변경 (스펙 §1 불변 계약). `PREVIEW_AFTER_QUESTION` 등 게이트 상수 무변경
- **소리는 가산점, 의존 아님** — 오디오 전부 실패해도 플로우 성립 (스펙 §3.2)
- **이모지 폴백 항상 성립** — 에셋 0장 상태로도 출시 가능 (스펙 §3.1·§5)
- 절대룰 #5(Sprout/Strong)·#6(Free/유료) — 신규 연출은 `isSproutLevel && isCompanionChatEnabled()` 가드, OFF/Strong 경로는 기존 동작 유지 확인
- 280장 카드 일러스트·30장 장면 배경 생성은 **이 플랜 범위 밖** (스펙 §5 병행 에셋 워크스트림). 이 플랜은 코드+SFX만 — 카드/배경은 폴백으로 출시 가능
- 커밋 컨벤션: `feat(studio): …` / `docs: …` 형식, 메시지는 한국어

---

### Task 1: 카드 아트 해석 — `choiceCardArt`

**Files:**
- Create: `src/lib/choiceCardArt.ts`
- Test: `src/lib/choiceCardArt.test.ts`

**Interfaces:**
- Consumes: `ChoiceOption`(`src/lib/choiceOptions.ts` — `{ display: string; value: string; id?: string }`)
- Produces (Task 4가 사용):
  - `type CardArt = { kind: "image"; src: string; emoji: string } | { kind: "emoji"; emoji: string }`
  - `choiceCardArt(option: { id?: string; display: string }): CardArt`
  - `firstEmoji(display: string): string | null`
  - `stripLeadingEmoji(display: string): string`
  - `FALLBACK_GLYPH = "✨"`

- [ ] **Step 1: Write the failing test**

`src/lib/choiceCardArt.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceCardArt, firstEmoji, stripLeadingEmoji, FALLBACK_GLYPH } from "./choiceCardArt.ts";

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

test("choiceCardArt: id 있으면 image kind + webp 경로 + 이모지(에러 폴백용)", () => {
  const art = choiceCardArt({ id: "adventure.goal.0", display: "🗺️ 지도를 따라가 볼래!" });
  assert.deepEqual(art, {
    kind: "image",
    src: "/assets/choice-cards/adventure.goal.0.webp",
    emoji: "🗺️",
  });
});

test("choiceCardArt: id 없으면 emoji kind (레거시 string[] 경로)", () => {
  assert.deepEqual(choiceCardArt({ display: "🎒 배낭 메고 씩씩하게 출발!" }), {
    kind: "emoji",
    emoji: "🎒",
  });
});

test("choiceCardArt: 이모지 없는 display → FALLBACK_GLYPH — 절대 깨지지 않음", () => {
  assert.deepEqual(choiceCardArt({ display: "앞으로 가볼래!" }), {
    kind: "emoji",
    emoji: FALLBACK_GLYPH,
  });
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
 * option.id → /assets/choice-cards/{id}.webp, 폴백 = display 첫 이모지 색상 카드.
 * 카드 크롬(배경·테두리·라벨 띠)은 이미지에 굽지 않고 ChoiceCards가 CSS로 렌더.
 */

export const FALLBACK_GLYPH = "✨";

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

export type CardArt =
  | { kind: "image"; src: string; emoji: string }
  | { kind: "emoji"; emoji: string };

export function choiceCardArt(option: { id?: string; display: string }): CardArt {
  const emoji = firstEmoji(option.display) ?? FALLBACK_GLYPH;
  if (option.id) {
    return { kind: "image", src: `/assets/choice-cards/${option.id}.webp`, emoji };
  }
  return { kind: "emoji", emoji };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/lib/choiceCardArt.test.ts`
Expected: PASS (8 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/choiceCardArt.ts src/lib/choiceCardArt.test.ts
git commit -m "feat(studio): 선택지 카드 아트 해석 — id→webp 매핑 + 이모지 폴백"
```

---

### Task 2: 테마 → 카드 크롬 톤 매핑 — `cardTone`

**Files:**
- Create: `src/lib/cardTone.ts`
- Test: `src/lib/cardTone.test.ts`

**Interfaces:**
- Produces (Task 4가 사용):
  - `type CardTone = { border: string; band: string; tile: string }` — Tailwind 클래스 문자열 (JIT를 위해 전부 정적 리터럴)
  - `cardTone(theme?: string): CardTone`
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

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test src/lib/cardTone.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/cardTone.ts src/lib/cardTone.test.ts
git commit -m "feat(studio): 테마→카드 크롬 톤 매핑 (동화적 팔레트 4색)"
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
  - `readSfxMuted(storage: Pick<Storage, "getItem">): boolean` / `writeSfxMuted(storage: Pick<Storage, "setItem">, muted: boolean): void`
  - 훅: `useSfx(): { play: (cue: SfxCue) => void; muted: boolean; toggleMuted: () => void }`
- 오디오 언락: 별도 처리 불필요 — SFX는 전부 탭(제스처) 시점 재생이고, `unlockAudioOnGesture`는 HomePage/StoryStudio에서 이미 호출됨

- [ ] **Step 1: Write the failing test**

`src/lib/sfxCore.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { SFX_VARIANTS, pickSfxSrc, readSfxMuted, writeSfxMuted } from "./sfxCore.ts";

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
import { pickSfxSrc, readSfxMuted, writeSfxMuted, type SfxCue } from "@/lib/sfxCore";

export function useSfx() {
  const [muted, setMuted] = useState(() => readSfxMuted(localStorage));

  const play = useCallback((cue: SfxCue) => {
    if (readSfxMuted(localStorage)) return;
    try {
      const audio = new Audio(pickSfxSrc(cue));
      audio.volume = 0.55;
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

### Task 4: `ChoiceCards` 컴포넌트 + StoryStudio 스왑 + 음소거 토글

**Files:**
- Create: `src/components/ChoiceCards.tsx`
- Create: `public/assets/choice-cards/.gitkeep`, `public/assets/scenes/.gitkeep`
- Modify: `src/pages/StoryStudio.tsx` (import·선택지 렌더 ~2142행·헤더 ~1985행)
- Modify: `src/pages/DesignPreview.tsx` (ChoiceButtons 섹션 → ChoiceCards)
- Delete: `src/components/ChoiceButtons.tsx`

**Interfaces:**
- Consumes: Task 1 `choiceCardArt`/`stripLeadingEmoji`, Task 2 `cardTone`, Task 3 `useSfx`/`SfxCue`, 기존 `ChoiceOption`
- Produces: `ChoiceCards({ options, onSelect, theme?, disabled?, selectedValue?, playSfx? })` — `onSelect(option: ChoiceOption)` 시그니처는 기존 ChoiceButtons와 동일 (Task 5·6이 이 onSelect를 래핑)

- [ ] **Step 1: 컴포넌트 작성**

`src/components/ChoiceCards.tsx`:

```tsx
/**
 * [게임화 1단계] 그림 선택지 카드 — ChoiceButtons 대체 (스펙 §3.1)
 * 카드 크롬(배경·테두리·라벨 띠)은 CSS, 일러스트는 /assets/choice-cards/{id}.webp.
 * 에셋 없음/로드 실패 → display 첫 이모지 색상 카드. 절대 깨지지 않음.
 */
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChoiceOption } from "@/lib/choiceOptions";
import { choiceCardArt, stripLeadingEmoji } from "@/lib/choiceCardArt";
import { cardTone, type CardTone } from "@/lib/cardTone";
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
  index,
  disabled,
  isSelected,
  onPick,
}: {
  option: ChoiceOption;
  tone: CardTone;
  index: number;
  disabled: boolean;
  isSelected: boolean;
  onPick: () => void;
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const art = choiceCardArt(option);
  const showImage = art.kind === "image" && !imgFailed;

  return (
    <button
      disabled={disabled}
      onClick={onPick}
      style={{ animationDelay: `${index * 70}ms` }}
      className={cn(
        "relative flex flex-col overflow-hidden rounded-2xl border-2 bg-card shadow-lg text-left transition-all duration-150 touch-target animate-pop",
        "hover:-translate-y-0.5 active:scale-[.96]",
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
          <span className="text-5xl" aria-hidden>
            {art.emoji}
          </span>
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
    </button>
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

lucide import 줄에 `Volume2, VolumeX` 추가.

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
  className="h-9 w-9 p-0 rounded-xl"
>
  {sfx.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
</Button>
```

- [ ] **Step 4: DesignPreview 갱신 + ChoiceButtons 삭제**

`src/pages/DesignPreview.tsx`: `import { ChoiceButtons }` → `import { ChoiceCards } from "@/components/ChoiceCards";`, ChoiceButtons 섹션(98행 인근)을 다음으로 교체:

```tsx
<h2 className="font-sans text-2xl">ChoiceCards</h2>
<ChoiceCards
  theme="adventure"
  options={[
    { display: "🥾 신발 끈 꽉 묶고 출발!", value: "a", id: "adventure.play.0" },
    { display: "앞으로 가볼래!", value: "b" }, // 이모지 없음 → ✨ 폴백
  ]}
  onSelect={() => {}}
/>
```

그 후:

```bash
grep -rn "ChoiceButtons" src/  # 남은 참조 0건 확인
git rm src/components/ChoiceButtons.tsx
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck && npm test`
Expected: 에러 0, 전체 테스트 PASS

Run: `grep -n "DesignPreview" src/App.tsx` → 표시된 라우트로 `npm run dev` 접속 → ChoiceCards 2장 렌더(1장 이모지 폴백 ✨), 탭 시 스쿼시 확인

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat(studio): 그림 선택지 카드 ChoiceCards — ChoiceButtons 대체, SFX 배선, 음소거 토글"
```

---

### Task 5: 선택 직후 마스코트 리액션

**Files:**
- Create: `src/lib/mascotReaction.ts`
- Create: `src/components/MascotReaction.tsx`
- Modify: `src/pages/StoryStudio.tsx` (state + onSelect 래핑 + 렌더)
- Test: `src/lib/mascotReaction.test.ts`

**Interfaces:**
- Consumes: Task 4의 ChoiceCards onSelect 지점
- Produces (Task 6이 같은 onSelect 래퍼를 확장):
  - `type Reaction = { name: string; animationClass: string; particles: string[]; durationMs: number }`
  - `pickReaction(rand?: () => number): Reaction`
  - `MascotReaction({ reaction, imageUrl? })`

- [ ] **Step 1: Write the failing test**

`src/lib/mascotReaction.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { REACTIONS, pickReaction } from "./mascotReaction.ts";

test("REACTIONS: 3~4종(스펙 §3.3), duration 0.8~1.2초, 기존 keyframe 클래스만", () => {
  assert.ok(REACTIONS.length >= 3 && REACTIONS.length <= 4);
  const allowed = new Set(["animate-celebrate", "animate-wiggle", "animate-float"]);
  for (const r of REACTIONS) {
    assert.ok(r.durationMs >= 800 && r.durationMs <= 1200, `${r.name} duration`);
    assert.ok(allowed.has(r.animationClass), `${r.name} 기존 keyframe만 (새 keyframe 발명 금지)`);
    assert.ok(r.particles.length >= 2);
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
 * 선택 → 다음 질문 도착 전 0.8~1.2초. 기존 keyframe(celebrate/wiggle/float)만 — 새 keyframe 금지.
 * 텍스트 리액션 추가 금지 — 다음 say[]가 선택을 받아줌 (대화 계약 보존).
 */

export type Reaction = {
  name: string;
  animationClass: string;
  particles: string[];
  durationMs: number;
};

export const REACTIONS: Reaction[] = [
  { name: "jump", animationClass: "animate-celebrate", particles: ["🎉", "⭐", "🎉"], durationMs: 1000 },
  { name: "wiggle", animationClass: "animate-wiggle", particles: ["💖", "✨", "💖"], durationMs: 900 },
  { name: "float", animationClass: "animate-float", particles: ["✨", "⭐", "✨"], durationMs: 1200 },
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
 */
import { cn } from "@/lib/utils";
import type { Reaction } from "@/lib/mascotReaction";

interface MascotReactionProps {
  reaction: Reaction;
  /** 동반자 마스코트 초상 — 없으면 파티클만 */
  imageUrl?: string;
}

export const MascotReaction = ({ reaction, imageUrl }: MascotReactionProps) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-36 z-40 flex justify-center" aria-hidden>
    <div className="relative">
      {imageUrl && (
        <img
          src={imageUrl}
          alt=""
          className={cn(
            "h-20 w-20 rounded-full border-2 border-card object-cover shadow-lg",
            reaction.animationClass,
          )}
        />
      )}
      {reaction.particles.map((p, i) => (
        <span
          key={i}
          className="absolute animate-twinkle text-2xl"
          style={{ top: `${-10 - i * 8}px`, left: `${i * 36 - 24}px`, animationDelay: `${i * 120}ms` }}
        >
          {p}
        </span>
      ))}
    </div>
  </div>
);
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

수동: dev 서버에서 카드 탭 → 마스코트 점프/파티클 ~1초 표시 후 소멸

```bash
git add -A
git commit -m "feat(studio): 선택 직후 마스코트 리액션 — 기존 keyframe 3종 랜덤"
```

---

### Task 6: 장면 경계 인터스티셜

**Files:**
- Create: `src/lib/sceneProgress.ts`
- Create: `src/components/SceneInterstitial.tsx`
- Modify: `src/pages/StoryStudio.tsx` (state + onSelect 래퍼 확장 + 렌더)
- Test: `src/lib/sceneProgress.test.ts`

**Interfaces:**
- Consumes: Task 3 `sfx.play`, Task 5의 onSelect 래퍼
- Produces (Task 7이 조각 상태 파생에 같은 규칙 사용):
  - `completedSceneIndex(answeredQuestion: number): number | null` — q2/4/6/8/10 → 1~5 (스펙 §5 sceneIndex 1~5), 그 외 null
  - `postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial"` — 장면 완성 시 리액션 대신 인터스티셜 (연출 3초 중첩 방지)
  - `sceneBgSrc(theme: string, sceneIndex: number): string` — `/assets/scenes/{theme}-{i}.webp`
  - `fragmentMessage(sceneIndex: number): string` — "첫/두/세/네/다섯 번째 이야기 조각을 모았어!"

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

/** 장면 완성 시 리액션 대신 인터스티셜 — 연출 중첩(리액션+인터스티셜 3초) 방지 */
export function postAnswerPresentation(answeredQuestion: number): "reaction" | "interstitial" {
  return completedSceneIndex(answeredQuestion) !== null ? "interstitial" : "reaction";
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

`src/components/SceneInterstitial.tsx`:

```tsx
/**
 * [게임화 1단계] 장면 경계 인터스티셜 — 스펙 §3.4
 * 장면 완성 시 풀스크린 1.8초(스펙 1.5~2초), 탭 즉시 스킵.
 * 배경 = --stage-top/bottom 그라데이션 + 장면 이미지(없으면 그라데이션만 — 폴백 성립).
 */
import { useEffect, useState } from "react";
import { sceneBgSrc, fragmentMessage } from "@/lib/sceneProgress";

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
    const t = setTimeout(onDone, durationMs);
    return () => clearTimeout(t);
    // onDone은 마운트 시점 값으로 고정 — 재무장 방지
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <button
      type="button"
      onClick={onDone}
      aria-label="계속하기"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 animate-pop"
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
      <span className="relative rounded-2xl bg-card/90 px-6 py-4 text-xl font-bold text-foreground shadow-lg">
        ✨ {fragmentMessage(sceneIndex)}
      </span>
      <span className="relative text-sm text-foreground/70">탭하면 계속</span>
    </button>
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

Run: `node --test src/lib/sceneProgress.test.ts && npm run typecheck && npm test`
Expected: 전부 PASS

수동: q2 답변 → 풀스크린 "첫 번째 이야기 조각을 모았어!" 1.8초(탭 스킵 가능) → 채팅 복귀. **Q4 답변 시 인터스티셜 후 미리보기 티저가 정상 노출되는지 필수 확인** (결제 게이트 경로 — 절대룰 #6)

```bash
git add -A
git commit -m "feat(studio): 장면 경계 인터스티셜 — 2턴마다 조각 수집 연출, 탭 스킵"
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

`src/components/ui/StoryFragments.tsx` (ProgressStars의 시각 문법 미러 — 색·twinkle·drop-shadow 동일):

```tsx
/**
 * [게임화 1단계] 이야기 조각 진행 표시 — 스펙 §3.5
 * done 전환 시 animate-pop(날아와 박히는 연출 축약) + current는 twinkle.
 */
import { cn } from "@/lib/utils";
import { fragmentStates, TOTAL_FRAGMENTS } from "@/lib/storyFragments";

interface StoryFragmentsProps {
  currentQuestion: number;
  className?: string;
}

/** 책갈피 조각 모양 (clip-path — DESIGN.md §7.6 별과 같은 임시 기법) */
const PIECE_CLIP = "polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)";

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
        <span
          key={i}
          className={cn(
            "inline-block h-4 w-3.5 transition-colors",
            state === "done" && "bg-primary animate-pop",
            state === "current" &&
              "bg-primary/60 [filter:drop-shadow(0_0_5px_hsl(12_80%_60%/0.8))] animate-twinkle",
            state === "upcoming" && "bg-primary/25",
          )}
          style={{ clipPath: PIECE_CLIP, WebkitClipPath: PIECE_CLIP }}
          aria-hidden
        />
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
- 테마 톤(테두리·띠·타일) = 동화적 팔레트 고정 매핑: adventure=`sky` · magic=`lilac` · friendship/family=`peach` · growth/nature=`mint` (`src/lib/cardTone.ts`). 라벨 텍스트는 `text-foreground`.
- 일러스트: `/assets/choice-cards/{optionId}.webp` → 없으면 display 첫 이모지 대형 표시(절대 깨지지 않는 폴백, `src/lib/choiceCardArt.ts`).
- 등장 `pop` + stagger 70ms + 등장 SFX, 탭 `active:scale-[.96]` + 선택 SFX 3종 랜덤.
```

- [ ] **Step 2: §7.6 ProgressStars 항목에 한 줄 추가** (교체 아님 — 3단계 진행에서 계속 사용):

`### 7.6 ProgressStars` 블록 용도 줄을 다음으로 수정:

```markdown
- 용도: 캐릭터 3단계(1·2·3), 플립북(쪽수). AI 대화(sprout·companion)는 §7.8 StoryFragments로 대체 — Strong/OFF 경로만 별 유지.
```

- [ ] **Step 3: §7.7 뒤에 신규 항목 3개 추가**

```markdown
### 7.8 StoryFragments **[추가]** (이야기 조각 진행 — 게임화 1단계)
`src/components/ui/StoryFragments.tsx` — 조각 5개(5장면), 별 트레일과 같은 시각 문법: done=`bg-primary`+`pop`, current=`bg-primary/60`+twinkle+drop-shadow, upcoming=`bg-primary/25`. clip-path 책갈피 조각(아이콘 확정 전 임시 — §7.6과 동일 기법).

### 7.9 SceneInterstitial **[추가]** (장면 경계 — 게임화 1단계)
`src/components/SceneInterstitial.tsx` — 장면 완성(2문항)마다 풀스크린 1.8초, 탭 스킵. 배경 `--stage-top→--stage-bottom` 그라데이션 + `/assets/scenes/{theme}-{i}.webp`(없으면 그라데이션만). 메시지 카드 `bg-card/90 rounded-2xl shadow-lg`. 등장 `pop` + 팡파레 SFX.

### 7.10 MascotReaction **[추가]** (선택 직후 리액션 — 게임화 1단계)
`src/components/MascotReaction.tsx` — 선택 직후 0.8~1.2초, 마스코트 초상 + 기존 keyframe(celebrate/wiggle/float) 랜덤 + 이모지 파티클(twinkle). 텍스트 리액션 금지(다음 say[]가 받아줌). SFX·모든 연출은 부모 음소거 토글(`useSfx`, localStorage `lt-sfx-muted`)을 따름.
```

- [ ] **Step 4: §8.2 갱신** (184~188행 블록을 교체):

```markdown
### 8.2 AI 대화 — StoryStudio
레퍼런스: `Little Tale - AI Chat (kid-friendly)` + 게임화 1단계 스펙(`docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md`).
- 마스코트 + "이야기 친구" 라벨. 읽어주기 · 타이핑 인디케이터.
- 선택지 = 그림 카드 2열(§7.5 ChoiceCards) — 자유 입력 없음(D2).
- 선택 직후 마스코트 리액션(§7.10) + SFX, 장면 완성(2문항)마다 인터스티셜(§7.9).
- 진행 = 이야기 조각 5개(§7.8, sprout·companion). 헤더에 효과음 음소거 토글(부모용).
```

- [ ] **Step 5: docs-lint + 전체 게이트**

Run: `npm run docs-lint && npm run typecheck && npm test`
Expected: 전부 PASS·에러 0

- [ ] **Step 6: 수동 테스트 시나리오 (스펙 §7 — 전부 통과해야 완료)**

`npm run dev` 후:
1. **결제 게이트 경로**: 새 스토리 → 카드 탭으로 10문항 완주 → Q4 티저 → 미리보기 → 결제 게이트 도달 (인터스티셜 5회 표시·탭 스킵 동작 포함)
2. **음소거 완주**: 헤더 음소거 → SFX 0건·TTS(읽어주기)는 유지 → 완주
3. **에셋 미존재 폴백**: `/assets/choice-cards` 빈 상태(현 기본)에서 전 카드 이모지 폴백 렌더
4. **Strong/OFF 경로**: 기존 별·바·버튼 동작 회귀 없음 (절대룰 #5)

- [ ] **Step 7: Reviewer 에이전트 → 커밋 → PR**

reviewer 에이전트에 DoD 채점 요청 (CLAUDE.md DoD 기준). 통과 후:

```bash
git add docs/DESIGN.md
git commit -m "docs(design): 게임화 1단계 컴포넌트 스펙 — ChoiceCards·StoryFragments·SceneInterstitial·MascotReaction"
git push -u origin feat/interview-game-presentation
gh pr create --base main --title "feat: 인터뷰 게임화 1단계 — 살아나는 채팅" --body "스펙: docs/superpowers/specs/2026-07-11-interview-game-presentation-design.md §3

- 그림 선택지 카드(ChoiceCards) — CSS 크롬 + 이모지 폴백(에셋 0장 출시 가능)
- SFX 시스템(useSfx) — CC0 7종, 부모용 음소거 토글, 소리 비의존
- 선택 직후 마스코트 리액션 — 기존 keyframe 3종
- 장면 경계 인터스티셜 — 2문항마다 조각 수집 연출, 탭 스킵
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
