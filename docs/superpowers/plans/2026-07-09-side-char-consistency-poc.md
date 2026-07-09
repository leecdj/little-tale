# 사이드 인물 일관성 PoC (B vs B+) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** friendship 테마 실생성으로 사이드(helper) 인물이 순수 텍스트(B)만으로 일관되는지, 참조초상(B+)을 붙이면 일관되는지를 비교하는 스로어웨이 실험 하네스 `scripts/poc_side_char_consistency.ts`를 만든다.

**Architecture:** 단일 스크립트. 순수 함수(시나리오 추출·프롬프트 조립·요청 바디·judge 파싱·시트 HTML)는 지금 TDD로 검증하고, 네트워크 계층(Gemini 이미지 생성·Vision judge·오케스트레이션)은 `GEMINI_API_KEY` 확보 후 수동 실행. 제품 코드 미변경 — orphan `sideCharacterRegistry.ts`의 함수를 **실험이 소비**할 뿐 파이프라인에 배선하지 않는다.

**Tech Stack:** TypeScript(Node v25 네이티브 타입 스트리핑, `node script.ts` 직접 실행), `node --test`, Gemini `gemini-2.5-flash-image`(생성)·`gemini-2.5-flash`(judge), 기존 `_shared` 프롬프트/타입 재사용.

**Spec:** `docs/superpowers/specs/2026-07-09-side-character-consistency-poc-design.md`

## Global Constraints

- **북극성:** 성공 기준 = "실물 유저 책에서 helper가 처음~끝 같은 인물로 신뢰성 있게 보이나". 육안(시트)이 1차, Vision judge는 2차 보조(signature 축 최우선).
- **단일 변수 격리:** 두 arm은 helper 참조 이미지 유무만 다르고 scene·주인공초상·모델·helper 외형텍스트는 동일.
- **표본:** helper 등장 페이지 전부 × arm 2개 × **3회 독립 패스**. B+는 매 패스 helper 초상도 새로 생성.
- **제품 코드 미변경.** orphan 배선 금지. 이 PoC는 Tier-1(메커니즘 선택 게이트)이며 손 저작 승리는 출고 신호 아님.
- **절대룰 #4:** `.env` git 추가 금지. 출력물 디렉토리는 gitignore.
- **모델 상수는 `imageModels.ts`가 진실** — 하드코딩 금지, import해서 사용.
- **테스트/타입:** `npm test`(=`node --test`)·`npm run typecheck`(=`tsc -p tsconfig.app.json`) 통과. 단, 이 스크립트는 `scripts/`이고 `tsconfig.app.json`은 프론트(src)만 포함할 수 있음 → typecheck 대상 밖이면 스크립트 자체는 실행/테스트로 검증(아래 Task별 명시).

---

## File Structure

- **Create:** `scripts/poc_side_char_consistency.ts` — 하네스. 순수 함수 export + 네트워크 함수 + `import.meta` 가드된 `main()`(import 시 네트워크 금지).
- **Create:** `scripts/poc_side_char_consistency.test.ts` — 순수 함수 단위 테스트(네트워크·키 불요).
- **Modify:** `.gitignore` — `docs/content/poc-side-char/` 추가(출력 이미지·HTML).
- **출력(런타임 생성, gitignore):** `docs/content/poc-side-char/{B,Bplus}_pass{n}_p{page}.png`, `docs/content/poc-side-char/index.html`.

**재사용 자산(신규 로직 최소화):**
- `buildAuthoredBookOutputs`, `renderAuthoredTurn`, `deriveGameStateV2` — friendship 결정론 책·helper.
- `buildStoryBible`(`prompts/index.ts`), `buildPageImagePrompt`(`prompts/image.ts`), `buildImageGenerationConfig`(`prompts/imageGenerationConfig.ts`) — 페이지 프롬프트/생성 config.
- `createSideCharacter`, `buildSideCharacterLockBlocks`(orphan `pipeline/sideCharacterRegistry.ts`) — helper 텍스트 블록.
- `getImageModelUrl`, `PAGE_MODEL_PRIMARY`, `CHARACTER_MODEL_PRIMARY`(`imageModels.ts`).
- 타입: `PortraitAppearance`, `SideCharacterInfo`(`pipelineTypes.ts`), `MainCharacter`, `WriterLevel`, `StoryTheme`(`types.ts`).

---

## Task 1: 시나리오 추출 (friendship 책 → helper 페이지)

순수·결정론. 지금 검증 가능(키 불요).

**Files:**
- Create: `scripts/poc_side_char_consistency.ts`
- Test: `scripts/poc_side_char_consistency.test.ts`

**Interfaces:**
- Produces:
  - `simulateFriendshipBook(seed?: number, heroName?: string, childName?: string): { book: { outline20: Array<Record<string, unknown>>; factPack: Record<string, unknown> }; helperLabel: string; heroName: string }`
  - `findHelperPages(outline20: Array<Record<string, unknown>>, helperLabel: string): Array<{ page: number; beat: string }>`

- [ ] **Step 1: 실패 테스트 작성** — `scripts/poc_side_char_consistency.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateFriendshipBook, findHelperPages } from "./poc_side_char_consistency.ts";

test("friendship 책 시뮬레이션 → helper 라벨·등장 페이지 추출", () => {
  const { book, helperLabel } = simulateFriendshipBook(0);
  assert.ok(helperLabel && helperLabel.length > 0, "helperLabel 비어있으면 안 됨");
  assert.ok(Array.isArray(book.outline20) && book.outline20.length === 20);

  const pages = findHelperPages(book.outline20, helperLabel);
  assert.ok(pages.length >= 3, `helper 등장 페이지 3장 이상 기대, 실제 ${pages.length}`);
  for (const p of pages) {
    assert.ok(p.beat.includes(helperLabel), `p${p.page} beat에 helper 라벨 포함해야`);
    assert.ok(p.page >= 1 && p.page <= 20);
  }
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: FAIL — `Cannot find module './poc_side_char_consistency.ts'` 또는 export 없음.

- [ ] **Step 3: 최소 구현** — `scripts/poc_side_char_consistency.ts` 생성

```ts
/**
 * poc_side_char_consistency.ts — 사이드 인물 일관성 B(텍스트) vs B+(참조초상) 실생성 PoC.
 * spec: docs/superpowers/specs/2026-07-09-side-character-consistency-poc-design.md
 * 실행: node scripts/poc_side_char_consistency.ts [seed=0] [passes=3]  (GEMINI_API_KEY 필요)
 * 제품 파이프라인 미배선 — orphan sideCharacterRegistry 함수를 실험이 소비할 뿐.
 */
import { renderAuthoredTurn } from "../supabase/functions/_shared/prompts/companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "../supabase/functions/_shared/prompts/companionGameState.ts";
import { buildAuthoredBookOutputs } from "../supabase/functions/_shared/prompts/companionBook.ts";

export function simulateFriendshipBook(seed = 0, heroName = "별이", childName = "민준") {
  const theme = "friendship";
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName, heroName, state });
    const c = t.choices[0]; // A 경로 고정
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers: answers, childName, heroName });
  const keyChars = (book.factPack as { keyCharacters?: Array<{ name: string; role: string }> }).keyCharacters ?? [];
  const helperLabel = keyChars.find((c) => c.role === "helper")?.name ?? "친구";
  return { book: book as { outline20: Array<Record<string, unknown>>; factPack: Record<string, unknown> }, helperLabel, heroName };
}

export function findHelperPages(outline20: Array<Record<string, unknown>>, helperLabel: string) {
  return outline20
    .map((r) => ({ page: Number(r.page), beat: String(r.beat ?? "") }))
    .filter((r) => r.beat.includes(helperLabel));
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: PASS (1 test).
> 만약 import 단계에서 `renderAuthoredTurn`/`buildAuthoredBookOutputs` 시그니처 불일치로 실패하면, `scripts/gen_book_preview.ts:33-46`의 실제 호출 형태에 맞춰 인자 조정(같은 함수를 이미 그 스크립트가 소비 중).

- [ ] **Step 5: 커밋**

```bash
git add scripts/poc_side_char_consistency.ts scripts/poc_side_char_consistency.test.ts
git commit -m "feat(poc): friendship 책 시나리오→helper 페이지 추출 (사이드 일관성 PoC)"
```

---

## Task 2: helper 외형 + arm별 페이지 프롬프트

순수. 지금 검증 가능(키 불요). Arm B/B+ 모두 helper 텍스트 블록 포함, B+만 "두 번째 이미지" 참조 노트 추가.

**Files:**
- Modify: `scripts/poc_side_char_consistency.ts`
- Test: `scripts/poc_side_char_consistency.test.ts`

**Interfaces:**
- Consumes: `SideCharacterInfo`, `PortraitAppearance`(`pipelineTypes.ts`), `createSideCharacter`, `buildSideCharacterLockBlocks`(orphan), `buildPageImagePrompt`(`image.ts`), `buildStoryBible`(`prompts/index.ts`), `MainCharacter`/`WriterLevel`/`StoryTheme`(`types.ts`).
- Produces:
  - `HELPER_APPEARANCE: PortraitAppearance`
  - `makeHelperSide(helperLabel: string): SideCharacterInfo`
  - `makeMainCharacter(heroName: string): MainCharacter`
  - `buildArmPagePrompt(main: MainCharacter, storyBible: unknown, helperSide: SideCharacterInfo, page: number, beat: string, arm: "B" | "Bplus"): string`

- [ ] **Step 1: 실패 테스트 추가** — `scripts/poc_side_char_consistency.test.ts`에 append

```ts
import {
  HELPER_APPEARANCE, makeHelperSide, makeMainCharacter, buildArmPagePrompt,
} from "./poc_side_char_consistency.ts";
import { buildStoryBible } from "../supabase/functions/_shared/prompts/index.ts";

test("arm 프롬프트: 두 arm 모두 helper 외형텍스트+scene 포함, B+만 두번째 이미지 노트", () => {
  const main = makeMainCharacter("별이");
  const sb = buildStoryBible(main, "sprout" as any, "friendship" as any);
  const helper = makeHelperSide("보리");
  const beat = "보리와 함께 언덕을 오른다";

  const b = buildArmPagePrompt(main, sb, helper, 7, beat, "B");
  const bplus = buildArmPagePrompt(main, sb, helper, 7, beat, "Bplus");

  for (const p of [b, bplus]) {
    assert.ok(p.includes(beat), "scene(beat) 포함해야");
    assert.ok(p.includes(HELPER_APPEARANCE.signature), "helper signature 텍스트 포함해야");
    assert.ok(p.includes("보리"), "helper 이름 포함해야");
  }
  assert.ok(/SECOND image/i.test(bplus), "B+는 두 번째 이미지 참조 노트 있어야");
  assert.ok(!/SECOND image/i.test(b), "B는 두 번째 이미지 노트 없어야");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: FAIL — export 없음.

- [ ] **Step 3: 구현 추가** — `scripts/poc_side_char_consistency.ts`에 append

```ts
import { createSideCharacter, buildSideCharacterLockBlocks } from "../supabase/functions/_shared/pipeline/sideCharacterRegistry.ts";
import { buildPageImagePrompt } from "../supabase/functions/_shared/prompts/image.ts";
import { buildStoryBible } from "../supabase/functions/_shared/prompts/index.ts";
import type { PortraitAppearance, SideCharacterInfo } from "../supabase/functions/_shared/pipelineTypes.ts";
import type { MainCharacter, WriterLevel, StoryTheme } from "../supabase/functions/_shared/types.ts";

// 손 저작 helper 외형 — 강한 시그니처(안경·머리핀·장화)로 인지도 테스트 최대화.
export const HELPER_APPEARANCE: PortraitAppearance = {
  hair: "짧은 곱슬 갈색 머리, 왼쪽에 노란 별 모양 머리핀",
  eyes: "동그랗고 큰 갈색 눈",
  face: "둥근 얼굴, 양볼에 주근깨 몇 개",
  build: "작고 통통한 6살 체구",
  outfit: "노란 우비, 안에 하늘색 줄무늬 티셔츠",
  accessories: "빨간 동그란 안경, 초록색 장화",
  signature: "빨간 동그란 안경과 노란 별 머리핀은 항상 착용",
  fullDescription: "짧은 곱슬 갈색 머리에 노란 별 머리핀을 한 6살 아이. 동그란 갈색 눈, 주근깨, 빨간 동그란 안경. 노란 우비와 하늘색 줄무늬 티셔츠, 초록색 장화.",
};

export function makeHelperSide(helperLabel: string): SideCharacterInfo {
  return createSideCharacter({
    name: helperLabel,
    role: "friend",
    relationship: "주인공의 친구",
    appearance: HELPER_APPEARANCE,
    personality: "다정하고 씩씩한",
  });
}

export function makeMainCharacter(heroName: string): MainCharacter {
  return {
    id: "poc-main",
    name: heroName,
    personality: "용감하고 호기심 많은",
    characterType: "fantasy",
    description: `${heroName} — 5살 아이, 짧은 검은 곱슬머리, 큰 눈, 파란 후드티와 청바지, 하얀 운동화, 밝은 표정`,
  } as unknown as MainCharacter;
}

export function buildArmPagePrompt(
  main: MainCharacter,
  storyBible: unknown,
  helperSide: SideCharacterInfo,
  page: number,
  beat: string,
  arm: "B" | "Bplus",
): string {
  const base = buildPageImagePrompt(
    main, page, beat, undefined,
    storyBible as Parameters<typeof buildPageImagePrompt>[4],
    { attachedReferencePortrait: true, theme: "friendship" as StoryTheme },
  );
  const helperBlock = buildSideCharacterLockBlocks([helperSide]);
  const helperRefNote = arm === "Bplus"
    ? `\nREFERENCE PORTRAIT 2: The SECOND image in this request is ${helperSide.name}'s official portrait. Copy ONLY ${helperSide.name}'s character design (face, hair, glasses, hairpin, raincoat, boots, signature). Do NOT copy its plain white background.\n`
    : "";
  return [base, "", helperBlock, helperRefNote].join("\n");
}
```

> `buildStoryBible`는 Task 1의 import 목록에 없으므로 파일 상단 import에 추가(위 블록에 포함). 중복 import 방지: 이미 있으면 병합.
> **리스크 노트:** `image.ts` import가 node에서 Deno 전역 참조로 실패하면(가능성 낮음 — `gen_book_preview.ts`가 동일 `_shared` 다수 소비), `buildPageImagePrompt` 대신 인라인 최소 프롬프트로 대체:
> ```ts
> const base = `Create a children's storybook illustration for PAGE ${page} of 20.\nMAIN CHARACTER (keep EXACT same appearance):\n${main.description}\nREFERENCE PORTRAIT: The first image is the main character's official portrait — copy only its character design, not its plain background. This page is a full-bleed square scene.\nSCENE:\n${beat}`;
> ```

- [ ] **Step 4: 통과 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: 커밋**

```bash
git add scripts/poc_side_char_consistency.ts scripts/poc_side_char_consistency.test.ts
git commit -m "feat(poc): helper 외형 손저작 + arm별 페이지 프롬프트 조립"
```

---

## Task 3: Gemini 요청 바디 빌더

순수. 지금 검증 가능. 참조 이미지 파트 수 = arm 구분의 유일 변수.

**Files:**
- Modify: `scripts/poc_side_char_consistency.ts`
- Test: `scripts/poc_side_char_consistency.test.ts`

**Interfaces:**
- Consumes: `buildImageGenerationConfig`(`imageGenerationConfig.ts`).
- Produces:
  - `type InlineImagePart = { inlineData: { mimeType: string; data: string } }`
  - `buildImageRequestBody(promptText: string, refParts: InlineImagePart[]): { contents: unknown[]; generationConfig: unknown }`
  - `portraitBody(description: string): ReturnType<typeof buildImageRequestBody>`

- [ ] **Step 1: 실패 테스트 추가**

```ts
import { buildImageRequestBody, portraitBody } from "./poc_side_char_consistency.ts";

test("요청 바디: 참조 파트 수가 arm 차이, 텍스트는 항상 마지막", () => {
  const p1 = { inlineData: { mimeType: "image/png", data: "AAA" } };
  const p2 = { inlineData: { mimeType: "image/png", data: "BBB" } };

  const bBody = buildImageRequestBody("prompt-x", [p1]);            // Arm B: 참조 1
  const bplusBody = buildImageRequestBody("prompt-x", [p1, p2]);    // Arm B+: 참조 2

  const bParts = (bBody.contents as any[])[0].parts;
  const bplusParts = (bplusBody.contents as any[])[0].parts;
  assert.equal(bParts.length, 2, "B: 이미지1 + 텍스트1");
  assert.equal(bplusParts.length, 3, "B+: 이미지2 + 텍스트1");
  assert.equal(bParts.at(-1).text, "prompt-x", "텍스트 파트가 마지막");
  assert.equal(bplusParts.at(-1).text, "prompt-x");
  assert.ok(bBody.generationConfig, "generationConfig 존재");

  const port = portraitBody("빨간 안경 아이");
  assert.equal((port.contents as any[])[0].parts.length, 1, "초상은 텍스트만(참조 없음)");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: FAIL — export 없음.

- [ ] **Step 3: 구현 추가**

```ts
import { buildImageGenerationConfig } from "../supabase/functions/_shared/prompts/imageGenerationConfig.ts";

export type InlineImagePart = { inlineData: { mimeType: string; data: string } };

export function buildImageRequestBody(promptText: string, refParts: InlineImagePart[]) {
  return {
    contents: [{ role: "user", parts: [...refParts, { text: promptText }] }],
    generationConfig: buildImageGenerationConfig("page"),
  };
}

export function portraitBody(description: string) {
  const prompt =
    `Full-body character portrait, front-facing, plain solid white background, ` +
    `soft 3D Pixar-style children's book illustration. ${description}. Clear, friendly, centered, no text.`;
  return buildImageRequestBody(prompt, []);
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: 커밋**

```bash
git add scripts/poc_side_char_consistency.ts scripts/poc_side_char_consistency.test.ts
git commit -m "feat(poc): Gemini 이미지 요청 바디 빌더(참조 파트=arm 변수)"
```

---

## Task 4: judge 점수 파싱 + 결정 규칙

순수. 지금 검증 가능. Vision judge 원문 JSON → 점수, arm 일관성 판정, §2 결정 규칙 매핑.

**Files:**
- Modify: `scripts/poc_side_char_consistency.ts`
- Test: `scripts/poc_side_char_consistency.test.ts`

**Interfaces:**
- Produces:
  - `type DriftScore = { hair: number; face: number; outfit: number; signature: number }`
  - `parseJudgeScores(raw: string): DriftScore`
  - `armIsConsistent(scores: DriftScore[]): boolean`  (평균 ≤ 2 AND signature 최댓값 ≤ 1)
  - `decideOutcome(bOk: boolean, bPlusOk: boolean): string`

- [ ] **Step 1: 실패 테스트 추가**

```ts
import { parseJudgeScores, armIsConsistent, decideOutcome } from "./poc_side_char_consistency.ts";

test("judge 파싱: 순수 JSON·잡음 감싼 JSON·클램프", () => {
  assert.deepEqual(parseJudgeScores('{"hair":1,"face":2,"outfit":0,"signature":1}'),
    { hair: 1, face: 2, outfit: 0, signature: 1 });
  assert.deepEqual(parseJudgeScores('설명...\n{"hair":9,"face":-3,"outfit":2,"signature":5}\n끝'),
    { hair: 5, face: 0, outfit: 2, signature: 5 }); // 클램프 0..5
  assert.deepEqual(parseJudgeScores("깨진값"), { hair: 0, face: 0, outfit: 0, signature: 0 });
});

test("arm 일관성 + 결정 규칙", () => {
  const good = [{ hair: 1, face: 1, outfit: 1, signature: 0 }, { hair: 0, face: 1, outfit: 2, signature: 1 }];
  const bad = [{ hair: 3, face: 4, outfit: 3, signature: 4 }];
  assert.equal(armIsConsistent(good), true);
  assert.equal(armIsConsistent(bad), false);
  assert.equal(armIsConsistent([]), false);

  assert.match(decideOutcome(true, false), /orphan 배선/);
  assert.match(decideOutcome(false, true), /B\+/);
  assert.match(decideOutcome(false, false), /C\(인터리브\)/);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: FAIL — export 없음.

- [ ] **Step 3: 구현 추가**

```ts
export type DriftScore = { hair: number; face: number; outfit: number; signature: number };

export function parseJudgeScores(raw: string): DriftScore {
  const clamp = (n: unknown) => Math.max(0, Math.min(5, Math.round(Number(n)) || 0));
  let obj: Record<string, unknown> = {};
  try {
    obj = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) { try { obj = JSON.parse(m[0]); } catch { obj = {}; } }
  }
  return { hair: clamp(obj.hair), face: clamp(obj.face), outfit: clamp(obj.outfit), signature: clamp(obj.signature) };
}

export function armIsConsistent(scores: DriftScore[]): boolean {
  if (scores.length === 0) return false;
  const avg = scores.reduce((s, x) => s + (x.hair + x.face + x.outfit + x.signature) / 4, 0) / scores.length;
  const sigMax = Math.max(...scores.map((x) => x.signature));
  return avg <= 2 && sigMax <= 1;
}

export function decideOutcome(bOk: boolean, bPlusOk: boolean): string {
  if (bOk) return "B(텍스트)만으로 helper 일관 → orphan 배선(Tier-2 실제추출 검증 후). C 불필요.";
  if (bPlusOk) return "B 드리프트, B+(참조초상) 일관 → B+ 채택(Tier-2 실제추출 검증 후).";
  return "B·B+ 둘 다 드리프트 → C(인터리브) 에스컬레이트 PoC 필요.";
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: 커밋**

```bash
git add scripts/poc_side_char_consistency.ts scripts/poc_side_char_consistency.test.ts
git commit -m "feat(poc): judge 점수 파싱 + 사전등록 결정 규칙"
```

---

## Task 5: 비교 시트 HTML (육안 1차 검수)

순수. 지금 검증 가능. arm×pass×page 그리드, 로컬 PNG를 상대경로 `<img>`로 참조(자기완결·CSP·거대 base64 문제 회피 — 유저가 파일 직접 오픈).

**Files:**
- Modify: `scripts/poc_side_char_consistency.ts`
- Test: `scripts/poc_side_char_consistency.test.ts`

**Interfaces:**
- Produces:
  - `type SheetRow = { arm: "B" | "Bplus"; pass: number; page: number; file: string }`
  - `buildComparisonSheetHtml(rows: SheetRow[], helperLabel: string): string`

- [ ] **Step 1: 실패 테스트 추가**

```ts
import { buildComparisonSheetHtml } from "./poc_side_char_consistency.ts";

test("비교 시트: arm별 헤더 + 행별 img 상대참조", () => {
  const rows = [
    { arm: "B" as const, pass: 1, page: 7, file: "B_pass1_p7.png" },
    { arm: "B" as const, pass: 1, page: 8, file: "B_pass1_p8.png" },
    { arm: "Bplus" as const, pass: 1, page: 7, file: "Bplus_pass1_p7.png" },
  ];
  const html = buildComparisonSheetHtml(rows, "보리");
  assert.ok(html.includes("보리"), "helper 라벨 표기");
  assert.ok(html.includes('src="./B_pass1_p7.png"'), "상대경로 img 참조");
  const imgCount = (html.match(/<img /g) || []).length;
  assert.equal(imgCount, 3, "행 수만큼 img");
  assert.ok(/Arm B\b/.test(html) && /Arm B\+/.test(html), "두 arm 헤더");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: FAIL — export 없음.

- [ ] **Step 3: 구현 추가**

```ts
export type SheetRow = { arm: "B" | "Bplus"; pass: number; page: number; file: string };

export function buildComparisonSheetHtml(rows: SheetRow[], helperLabel: string): string {
  const armName = (a: string) => (a === "Bplus" ? "Arm B+ (참조초상)" : "Arm B (텍스트만)");
  const sections = (["B", "Bplus"] as const).map((arm) => {
    const armRows = rows.filter((r) => r.arm === arm);
    const passes = [...new Set(armRows.map((r) => r.pass))].sort((a, b) => a - b);
    const passBlocks = passes.map((pass) => {
      const cells = armRows.filter((r) => r.pass === pass).sort((a, b) => a.page - b.page)
        .map((r) => `<figure><img src="./${r.file}" alt="${arm} pass${pass} p${r.page}" loading="lazy"><figcaption>p${r.page}</figcaption></figure>`)
        .join("\n");
      return `<h3>패스 ${pass}</h3>\n<div class="grid">${cells}</div>`;
    }).join("\n");
    return `<section><h2>${armName(arm)}</h2>${passBlocks}</section>`;
  }).join("\n");

  return `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<title>사이드 인물 일관성 PoC — ${helperLabel}</title>
<style>
body{font-family:system-ui,sans-serif;margin:24px;background:#fafafa;color:#111}
h1{font-size:20px} h2{margin-top:32px;border-bottom:2px solid #ddd;padding-bottom:4px}
.grid{display:flex;flex-wrap:wrap;gap:12px}
figure{margin:0;width:180px} img{width:180px;height:180px;object-fit:cover;border:1px solid #ccc;border-radius:8px;background:#fff}
figcaption{font-size:12px;text-align:center;color:#555}
</style></head><body>
<h1>사이드 인물 일관성 PoC — helper "${helperLabel}"</h1>
<p>같은 helper가 페이지·패스 간 같은 인물로 보이는가? Arm B(텍스트만) vs Arm B+(참조초상). 육안이 1차 판정.</p>
${sections}
</body></html>`;
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: 커밋**

```bash
git add scripts/poc_side_char_consistency.ts scripts/poc_side_char_consistency.test.ts
git commit -m "feat(poc): arm×pass 비교 시트 HTML(육안 1차 검수)"
```

---

## Task 6: 네트워크 계층 + 오케스트레이션 (키 확보 후 실행)

네트워크·통합. 단위 테스트 없음(실 API). `GEMINI_API_KEY` 필요. import 시 네트워크 금지 — `main()`은 가드.

**Files:**
- Modify: `scripts/poc_side_char_consistency.ts`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: `getImageModelUrl`, `PAGE_MODEL_PRIMARY`, `CHARACTER_MODEL_PRIMARY`(`imageModels.ts`), 이전 태스크의 모든 export.
- Produces: `loadGeminiKey()`, `generateImage()`, `judgeArm()`, `runPoc()`, 가드된 `main()`.

- [ ] **Step 1: .gitignore에 출력 디렉토리 추가**

`.gitignore`의 `docs/content/book-previews/` 줄 아래에 추가:
```
docs/content/poc-side-char/
```

- [ ] **Step 2: 네트워크 함수 + 오케스트레이션 구현 추가** — `scripts/poc_side_char_consistency.ts`

```ts
import { writeFileSync, mkdirSync, readFileSync, existsSync } from "node:fs";
import { getImageModelUrl, PAGE_MODEL_PRIMARY, CHARACTER_MODEL_PRIMARY } from "../supabase/functions/_shared/imageModels.ts";

const OUT_DIR = "docs/content/poc-side-char";

export function loadGeminiKey(): string | null {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (existsSync(".env")) {
    for (const line of readFileSync(".env", "utf8").split("\n")) {
      const m = line.match(/^GEMINI_API_KEY=["']?([^"'\n]+)["']?/);
      if (m) return m[1];
    }
  }
  return null;
}

async function generateImage(apiKey: string, model: string, body: unknown): Promise<string> {
  const res = await fetch(getImageModelUrl(model as never), {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`image ${model} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data);
  const b64 = part?.inlineData?.data as string | undefined;
  if (!b64) throw new Error(`no image in response (${model})`);
  return b64;
}

async function judgeArm(apiKey: string, helperLabel: string, imagesB64: string[]): Promise<DriftScore> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  const parts = [
    ...imagesB64.map((data) => ({ inlineData: { mimeType: "image/png", data } })),
    { text:
      `이 이미지들은 한 그림책의 서로 다른 페이지에 등장하는 같은 사이드 캐릭터 "${helperLabel}"입니다. ` +
      `페이지 간 외형이 얼마나 달라지는지(드리프트) 축별 0-5로 채점하세요. 0=모든 페이지에서 완전히 동일, 5=완전히 다른 인물. ` +
      `signature = 시그니처 요소(안경·머리핀·장화 등 고정 소품) 유지도. ` +
      `JSON만 출력: {"hair":n,"face":n,"outfit":n,"signature":n}` },
  ];
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json" } }),
  });
  if (!res.ok) throw new Error(`judge HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const raw = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p?.text).filter(Boolean).join("") || "{}";
  return parseJudgeScores(raw);
}

export async function runPoc(apiKey: string, seed = 0, passes = 3) {
  mkdirSync(OUT_DIR, { recursive: true });
  const { book, helperLabel, heroName } = simulateFriendshipBook(seed);
  const helperPages = findHelperPages(book.outline20, helperLabel);
  if (helperPages.length === 0) throw new Error(`helper "${helperLabel}" 등장 페이지 0 — seed 변경 필요`);

  const main = makeMainCharacter(heroName);
  const storyBible = buildStoryBible(main, "sprout" as WriterLevel, "friendship" as StoryTheme);
  const helperSide = makeHelperSide(helperLabel);

  // 주인공 초상 = 상수(1회 생성, 전 arm·패스 공유)
  const mainPortrait = await generateImage(apiKey, CHARACTER_MODEL_PRIMARY, portraitBody(main.description ?? heroName));
  const mainPart: InlineImagePart = { inlineData: { mimeType: "image/png", data: mainPortrait } };

  const rows: SheetRow[] = [];
  const judgeByArm: Record<"B" | "Bplus", DriftScore[]> = { B: [], Bplus: [] };

  for (const arm of ["B", "Bplus"] as const) {
    for (let pass = 1; pass <= passes; pass++) {
      // B+: 매 패스 helper 초상 새로(재현성 측정)
      const helperPart: InlineImagePart | null = arm === "Bplus"
        ? { inlineData: { mimeType: "image/png", data: await generateImage(apiKey, CHARACTER_MODEL_PRIMARY, portraitBody(HELPER_APPEARANCE.fullDescription)) } }
        : null;
      const passImgs: string[] = [];
      for (const { page, beat } of helperPages) {
        const prompt = buildArmPagePrompt(main, storyBible, helperSide, page, beat, arm);
        const refParts = helperPart ? [mainPart, helperPart] : [mainPart];
        const img = await generateImage(apiKey, PAGE_MODEL_PRIMARY, buildImageRequestBody(prompt, refParts));
        const file = `${arm}_pass${pass}_p${page}.png`;
        writeFileSync(`${OUT_DIR}/${file}`, Buffer.from(img, "base64"));
        rows.push({ arm, pass, page, file });
        passImgs.push(img);
        console.log(`  ✓ ${file}`);
      }
      judgeByArm[arm].push(await judgeArm(apiKey, helperLabel, passImgs));
    }
  }

  writeFileSync(`${OUT_DIR}/index.html`, buildComparisonSheetHtml(rows, helperLabel));
  const bOk = armIsConsistent(judgeByArm.B);
  const bPlusOk = armIsConsistent(judgeByArm.Bplus);
  console.log("\n" + JSON.stringify({
    helperLabel, helperPages: helperPages.map((p) => p.page),
    judgeByArm, bOk, bPlusOk,
    decision: decideOutcome(bOk, bPlusOk),
    sheet: `${OUT_DIR}/index.html`,
  }, null, 2));
}

// ── 가드된 main (import 시 실행 안 됨) ──
const invokedDirectly = !!process.argv[1] && import.meta.url === `file://${process.argv[1]}`;
if (invokedDirectly) {
  const apiKey = loadGeminiKey();
  if (!apiKey) {
    console.error("GEMINI_API_KEY 없음 — .env에 `GEMINI_API_KEY=...` 추가 후 재실행.");
    process.exit(1);
  }
  const seed = Number(process.argv[2] ?? "0");
  const passes = Number(process.argv[3] ?? "3");
  await runPoc(apiKey, seed, passes);
}
```

> 파일 상단 import에 `WriterLevel`, `StoryTheme`가 이미 Task 2에서 추가됨 — 중복 없이 병합.

- [ ] **Step 3: import-안전성 확인 (키 없이)**

Run: `node --test scripts/poc_side_char_consistency.test.ts`
Expected: PASS (6 tests 전부) — 네트워크 코드 추가 후에도 import 시 fetch 실행 안 됨(가드) 확인.

- [ ] **Step 4: 키 없을 때 가드 확인**

Run: `GEMINI_API_KEY= node scripts/poc_side_char_consistency.ts` (셸 키 비우고, .env에도 없을 때)
Expected: `GEMINI_API_KEY 없음 — ...` 출력 + exit 1. 네트워크 호출 0.

- [ ] **Step 5: 커밋**

```bash
git add scripts/poc_side_char_consistency.ts .gitignore
git commit -m "feat(poc): 네트워크 계층+오케스트레이션(키 가드) + 출력 gitignore"
```

- [ ] **Step 6: 실생성 실행 (GEMINI_API_KEY 확보 후 — 사람이 키 준비)**

Run: `node scripts/poc_side_char_consistency.ts 0 3`
Expected:
- `docs/content/poc-side-char/`에 `{B,Bplus}_pass{1..3}_p{page}.png` + `index.html` 생성.
- stdout에 `judgeByArm` 점수·`decision` 1문장·`sheet` 경로 JSON.
- 실패 시(503/타임아웃) seed·passes 조정 또는 재실행(백엔드 재시도 없음 — 빠른 실패 설계).

- [ ] **Step 7: 육안 1차 검수 (북극성)**

- `docs/content/poc-side-char/index.html`를 브라우저로 오픈 → arm×pass helper 크롭 나란히.
- 편집장 판정: "helper가 책 전체·패스 간 같은 친구로 즉시 인지되나?" + judge 점수와 대조.
- (선택) 공유용 Artifact 필요 시: 이미지 다운스케일 후 data-URI 임베드 버전 별도 생성(현재 로컬 HTML은 상대참조라 공유 불가).

- [ ] **Step 8: 결론 기록**

- §2 결정 규칙에 따라 결론 1문장 + 다음 액션(orphan 배선 / B+ 설계 / C 에스컬레이트) 확정.
- BACKLOG 🟣 "사이드 인물 일관성" 항목·`C3.3 orphan 정리` 항목 갱신, 메모리 반영.

---

## Self-Review

**Spec coverage (spec §별 대조):**
- §2 질문·결정 규칙 → Task 4 `decideOutcome`·`armIsConsistent`, Task 6 Step 8. ✅
- §2 출고 게이트(Tier-2) → `decideOutcome` 문구에 "Tier-2 후" 명시, Step 8 결론. ✅
- §3 C 보류 → 계획 전체가 B/B+만. ✅
- §4 단일 변수 격리 → Task 2(동일 helper 텍스트)·Task 3(참조 파트 수만 차이)·Task 6(동일 main 초상 공유). ✅
- §4 friendship·helper 등장 페이지 전부·3패스 → Task 1·Task 6 루프. ✅
- §4 손 저작 외형 → Task 2 `HELPER_APPEARANCE`. ✅
- §4 채점(육안 1차 + Vision judge, signature 우선) → Task 5 시트·Task 6 `judgeArm`(signature 축)·Step 7. ✅
- §5 재사용 자산·제품 미변경 → import만, 배선 0. ✅
- §6 4.5MB 상한 → 초상 실측 max 1.24MB(spec 근거)라 참조 2장도 여유, 별도 코드 불요. ✅
- §7 산출물 → Step 6 stdout JSON + Step 7 시트. ✅

**Placeholder scan:** "TBD/TODO/적절히" 없음. 모든 코드 블록 완결. 리스크 대체 코드도 인라인 제공(Task 2). ✅

**Type consistency:** `InlineImagePart`(Task 3) → Task 6 `mainPart`/`helperPart` 사용 일치. `DriftScore`(Task 4) → `judgeArm`/`armIsConsistent` 반환·소비 일치. `SheetRow`(Task 5) → `runPoc` `rows` 일치. `buildArmPagePrompt`/`buildImageRequestBody`/`simulateFriendshipBook`/`findHelperPages` 시그니처 태스크 간 동일. ✅

**미확인 위험(실행 시 확정):**
- `image.ts`의 node import 안전성(Task 2 리스크 노트에 대체 코드).
- `renderAuthoredTurn`/`buildAuthoredBookOutputs` 실제 시그니처(Task 1 Step 4 노트 — `gen_book_preview.ts`가 소비 중이라 낮음).
- `scripts/*.test.ts`가 `npm test`(=`node --test`) 글롭에 포함되는지 — 포함되면 게이트 자동 검증, 아니면 파일 지정 실행으로 검증(양쪽 다 통과 목표).
