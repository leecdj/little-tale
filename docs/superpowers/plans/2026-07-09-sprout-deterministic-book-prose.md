# sprout 책 산문 결정론화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** sprout 책 20장의 최종 산문(`storyText`)을 `companionBook.ts`가 결정론 조립해 방출하고, 프론트가 있으면 LLM을 건너뛰게 하여 프리뷰 크램핑을 없애고 완전 결정론(LLM 0콜)으로 수렴한다.

**Architecture:** `buildAuthoredBookOutputs`가 각 페이지에 `storyText`(존댓말 최종 산문, 팔레트 슬롯 치환)를 추가 방출 → `chat-summary-titles`가 `outline20`째로 실어 보냄(무변경) → `PreviewStory`/`StoryStudio`가 **범위(포그라운드/백그라운드) 단위로** `storyText`가 있으면 그대로 렌더(LLM·repair 스킵), 없으면 기존 LLM 폴백. 이미지 프롬프트는 beat에서 연출지시를 벗겨 파생.

**Tech Stack:** Deno(edge, `companionBook.ts`) + Vite/React/TS(프론트) + `node --test`(테스트, vitest 금지 — 이 환경서 hang).

## Global Constraints

- **테스트 러너:** `node --test`. 타입체크: `npm run typecheck`(= `tsc -p tsconfig.app.json`, CI 동일). `tsconfig.json` 직접 금지.
- **절대룰 #5:** sprout 전용 변경. strong 경로·`renderAuthoredTurn`(챗) 불변 유지.
- **절대룰 #6:** 프리뷰(무료 1-2)·본문(유료 3-20) 양쪽 검증.
- **절대룰 #7:** `pipeline/`·`storybook/` 임의 변경 금지(본 작업은 `prompts/companionBook.ts`·`lib/previewAsync.ts`·페이지 컴포넌트).
- **절대룰 #3:** `companionBook.ts`·`chat-summary-titles` 수정 시 `supabase functions deploy chat-summary-titles`(머지 후, 브랜치에서 배포 금지).
- **register:** 모든 `storyText` 문장은 **존댓말 종결**(반말 0). 규칙 자동변환 금지 — 저작.
- **누수 금지:** `storyText`에 `{`(미치환 토큰)·괄호 연출지시·메타라벨("첫 번째 위기") 0.
- **결정론:** 동일 입력 → 동일 `storyText`(byte-동일). `Date.now()`/랜덤 사용 금지.
- **커밋:** 각 태스크 끝 커밋. 브랜치 `feat/sprout-deterministic-prose`.

---

## Phase A — 메커니즘 (코드, TDD)

### Task 1: `sceneFromBeat` — beat에서 이미지 씬 파생 헬퍼

결정론 페이지는 LLM의 `sceneDescription`이 없으므로 beat에서 연출지시·메타라벨을 벗긴 깨끗한 씬을 imagePrompt로 쓴다.

**Files:**
- Modify: `src/lib/previewAsync.ts`
- Test: `src/lib/previewAsync.test.ts`

**Interfaces:**
- Produces: `sceneFromBeat(beat: string): string` — 괄호 `(...)`와 `"…위기: "`·"첫 번째 위기:" 류 메타라벨을 제거하고 공백 정리한 문자열.

- [ ] **Step 1: 실패 테스트 작성**

`src/lib/previewAsync.test.ts` 하단에 추가:

```ts
import { sceneFromBeat } from "./previewAsync.ts";

test("sceneFromBeat: 괄호 연출지시 제거", () => {
  assert.equal(
    sceneFromBeat("별이가 커다란 풍선을 꺼냈어요! (위기를 넘긴 뒤 \"휴, 다행이야\")"),
    "별이가 커다란 풍선을 꺼냈어요!",
  );
});

test("sceneFromBeat: 메타라벨 제거", () => {
  assert.equal(
    sceneFromBeat("현관문 소리가 났어요. 첫 번째 위기: 누군가 현관문을 열고 들어옴"),
    "현관문 소리가 났어요.",
  );
});

test("sceneFromBeat: 깨끗한 문장은 그대로", () => {
  assert.equal(sceneFromBeat("포근한 거실에 아침 햇살이 내려앉았어요."), "포근한 거실에 아침 햇살이 내려앉았어요.");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/previewAsync.test.ts`
Expected: FAIL — `sceneFromBeat is not a function`

- [ ] **Step 3: 최소 구현**

`src/lib/previewAsync.ts`에 추가:

```ts
/** 결정론 페이지의 이미지 씬 — beat에서 괄호 연출지시·"…위기:" 메타라벨을 벗겨 깨끗한 씬만 남긴다. */
export function sceneFromBeat(beat: string): string {
  return (beat ?? "")
    .replace(/\([^)]*\)/g, "")            // (연출지시) 제거
    .replace(/(첫 번째|두 번째)\s*위기:.*$/g, "") // 메타라벨 이하 제거
    .replace(/\s+/g, " ")
    .trim();
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/previewAsync.test.ts`
Expected: PASS (기존 테스트 포함 전부)

- [ ] **Step 5: 커밋**

```bash
git add src/lib/previewAsync.ts src/lib/previewAsync.test.ts
git commit -m "feat(preview): sceneFromBeat — beat에서 이미지 씬 파생 헬퍼"
```

---

### Task 2: `authoredPagesInRange` — 범위 내 전 페이지 저작 시 StoryPageRow[] 반환

포그라운드/백그라운드 범위가 **전부** `storyText`를 가지면 그 범위를 결정론으로 렌더한다. 하나라도 없으면 `null`(→ LLM 폴백).

**Files:**
- Modify: `src/lib/previewAsync.ts`
- Test: `src/lib/previewAsync.test.ts`

**Interfaces:**
- Consumes: `sceneFromBeat` (Task 1), `PageRange`.
- Produces:
  `type OutlineRow = { page: number; beat?: string; storyText?: string }`
  `authoredPagesInRange(outline20: OutlineRow[], range: PageRange): Array<{ number: number; content: string; imagePrompt?: string; imageUrl: undefined; isGeneratingImage: false }> | null`
  — 범위 `[range.start..range.end]`의 모든 페이지가 비어있지 않은 `storyText`를 가지면 StoryPageRow[] 반환(오름차순), 아니면 `null`.

- [ ] **Step 1: 실패 테스트 작성**

```ts
import { authoredPagesInRange } from "./previewAsync.ts";

const rows = (pages: Array<{ page: number; storyText?: string; beat?: string }>) => pages;

test("authoredPagesInRange: 범위 전부 저작 → StoryPageRow[]", () => {
  const o = rows([
    { page: 1, storyText: "첫 장이에요.", beat: "무대 (도입)" },
    { page: 2, storyText: "둘째 장이에요.", beat: "놀이" },
    { page: 3, storyText: "셋째 장이에요.", beat: "발견" },
  ]);
  const got = authoredPagesInRange(o, { start: 1, end: 2 });
  assert.equal(got?.length, 2);
  assert.deepEqual(got?.[0], { number: 1, content: "첫 장이에요.", imagePrompt: "무대", imageUrl: undefined, isGeneratingImage: false });
});

test("authoredPagesInRange: 범위 중 하나라도 미저작 → null", () => {
  const o = rows([
    { page: 1, storyText: "첫 장이에요." },
    { page: 2, storyText: "" },       // 빈 문자열 = 미저작
    { page: 3 },                       // storyText 없음
  ]);
  assert.equal(authoredPagesInRange(o, { start: 1, end: 2 }), null);
  assert.equal(authoredPagesInRange(o, { start: 2, end: 3 }), null);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test src/lib/previewAsync.test.ts`
Expected: FAIL — `authoredPagesInRange is not a function`

- [ ] **Step 3: 최소 구현**

```ts
interface OutlineRow { page: number; beat?: string; storyText?: string }

/** 범위 전 페이지가 storyText를 가지면 결정론 StoryPageRow[] 반환, 아니면 null(LLM 폴백). */
export function authoredPagesInRange(
  outline20: OutlineRow[],
  range: PageRange,
): Array<{ number: number; content: string; imagePrompt?: string; imageUrl: undefined; isGeneratingImage: false }> | null {
  const byPage = new Map((outline20 ?? []).map((r) => [r.page, r]));
  const out = [];
  for (let n = range.start; n <= range.end; n++) {
    const r = byPage.get(n);
    const text = (r?.storyText ?? "").trim();
    if (!text) return null; // 하나라도 미저작 → 폴백
    out.push({ number: n, content: text, imagePrompt: sceneFromBeat(r?.beat ?? "") || undefined, imageUrl: undefined as undefined, isGeneratingImage: false as const });
  }
  return out;
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test src/lib/previewAsync.test.ts`
Expected: PASS

- [ ] **Step 5: 커밋**

```bash
git add src/lib/previewAsync.ts src/lib/previewAsync.test.ts
git commit -m "feat(preview): authoredPagesInRange — 범위 결정론 렌더 판정"
```

---

### Task 3: `companionBook.ts` — `storyText` 방출 (메커니즘 + 첫 저작 시드)

`rawBeats`와 병렬로 `rawProse: (string|null)[]`를 두고, 저작된 페이지만 `outline20[i].storyText = sub(rawProse[i])`로 방출한다. 이 태스크는 메커니즘 + family 경로의 **p1 한 장**만 시드 저작(테스트용). 나머지는 Phase B.

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionBook.ts`
- Test: `supabase/functions/_shared/prompts/companionBook.test.ts`

**Interfaces:**
- Produces: `outline20[i].storyText?: string` — 존댓말 최종 산문(팔레트 슬롯·`{주인공}` 치환 완료). 미저작이면 필드 부재.

- [ ] **Step 1: 실패 테스트 작성** — `companionBook.test.ts`에 추가:

```ts
test("storyText: 저작된 페이지는 존댓말 산문 방출 + {주인공} 치환, 미저작은 부재", () => {
  const out = buildAuthoredBookOutputs({ theme: "family", variationSeed: 0, allAnswers: [], heroName: "별이" });
  const p1 = out.outline20.find((o: any) => o.page === 1);
  assert.ok(p1.storyText && p1.storyText.length > 0, "p1 storyText 존재");
  assert.ok(!p1.storyText.includes("{"), "미치환 토큰 없음");
  assert.ok(p1.storyText.includes("별이"), "{주인공} → 별이 치환");
  assert.ok(/(요|죠|지요|어요|예요)[.!?"']*\s*$/.test(p1.storyText.trim().split(/(?<=[.!?])\s+/).pop()!), "존댓말 종결");
  // 아직 저작 안 한 페이지(예: 20)는 storyText 부재
  const p20 = out.outline20.find((o: any) => o.page === 20);
  assert.equal(p20.storyText, undefined, "미저작 페이지는 storyText 부재");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/companionBook.test.ts`
Expected: FAIL — p1.storyText undefined

- [ ] **Step 3: 최소 구현** — `companionBook.ts`의 `buildAuthoredBookOutputs`에서 `beats` 계산 직후, `outline20` map 전에 삽입:

```ts
  // ── 결정론 최종 산문(storyText) — rawBeats 병렬. null=미저작(→소비자 LLM 폴백). ──
  // 존댓말 저작, 팔레트 슬롯 유지, 연출지시/메타라벨 없음. Phase B에서 페이지·테마별로 채운다.
  // 인덱스 = page-1. sub()로 {주인공}·이름 치환은 방출 시 일괄 적용.
  const rawProse: Array<string | null> = new Array(STORYBOOK_TOTAL_PAGES).fill(null);
  if (theme === "family") {
    // [시드 저작] p1 도입 — 무대+주인공만(미래 플롯 유출 0). 배경 슬롯 유지.
    rawProse[0] = `옛날 아주 먼 옛날, 밝고 씩씩한 {주인공:이가} 살고 있었어요. ${state.background}에 포근한 기운이 가득했지요. {주인공:이는} 설레는 마음으로 하루를 열었어요.`;
  }
```

그리고 `outline20` map의 row 객체에 `storyText` 추가:

```ts
    return {
      page, phase, beat: sub(beat), emotion: EMOTIONS[i],
      storyAct: ACT_BY_PHASE[phase], tensionLevel: TENSION[i],
      visualMood: page <= 3 ? "setup" : page <= 13 ? "rising" : page <= 17 ? "climax" : "resolution",
      nextPageHook: page % 2 === 0 && page < 20,
      pageRole: roles[i], causalLink: CAUSAL[i],
      ...(rawProse[i] ? { storyText: sub(rawProse[i]!) } : {}),
    };
```

> 참고: `state.background`·`{주인공:…}` 토큰은 기존 `sub()`/josa 규칙을 그대로 탄다. `sub`은 `subNameTokens(s, hero, hero)`.

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/prompts/companionBook.test.ts`
Expected: PASS (기존 테스트 포함)

- [ ] **Step 5: 타입체크 + 커밋**

Run: `npm run typecheck` → 클린
```bash
git add supabase/functions/_shared/prompts/companionBook.ts supabase/functions/_shared/prompts/companionBook.test.ts
git commit -m "feat(book): outline20.storyText 결정론 방출 메커니즘 + family p1 시드"
```

---

### Task 4: `PreviewStory` — 범위 단위 storyText 우선, 없으면 LLM 폴백

포그라운드/백그라운드 각각 `authoredPagesInRange`로 결정론 렌더를 시도하고, `null`이면 기존 LLM 경로(`callGenerateStoryPages`/`runBackgroundText`).

**Files:**
- Modify: `src/pages/PreviewStory.tsx` (`generateTextPagesAsync`, `runBackgroundText`)

**Interfaces:**
- Consumes: `authoredPagesInRange`, `foregroundRange`, `backgroundRange` (previewAsync.ts).

- [ ] **Step 1: import 추가** — `@/lib/previewAsync` import 블록에 `authoredPagesInRange` 추가.

- [ ] **Step 2: 포그라운드 결정론 분기** — `generateTextPagesAsync`의 포그라운드 `try` 안, `callGenerateStoryPages` 호출을 감싼다:

```ts
      setPreviewTextGen("foreground");
      const outline20 = Array.isArray((base as { outline20?: unknown }).outline20)
        ? (base as { outline20: Array<{ page: number; beat?: string; storyText?: string }> }).outline20
        : [];
      const fgAuthored = authoredPagesInRange(outline20, foregroundRange(FREE_PREVIEW_PAGES));
      const fg = fgAuthored ?? await callGenerateStoryPages(base, foregroundRange(FREE_PREVIEW_PAGES));
      if (!isMountedRef.current) return;
```

(이후 `setStoryPages(fg)` 등 기존 로직 그대로.)

- [ ] **Step 3: 백그라운드 결정론 분기** — `runBackgroundText`의 promise 본문에서 `callGenerateStoryPages` 호출을 감싼다:

```ts
      const outline20 = Array.isArray((base as { outline20?: unknown }).outline20)
        ? (base as { outline20: Array<{ page: number; beat?: string; storyText?: string }> }).outline20
        : [];
      const bg = authoredPagesInRange(outline20, backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT))
        ?? await callGenerateStoryPages(base, backgroundRange(FREE_PREVIEW_PAGES, STORYBOOK_PAGE_COUNT), toPriorPages(fg));
```

> `base`는 `runBackgroundText`가 이미 `JSON.parse(rawBase)`로 갖는다. `fg`는 `storyPagesRef.current.filter(p => p.number <= FREE_PREVIEW_PAGES)`.

- [ ] **Step 4: 검증 — 타입체크 + 빌드 + 실앱 확인**

Run: `npm run typecheck` → 클린
Run: `npm test` → 604+ 통과
Run: `npx vite build` → 성공
수동: p1만 저작된 상태이므로 포그라운드는 여전히 LLM(2장 다 저작돼야 결정론). 회귀 없음 확인.

- [ ] **Step 5: 커밋**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "feat(preview): 범위 단위 storyText 우선 렌더, 없으면 LLM 폴백"
```

---

### Task 5: `StoryStudio` 레거시 경로 — 동일 storyText 우선

async flow OFF(레거시)에서 StoryStudio가 전체책을 생성하는 `:1803` 호출도 outline20에 storyText가 전부 있으면 로컬 조립.

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (around `:1803`)

**Interfaces:**
- Consumes: `authoredPagesInRange` (1..STORYBOOK_PAGE_COUNT 전체 범위).

- [ ] **Step 1: 현재 호출부 읽기** — `Read src/pages/StoryStudio.tsx` 1780-1830, 응답 매핑 형태 확인.

- [ ] **Step 2: 결정론 분기 삽입** — generate-story-pages fetch 직전:

```ts
const fullRange = { start: 1, end: STORYBOOK_PAGE_COUNT };
const authored = authoredPagesInRange(outline20, fullRange); // outline20 = 이 경로가 가진 아웃라인
if (authored) {
  // 결정론: LLM 호출 없이 authored를 그대로 pages로 사용
  // (기존 응답 매핑과 동일한 shape로 이어붙임)
} else {
  // 기존 generate-story-pages fetch
}
```

> 정확한 변수명·매핑은 Step 1에서 확인한 실제 코드에 맞춘다. `import { authoredPagesInRange } from "@/lib/previewAsync"` 추가.

- [ ] **Step 3: 검증** — `npm run typecheck` 클린 · `npx vite build` 성공.

- [ ] **Step 4: 커밋**

```bash
git add src/pages/StoryStudio.tsx
git commit -m "feat(studio): 레거시 전체책 경로 storyText 우선 렌더"
```

---

## Phase B — 저작 (콘텐츠, 게이트 통과 필수)

각 저작 태스크는 코드가 아니라 **콘텐츠**다. `rawProse[]`를 채우고, 아래 **품질 게이트 테스트**를 통과시킨다. 프로세스:

1. 해당 페이지의 `rawBeats[i]`(장면 의도) + 디스크의 full-gen 샘플(`docs/content/book-previews/preview-<theme>-*.md`)을 시드로 참고.
2. **존댓말 최종 산문**으로 저작: 연출지시 괄호·메타라벨 제거, 팔레트 슬롯(`${josa(...)}`·`goalOpt.value` 등) 유지, `{주인공:…}` 토큰 사용.
3. `sub()`가 방출 시 치환하므로 `rawProse` 문자열엔 `{주인공}`·팔레트 변수만.
4. 게이트 테스트 통과 확인 → 커밋.
5. `node scripts/gen_book_preview.ts <theme> <seed> <A|B>`로 결정론 출력 재생성 → **편집장 육안 검수**(seams·톤).

### 저작 게이트 테스트 (Task 6에서 1회 작성, 이후 재사용)

**File:** `supabase/functions/_shared/prompts/companionBookProse.test.ts` (신규)

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

const THEMES = ["adventure", "family", "friendship", "growth", "magic", "nature"];
const lastSentence = (s: string) => s.trim().split(/(?<=[.!?])\s+/).pop() ?? "";

for (const theme of THEMES) {
  for (const seed of [0, 1, 2, 3]) {
    const out = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: [], heroName: "별이" });
    for (const row of out.outline20 as Array<{ page: number; storyText?: string }>) {
      if (!row.storyText) continue; // 미저작은 스킵(폴백 대상)
      const t = row.storyText;
      test(`[${theme} s${seed} p${row.page}] 누수 0`, () => {
        assert.ok(!t.includes("{"), "미치환 토큰");
        assert.ok(!/\(/.test(t), "괄호 연출지시 유출");
        assert.ok(!/위기:/.test(t), "메타라벨 유출");
      });
      test(`[${theme} s${seed} p${row.page}] 존댓말 종결`, () => {
        assert.ok(/(요|죠|지요|어요|예요|께요|세요)[.!?"']*\s*$/.test(lastSentence(t)), `반말 종결: ${lastSentence(t)}`);
      });
    }
  }
}

// 크램핑 게이트 — p1/p2에 후속 소재(위기 item 명사) 유출 0
test("p1·p2 크램핑 없음(위기 아이템 명사 미유출)", () => {
  for (const theme of THEMES) {
    const out = buildAuthoredBookOutputs({ theme, variationSeed: 0, allAnswers: [], heroName: "별이" });
    const p1 = (out.outline20 as any[]).find((o) => o.page === 1)?.storyText ?? "";
    const p2 = (out.outline20 as any[]).find((o) => o.page === 2)?.storyText ?? "";
    const later = (out.factPack as any).mustInclude.slice(2); // goal/helper/item 계열
    for (const token of later) {
      assert.ok(!p1.includes(token) && !p2.includes(token), `${theme} p1/p2에 후속 소재 "${token}" 유출`);
    }
  }
});
```

### Task 6: p1·p2 저작 (6테마 × 4배경) + 게이트 테스트

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionBook.ts` (`rawProse[0]`, `rawProse[1]`을 테마·배경별로)
- Create: `supabase/functions/_shared/prompts/companionBookProse.test.ts` (위 게이트)

- [ ] **Step 1: 게이트 테스트 파일 생성** (위 코드).
- [ ] **Step 2: 실패 확인** — Run: `node --test .../companionBookProse.test.ts` → p1/p2 일부 미저작이면 스킵되나, 크램핑/누수 게이트는 저작분에 대해 통과해야. 저작 전이면 p2 등 부재.
- [ ] **Step 3: p1·p2 저작** — `rawProse[0]`(도입)·`rawProse[1]`(놀이)을 `state.background`로 분기(테마×배경). 예(family·거실 소파):

```ts
  // p1 도입: 무대+주인공만. 미래 플롯 0. 존댓말 3문장.
  rawProse[0] = introProseFor(theme, state.background); // 배경별 저작 테이블
  // p2 놀이: 배경에 맞는 놀이 한 장면. p1과 겹치는 문장 없이.
  rawProse[1] = playProseFor(theme, state.background);
```

`introProseFor`/`playProseFor`는 `companionBook.ts` 상단(또는 `companionBookProse.ts` 신규 모듈)에 배경키 테이블로 저작. 예:

```ts
const INTRO_PROSE: Record<string, string> = {
  "거실 소파": `옛날 아주 먼 옛날, 밝고 씩씩한 {주인공:이가} 살고 있었어요. 포근한 거실 소파에 아침 햇살이 금빛으로 내려앉았지요. {주인공:이는} 기지개를 켜며 거실로 나왔어요.`,
  "시냇가": `옛날 아주 먼 옛날, 호기심 많은 {주인공:이가} 살고 있었어요. 졸졸 흐르는 시냇가에서 물고기들이 헤엄치고 물방울이 톡톡 튀었지요. {주인공:이는} 반짝이는 물가로 살며시 나왔어요.`,
  // … 24개 배경 전부 (companionPalette backgrounds 목록 기준)
};
```

> 24개 배경 목록: `companionPalette.ts`의 각 테마 `backgrounds` 4개씩. full-gen 샘플을 시드로 손질.

- [ ] **Step 4: 게이트 통과 확인** — Run: `node --test .../companionBookProse.test.ts` → 전 테마 p1/p2 존댓말·누수0·크램핑0 PASS.
- [ ] **Step 5: 육안 검수** — `node scripts/gen_book_preview.ts family 0 A` 등 대표 경로 재생성 → p1/p2 확인.
- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/_shared/prompts/companionBook*.ts
git commit -m "feat(book): p1·p2 결정론 산문 저작 (6테마×4배경) — 크램핑 근본 해결"
```

### Task 7–12: 테마별 p3–p20 저작 (한 테마 = 한 태스크)

각 테마(adventure/family/friendship/growth/magic/nature)마다 `rawProse[2..19]`를 `rawBeats`의 `(조립)` 문장을 존댓말로 승격해 채운다.

**Files (테마당):** Modify `companionBook.ts`(또는 `companionBookProse.ts`)의 해당 테마 `rawProse` 분기.

**태스크 반복 절차(테마 T):**
- [ ] **Step 1:** `rawBeats` p3–p20 + `preview-<T>-*.md`(full-gen)를 나란히 놓고, 각 페이지를 존댓말 최종 산문으로 저작(연출지시 제거, 팔레트 슬롯 유지, 대사는 따옴표로).
- [ ] **Step 2:** 게이트 통과 — Run: `node --test .../companionBookProse.test.ts` → 해당 테마 전 페이지 누수0·존댓말 PASS.
- [ ] **Step 3:** mustInclude 커버리지 — Run: `node --test .../companionBook.test.ts`(background/goal/helper/item 원문 등장 유지).
- [ ] **Step 4:** 육안 검수 — `node scripts/gen_book_preview.ts <T> 0 A` + `<T> 0 B` 재생성, seams·톤 확인(편집장).
- [ ] **Step 5:** 결정론 스냅샷 갱신(있으면) + 커밋 `feat(book): <T> 책 결정론 산문 저작 완료`.

> **완료 정의(테마 T):** T의 20페이지 전부 `storyText` 방출 → `authoredPagesInRange(1..20)` 비-null → 프론트가 T 책을 **LLM 0콜**로 렌더(freeze 트리거 소멸). 배포(`chat-summary-titles`) 후 프로덕션 확인.

---

## Self-Review 체크

- **Spec 커버리지:** 유닛1(Task 3·6·7-12) / 유닛2 캐리어(무변경, Task 3 방출로 자동) / 유닛3 소비(Task 4·5). 성공기준 1(결정론 스냅샷=게이트)·2(크램핑 게이트)·3(누수 게이트)·4(존댓말 게이트)·5(mustInclude 계승)·7(폴백=authoredPagesInRange null)·8(gen_book_preview 검수). ✅
- **폴백:** `authoredPagesInRange`가 범위 미저작 시 null → 기존 LLM. 부분 저작 안전. ✅
- **register:** 저작-존댓말 + 게이트 4 강제. ✅
- **누수:** sceneFromBeat + 게이트 3. ✅
- **strong/챗 불변:** 본 작업 sprout `companionBook.ts`·프론트 한정. ✅

## 배포 주의 (절대룰 #3)

`companionBook.ts`·`chat-summary-titles` 변경은 머지 후 `supabase functions deploy chat-summary-titles`. 프론트(PreviewStory/StoryStudio)는 Vercel 자동. 브랜치에서 배포 금지.
