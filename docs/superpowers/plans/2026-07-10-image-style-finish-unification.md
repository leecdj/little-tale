# 화풍 마감(finish) 통일 — 스타일 소스 충돌 해소 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** sceneDescription에 구워지는 고정 medium("soft watercolor, hand-drawn")을 제거해, 렌더 때 얹는 `visualAnchor.artStyle`(선택 3-스타일)을 **medium의 단일 권위**로 만들어 20p 화풍 마감 드리프트를 줄인다.

**Architecture:** `STYLE_KIT.base`(medium 포함)는 폴백 전용으로 남기고, **medium 제거판 `STYLE_KIT.baseNeutral`을 신설**해 gpt-4o를 향한 storybook 블록 2곳(`imageFormatBlock`, `styleKitBlock`)만 그것으로 전환. 추가로 `buildPageImagePrompt`(useBible)에 "ART STYLE이 medium 단일 권위, SCENE의 다른 medium 단어는 무시" 강화 지시. 검증 = 동일 책 before/after 렌더 육안.

**Tech Stack:** TypeScript(Deno edge functions), `node --test`(*.test.ts), `npm run typecheck`(tsconfig.app.json).

**근본(측정 근거):** `2026-07-10-image-baseline-measurement-results.md` — sceneDescription `STYLE_KIT.base`(`constants.ts:441` "soft watercolor") ↔ 렌더 `artStyle`("3D CGI", `image.ts:99`) 충돌 = 페이지마다 마감(수채화풍/시네마틱/펠트) 요동.

## Global Constraints

- `npm run typecheck` 클린(tsconfig.app.json = CI) · `npm test`(node --test) 전부 통과 — 증거 첨부.
- **절대룰 #7**(`storybook/` 변경): 본 작업은 진단+영향분석(호출부 전수 grep) 완료·별도 sprint(브랜치)이므로 허용. `imageFormatBlock.ts`·`styleKitBlock.ts` 외 storybook 파일 변경 금지.
- **`STYLE_KIT.base` 값·`CORE_STYLE`은 변경 금지** — 폴백 `IMAGE_STYLE_TEMPLATE`(`image.ts:35`, useBible=false, artStyle 없음)와 legacy `core.ts:77,304`가 의존. 신규 `baseNeutral`만 추가·소비.
- **절대룰 #3 배포**: 머지 후 `generate-story-pages`(스토리+sceneDescription)·`generate-images`(렌더 프롬프트) 재배포 필요 — 계획엔 배포 안내만, 배포는 사람이 머지 후.
- **절대룰 #9**: 한 브랜치=한 일(본 화풍 수정만) · main 직접커밋·본인머지·브랜치 배포 금지.
- no-text(Q1)·흰edge(Q3)는 본 계획 범위 밖(측정상 minor) — 별도 후속.

---

### Task 1: medium 제거판 스타일 베이스 신설

**Files:**
- Modify: `supabase/functions/_shared/constants.ts:441-459` (CORE_STYLE 아래 CORE_STYLE_NEUTRAL 추가, STYLE_KIT에 baseNeutral 필드)
- Test: `supabase/functions/_shared/constants.test.ts` (신규)

**Interfaces:**
- Produces: `STYLE_KIT.baseNeutral: string` — medium("watercolor/hand-drawn") 없는 스타일 지시. Task 2가 소비.

- [ ] **Step 1: 실패 테스트 작성** — `supabase/functions/_shared/constants.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { STYLE_KIT } from "./constants.ts";

test("STYLE_KIT.baseNeutral: medium(재질) 단어 없음, 무드/팔레트는 유지", () => {
  assert.ok(!/watercolor|hand-drawn/i.test(STYLE_KIT.baseNeutral), "baseNeutral은 medium을 지정하면 안 됨");
  assert.match(STYLE_KIT.baseNeutral, /warm pastels/);
  assert.match(STYLE_KIT.baseNeutral, /whimsical/);
});

test("STYLE_KIT.base: 폴백용 medium 유지(회귀 방지)", () => {
  assert.match(STYLE_KIT.base, /watercolor/i);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/constants.test.ts`
Expected: FAIL — `STYLE_KIT.baseNeutral` undefined → 첫 테스트 throw.

- [ ] **Step 3: 최소 구현** — `constants.ts`

`CORE_STYLE` 정의(441행) 바로 아래에 추가:
```ts
// medium(재질) 제거판 — gpt-4o가 sceneDescription에 복사할 스타일.
// 렌더 artStyle(선택 3-스타일)이 medium 단일소스가 되도록 "soft watercolor, hand-drawn quality"를 뺀다
// (2026-07-10 화풍 마감 측정: 두 medium 충돌이 페이지별 마감 드리프트 근본).
const CORE_STYLE_NEUTRAL = `Children's book illustration, rounded edges, warm pastels (lilac, mint, peach, sky blue), gentle lighting, safe and whimsical mood, age-appropriate for 4-10 years.`;
```
`STYLE_KIT` 객체(453행 `base: CORE_STYLE,` 아래)에 필드 추가:
```ts
  baseNeutral: CORE_STYLE_NEUTRAL,
```

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/constants.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/constants.ts supabase/functions/_shared/constants.test.ts
git commit -m "feat(image): medium 제거판 STYLE_KIT.baseNeutral 신설 (화풍충돌 해소 1/3)"
```

---

### Task 2: gpt-4o 향 스타일 블록을 baseNeutral로 전환

**Files:**
- Modify: `supabase/functions/_shared/prompts/storybook/imageFormatBlock.ts:39`
- Modify: `supabase/functions/_shared/prompts/storybook/styleKitBlock.ts:19`
- Test: `supabase/functions/_shared/prompts/storybook/styleBlocks.test.ts` (신규)

**Interfaces:**
- Consumes: `STYLE_KIT.baseNeutral` (Task 1).
- Produces: `buildImageFormatBlock`·`buildStyleKitBlock` 출력이 medium-neutral. gpt-4o sceneDescription의 `[STYLE]`이 medium을 지정하지 않게 됨.

- [ ] **Step 1: 실패 테스트 작성** — `styleBlocks.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildImageFormatBlock } from "./imageFormatBlock.ts";
import { buildStyleKitBlock } from "./styleKitBlock.ts";

test("imageFormatBlock: gpt-4o 스타일 지시가 medium-neutral", () => {
  const s = buildImageFormatBlock({ effectiveCharacterAnchor: "ANCHOR" });
  assert.ok(!/watercolor|hand-drawn/i.test(s), "sceneDescription 템플릿이 medium을 지정하면 렌더 artStyle과 충돌");
  assert.match(s, /warm pastels/);
});

test("styleKitBlock: GLOBAL STYLE KIT가 medium-neutral", () => {
  const s = buildStyleKitBlock();
  assert.ok(!/watercolor|hand-drawn/i.test(s));
  assert.match(s, /warm pastels/);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/storybook/styleBlocks.test.ts`
Expected: FAIL — 현재 `STYLE_KIT.base` 사용 → "watercolor" 포함 → assert throw.

- [ ] **Step 3: 최소 구현**

`imageFormatBlock.ts:39` — `${STYLE_KIT.base}` → `${STYLE_KIT.baseNeutral}`
`styleKitBlock.ts:19` — `${STYLE_KIT.base}` → `${STYLE_KIT.baseNeutral}`

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/prompts/storybook/styleBlocks.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/prompts/storybook/imageFormatBlock.ts supabase/functions/_shared/prompts/storybook/styleKitBlock.ts supabase/functions/_shared/prompts/storybook/styleBlocks.test.ts
git commit -m "feat(image): storybook 스타일 블록을 baseNeutral로 (화풍충돌 해소 2/3)"
```

---

### Task 3: 렌더 프롬프트에서 artStyle을 medium 단일 권위로 강화

**Files:**
- Modify: `supabase/functions/_shared/prompts/image.ts:238-242` (buildPageImagePrompt의 useBible styleBlock)
- Test: `supabase/functions/_shared/prompts/image.test.ts` (기존, 케이스 추가)

**Interfaces:**
- Consumes: 없음(문자열 지시 강화).
- Produces: useBible 렌더 프롬프트가 "ART STYLE이 medium 단일 권위, SCENE의 타 medium 무시"를 명시.

- [ ] **Step 1: 실패 테스트 작성** — `image.test.ts`에 추가

```ts
test("buildPageImagePrompt(useBible): artStyle이 medium 단일 권위임을 명시", () => {
  const bible = {
    characterName: "별이", traits: ["용감함"],
    visualAnchor: { description: "5-6세 아이", selectedImageUrl: "", signatureFeatures: ["아이"], artStyle: "3D cute CGI character" },
    consistencyRules: ["동일 유지"],
  };
  const prompt = buildPageImagePrompt(
    { description: "별이" } as never, 1, "SCENE: soft watercolor field",
    undefined, bible as never, { attachedReferencePortrait: true, theme: "adventure" },
  );
  assert.match(prompt, /SINGLE authority/i);
});
```
(주: `buildPageImagePrompt`는 `image.test.ts:54`에서 이미 import·사용 중 — import 추가 불필요.)

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/image.test.ts`
Expected: FAIL — 현재 styleBlock에 "SINGLE authority" 없음.

- [ ] **Step 3: 최소 구현** — `image.ts:238-242` styleBlock의 useBible 분기 교체

```ts
  const styleBlock = useBible
    ? `${PAGE_ILLUSTRATION_SAFETY_BLOCK}

RENDERING: The "ART STYLE (CONSISTENT ACROSS ALL PAGES)" block above is the SINGLE authority for the illustration medium. If the SCENE text mentions any other medium or technique (e.g. "watercolor", "hand-drawn"), ignore it and follow the ART STYLE block. Match its medium, line quality, shading, and texture exactly, keeping the same illustration technique as the character portrait.`
    : IMAGE_STYLE_TEMPLATE;
```

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/prompts/image.test.ts`
Expected: PASS (기존 + 신규 케이스).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/prompts/image.ts supabase/functions/_shared/prompts/image.test.ts
git commit -m "feat(image): 렌더 프롬프트서 artStyle=medium 단일 권위 명시 (화풍충돌 해소 3/3)"
```

---

### Task 4: 검증 — 전체 게이트 + before/after 렌더 육안

**Files:** 코드 변경 없음(검증만). 하네스 `scripts/measure_render_baseline.ts` 재사용.

- [ ] **Step 1: 타입·테스트 게이트**

Run: `npm run typecheck && npm test`
Expected: typecheck 클린 · 전체 *.test.ts PASS. 출력(증거) 기록.

- [ ] **Step 2: after 렌더 (수정된 _shared 코드로 직접 — 배포 불필요)**

Run: `node scripts/measure_render_baseline.ts adventure 1 A 0`
Expected: 20p 렌더 완료, `scratchpad/mb-baseline-adventure-s1-style0/` (덮어씀).
> ⚠️ before 산출물을 보존하려면 실행 전 기존 폴더를 `mb-baseline-...-BEFORE`로 복사.

- [ ] **Step 3: before/after 육안 비교 (편집장)**

기준(before, 이 세션 기록): 씬 마감이 수채화풍(p1·20)/시네마틱(p4·10·15)/펠트(p9)로 흔들림.
확인: after에서 페이지 간 마감이 **하나의 3D 마감으로 수렴**하는가? (Vision judge 미사용 — 육안. Gemini 비결정적이라 "감소" 기대, "완전 균일" 아님.)
성공기준: 마감 계열이 **≥ 뚜렷이 감소**(before 4계열 → after 1~2계열). 미달 시 → Task 3 지시 강화 또는 후속(선택 스타일을 gpt-4o에 스레드하는 approach B) 개설.

- [ ] **Step 4: 커밋(있으면) 없음 — 검증 기록만**

측정 결과를 `2026-07-10-image-baseline-measurement-results.md`에 "after" 절로 추가 후 커밋:
```bash
git add docs/superpowers/specs/2026-07-10-image-baseline-measurement-results.md
git commit -m "docs(measure): 화풍충돌 해소 before/after 육안 결과"
```

---

## 배포 안내 (사람이 머지 후)

- 머지 후 재배포: `supabase functions deploy generate-story-pages` · `supabase functions deploy generate-images` (절대룰 #3). preview 함수도 프롬프트 공유 시 `generate-preview-pages`.
- 라이브 확인: 실제 3-스타일(3D/애니/크레용) 각 1권 완주 → 20p 마감 일관 육안.

## Self-Review

- **스펙 커버리지:** 화풍 마감 충돌(측정 #1) = Task 1·2·3 해소, Task 4 검증. 배경·감정·조연은 명시적 범위 밖(별도 스펙).
- **플레이스홀더:** 없음 — 전 스텝 실제 코드·명령·기대출력.
- **타입 일관성:** `STYLE_KIT.baseNeutral`(Task 1 정의) → Task 2 소비 일치. `buildPageImagePrompt` 시그니처 = `image.ts:201` 실제와 일치(character, pageNumber, sceneDescription, refUrl?, storyBible?, options?).
- **위험:** Gemini 비결정성으로 완전 균일 보장 못함(측정 결과 문서에 명시) → Task 4가 "감소" 기준으로 판정. baseNeutral 전환이 폴백/legacy에 영향 없음(base 불변) 확인함.
