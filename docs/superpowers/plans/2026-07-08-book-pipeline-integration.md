# Companion 북 파이프라인 연동 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** companion(sprout) 완주 세션의 요약·제목·아웃라인·factPack을 팔레트 저작물의 결정론 조립으로 산출 — 완주 후 LLM 콜 3→0, 요약 팝업 즉시. 산문화(generate-story-pages)만 LLM 유지.

**Architecture:** `chat-summary-titles`에 companionNative 결정론 분기 신설 — 신규 모듈 `companionBook.ts`가 `SeedEpisode` 북 필드(summaries·titles·bookIntro/Ending·beatOverrides)와 기저작 챗 문장으로 응답 계약(필드 구성) 그대로를 조립한다. 점검 4(결말 노출·childName·제목 전환·구 LLM 경로)는 선행 코드 태스크로 처리.

**Tech Stack:** Deno Edge Functions(supabase/functions), 순수 로직 node:test(`npm test` = `node --test`), 타입 게이트 `npm run typecheck`(= tsc -p tsconfig.app.json).

**Spec:** `docs/superpowers/specs/2026-07-08-book-pipeline-integration-design.md`

## Global Constraints

- **Strong/OFF byte-동일**: `companionNative`(= `isCompanionChatEnabled()` && sprout) 분기 안쪽만 변경. non-companion 경로 코드 무변경 (Task 6의 D10 블록 제거는 companion 전용 dead code라 예외 — diff에 명시).
- **응답 계약 무변경**: chat-summary-titles 응답 필드 구성(`summary_ko`/`summary`/`factPack`/`outline20`/`titleSuggestions`/`consistencyChecks`/`storyBible`/`storyAnalysis`/`enrichedPages`/`outlineValidation`) 그대로.
- **아이 노출 문장 규칙** (summary·titles — outline beat는 LLM 입력이라 제외): 대시(—) 금지 [K1], 금지어("선택"/"골라"/무서운 표현/추상 감정어) 0, 4-6세 어휘, {이름} 치환은 **서버 조립 시점** — 프론트에 토큰 노출 0.
- **{이름} 부재 폴백**: `childName`이 없으면 이름 토큰은 주인공 이름(`character.name`)으로 치환. 제목 3개 중 ≥1개는 저작 시점부터 이름 토큰 없는 제목.
- **페이지-phase 분배 단일 소스**: `getPageDistribution('strong')` (`outlineComposer.ts:22` — A:1-3, B:4-7, C:8-13, D:14-17, E:18-19, F:20). 스펙 §② 표의 2p 슬롯은 이 분배에 정렬한다 (validateOutline20 warning 0 유지).
- gpt-4o 호출부 개수는 **불변 또는 감소만** — Task 10에서 `grep -rEn "['\"]gpt-" supabase/functions/` 전후 비교 (Strong/OFF용 코드는 남고, companion 런타임 도달만 0이 된다).
- 커밋마다 `npm test`(husky 강제), Task 완료 시 `npm run typecheck`. 브랜치 `feat/companion-full-authored`, main 커밋·머지·`supabase functions deploy` 금지 (배포는 사용자 머지 후 — Task 10에서 명령만 안내).
- **실행 모델 가이드** (메모리 model-cost-preference): Task 1-3·9-10 = 기계적(작은 모델 OK), Task 4-6·8 = 일반 코딩, **Task 7(저작)은 상위 모델 필수** — 4-6세 한국어 창작 품질이 편집장 검수 대상.

---

### Task 1: 미리보기 텍스트 잠금 상시화 (점검②)

버그 확정: `VITE_PREVIEW_ASYNC_FLOW` OFF/미설정 환경에서 미결제 상태로 20페이지 전문(결말 포함) 노출 (`PreviewStory.tsx:1090`). 편집장 승인(2026-07-08): 잠금 상시화.

**Files:**
- Modify: `src/pages/PreviewStory.tsx:1085-1091`

**Interfaces:**
- Consumes: `isTextLocked(pageNumber, freePreviewPages, hasPaid)` (`src/lib/previewAsync.ts:35`) — 순수 함수, 이미 유닛 테스트 존재(`src/lib/previewAsync.test.ts:19-23`: 무료 범위 안 false / 밖·미결제 true / 결제 true→false).

- [ ] **Step 1: 잠금 조건에서 플래그 가드 제거**

`src/pages/PreviewStory.tsx`의 TextPage 렌더(1085-1091행)를:

```tsx
                    <TextPage
                      key={`txt-${page.number}`}
                      page={page}
                      totalPages={storyPages.length}
                      /* 텍스트 잠금은 미리보기 async split(flag ON)에서만 — OFF는 글 전부 무료(현행 유지) */
                      isLocked={isPreviewAsyncFlowEnabled() && isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                    />,
```

→ 아래로 교체 (플래그 무관 상시 잠금 — 2026-07-08 편집장 승인, 결말 노출 버그 수정):

```tsx
                    <TextPage
                      key={`txt-${page.number}`}
                      page={page}
                      totalPages={storyPages.length}
                      /* [2026-07-08 결말노출 수정] 텍스트 잠금은 플래그 무관 상시 — 무료범위 밖·미결제면 잠금 */
                      isLocked={isTextLocked(page.number, FREE_PREVIEW_PAGES, hasPaidDigital)}
                    />,
```

`isPreviewAsyncFlowEnabled` import가 이 파일의 다른 곳에서도 쓰이는지 확인 후(쓰임: `:736 foregroundRange` 경로 등) **import는 유지**:

```bash
grep -n "isPreviewAsyncFlowEnabled" src/pages/PreviewStory.tsx
```

- [ ] **Step 2: 게이트 통과 확인**

Run: `npm run typecheck && npm test`
Expected: 둘 다 클린 (isTextLocked 기존 테스트가 잠금 정책을 이미 커버).

- [ ] **Step 3: 배포 env 점검 (보고만 — env 변경 금지)**

Run: `vercel env ls 2>/dev/null | grep -i PREVIEW || echo "vercel CLI 미링크 — 사용자 확인 필요"`
Expected: Production에 `VITE_PREVIEW_ASYNC_FLOW` 존재 여부를 최종 보고에 기재. (코드 수정으로 잠금은 이제 플래그와 무관하지만, async 2+18 생성 플로우 자체는 플래그를 계속 탄다.)

- [ ] **Step 4: Commit**

```bash
git add src/pages/PreviewStory.tsx
git commit -m "fix: preview text lock always on — ending exposure when async flag off"
```

---

### Task 2: childName 정식 편입 + async 플로우 누락 수정 (점검① 코어)

진단 확정 2건: ① `childName`이 두 edge function에서 zod 밖 raw 캐스팅(길이 제한 없음) — `chat-summary-titles/index.ts:56-59`, `generate-story-pages/index.ts:93-96`. ② **async 플로우의 `storyGenRequestBase`(StoryStudio.tsx:1681-1688)에 childName이 아예 없음** — 현재 기본 플로우에서 generate-story-pages는 childName을 못 받는다.

**Files:**
- Modify: `supabase/functions/_shared/validateRequestBody.ts:75-121`
- Modify: `supabase/functions/chat-summary-titles/index.ts:55-59`
- Modify: `supabase/functions/generate-story-pages/index.ts` (destructure 지점 + 93-96)
- Modify: `src/pages/StoryStudio.tsx:1681-1688`

**Interfaces:**
- Produces: `ChatSummaryTitlesBody.childName?: string`(≤100자), `GenerateStoryPagesBody.childName?: string` — 이후 Task 6이 `parsedBody.data.childName`을 소비.

- [ ] **Step 1: 스키마에 childName 추가**

`validateRequestBody.ts` — `chatSummaryTitlesBodySchema`의 `variationSeed` 줄 다음에 (storyQuestionsBodySchema:52와 동일 패턴):

```ts
    /** [북 연동 2026-07-08] 아이(작가) 이름 — {이름} 슬롯 서버 치환용. raw 캐스팅에서 정식 편입. */
    childName: z.string().max(100).optional(),
```

`generateStoryPagesBodySchema`의 `storyLevel` 줄 다음에도 동일 2줄 추가.

- [ ] **Step 2: 두 edge function의 raw 캐스팅 제거**

`chat-summary-titles/index.ts:55-59`를:

```ts
    const { theme, bookLanguage, character, allAnswers, storyLevel, variationSeed } = parsedBody.data;
    const childName = typeof (raw as Record<string, unknown>)?.childName === "string"
      ? (raw as Record<string, unknown>).childName as string
      : undefined;
    console.log("childName present:", !!childName);
```

→

```ts
    const { theme, bookLanguage, character, allAnswers, storyLevel, variationSeed, childName } = parsedBody.data;
    console.log("childName present:", !!childName);
```

`generate-story-pages/index.ts:93-96`도 동일하게: raw 캐스팅 3줄 삭제, 함수 상단 `parsedBody.data` destructure에 `childName` 추가 (`console.log("childName present:", !!childName);` 유지).

- [ ] **Step 3: async 플로우에 childName 탑재**

`StoryStudio.tsx:1681-1688` `storyGenRequestBase` 객체에 한 줄 추가 (chat-summary-titles 호출부 :1332와 동일 조건):

```ts
                    storyLevel: storyLevel || 'sprout',
                    childName: isCompanionChatEnabled() ? (customCharacter?.authorName ?? undefined) : undefined,
                    factPack, outline20, storyBible,
```

- [ ] **Step 4: 잔존 raw 캐스팅 0 확인 + 게이트**

Run: `grep -rn "childName" supabase/functions/ | grep "raw as" ; npm run typecheck && npm test`
Expected: grep 0건, 게이트 클린. (zod가 Deno URL import라 node:test로 스키마 직접 테스트 불가 — 기존 관례(storyQuestionsBodySchema.childName)와 동일 패턴 복제로 갈음.)

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/validateRequestBody.ts supabase/functions/chat-summary-titles/index.ts supabase/functions/generate-story-pages/index.ts src/pages/StoryStudio.tsx
git commit -m "fix: childName into zod schemas + carry through async story-gen flow"
```

---

### Task 3: 제목→PreviewStory 전환 감사 (점검③)

수정 아닌 **감사** 태스크 — finalTitle이 표지·DB까지 손실 없이 도달하는지 코드 추적으로 확정하고, 갭이 한 파일 내 소규모면 즉시 수정, 크면 발견 사항만 보고(플랜에 태스크 추가 제안).

**Files:**
- Read: `src/pages/StoryStudio.tsx:1664-1710`, `src/pages/PreviewStory.tsx` (title 소비 전부)

- [ ] **Step 1: 흐름 추적**

```bash
grep -n "finalTitle\|storyTitle\|final_title\|bookTitle" src/pages/StoryStudio.tsx src/pages/PreviewStory.tsx src/lib/storyPersistence.ts
```

확인할 체인 (각 링크에 file:line 증거 남기기):
1. Dialog `finalTitle = customTitle.trim() || selectedTitle` (`StoryStudio.tsx:1669`)
2. → `sessionStorage.storyGenRequestBase.finalTitle` (`:1682`)
3. → PreviewStory가 읽어 `bookTitle`/`storyTitle` state로 (`PreviewStory.tsx:743,760` 부근)
4. → `CoverPage title={storyTitle}` (`:1075`) + `BackCover` (`:1095`)
5. → DB 영속화 시 `final_title` (`:375` 재방문 로드와 대칭인지)

- [ ] **Step 2: 판정 기준으로 대조**

- [ ] 직접입력·선택 제목 모두 표지에 렌더되는가
- [ ] 재방문(`/preview/:id`) 시 같은 제목이 로드되는가 (`final_title ?? title` 순서, `:375`)
- [ ] 제목이 비어 도달하는 경로가 있는가 (기본값 "나만의 동화책" 폴백 지점)
- [ ] Task 6 이후 저작 제목은 서버 치환 완료본이므로 프론트에 `{이름}` 토큰 도달 불가 — 토큰 처리 코드가 프론트에 필요 없음을 확인

- [ ] **Step 2b: 이름·테마·시드 전송 사이트 전수 감사 (spec 점검①-c·d)**

```bash
grep -n "variationSeed\|storyTheme\|childName" src/pages/StoryStudio.tsx | grep -n "body\|RequestBase\|fetch" ; grep -n "variationSeed" src/pages/StoryStudio.tsx
```

- [ ] `variationSeed`가 story-questions·chat-summary-titles에 실리고 resume 시 DB 복원(`:1194`)되는가 — generate-story-pages엔 의도적 부재(아웃라인에 물질화 완료) 확인
- [ ] `theme` 문자열이 세 함수 payload에 일관 전송되는가
- [ ] `optionId`가 generate-story-pages까지 실리지만 소비 0건인 사실(죽은 페이로드)을 감사 노트에 기재 — 제거는 cleanup 라운드(Non-goal), 이 라운드는 문서화만

- [ ] **Step 3: 갭 처리**

소규모 갭(예: 폴백 순서 오류) → 이 태스크에서 수정 + `npm run typecheck && npm test` + 커밋. 갭 없음/대규모 → 감사 노트를 최종 보고 `[영향 분석]`에 기재하고 무커밋 종료.

```bash
git add -A && git commit -m "fix: title handoff gap found in audit (있을 때만)"
```

---

### Task 4: 팔레트 북 필드 + subNameTokens 추출 + 요약/제목 접근자·폴백

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionPalette.ts:157-181` (SeedEpisode 타입)
- Modify: `supabase/functions/_shared/prompts/companionTemplates.ts:174-179` (sub 추출)
- Create: `supabase/functions/_shared/prompts/companionBook.ts`
- Test: `supabase/functions/_shared/prompts/companionBook.test.ts`

**Interfaces:**
- Produces:
  - `SeedEpisode.summaries?: [string, string]`, `titles?: [[string,string,string],[string,string,string]]`, `bookIntro?: [string,string]`, `bookEnding?: [string,string]`, `beatOverrides?: Partial<Record<number, [string,string]>>`
  - `subNameTokens(s: string, childName: string, heroName: string): string` (companionTemplates.ts에서 export — 기존 인라인 sub와 동일 동작)
  - `bookSummaryFor(theme: string, seed: number, bi: 0|1): string`, `bookTitlesFor(theme, seed, bi): [string,string,string]` (companionBook.ts — 미저작 시 결정론 기계 폴백, LLM 아님)

- [ ] **Step 1: 실패하는 테스트 작성**

`companionBook.test.ts` 신규:

```ts
/**
 * companionBook.test.ts — [북 연동 spec 2026-07-08 §①] 요약/제목 접근자 + 이름 치환.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { bookSummaryFor, bookTitlesFor } from "./companionBook.ts";
import { subNameTokens } from "./companionTemplates.ts";

test("subNameTokens: 호격 조사 + 일반 치환", () => {
  assert.equal(subNameTokens("{이름:호격}, {주인공}랑 놀자! {이름} 최고!", "민준", "별이"),
    "민준아, 별이랑 놀자! 민준 최고!");
  assert.equal(subNameTokens("{이름:호격}!", "하나", "별이"), "하나야!");
});

test("bookSummaryFor: 미저작 테마도 비어있지 않은 결정론 문장 (금지 토큰 없음)", () => {
  for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    const s = bookSummaryFor("adventure", seed, bi);
    assert.ok(s.trim().length > 0);
    assert.ok(!s.includes("undefined") && !s.includes("null"));
    assert.equal(bookSummaryFor("adventure", seed, bi), s); // 결정론
  }
});

test("bookTitlesFor: 3개, 첫 어절 비중복, ≥1개는 이름 토큰 없음", () => {
  for (const theme of ["adventure", "magic"]) for (let seed = 0; seed < 4; seed++) for (const bi of [0, 1] as const) {
    const ts = bookTitlesFor(theme, seed, bi);
    assert.equal(ts.length, 3);
    const firsts = ts.map((t) => t.split(/\s+/)[0]);
    assert.equal(new Set(firsts).size, 3, `${theme}/s${seed}/${bi} 제목 첫 어절 중복: ${firsts}`);
    assert.ok(ts.some((t) => !t.includes("{이름}")), `${theme}/s${seed}/${bi} 무이름 제목 없음`);
  }
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/companionBook.test.ts`
Expected: FAIL (companionBook.ts 없음 / subNameTokens 미export).

- [ ] **Step 3: SeedEpisode 타입 확장**

`companionPalette.ts`의 `SeedEpisode` 타입(157-181행), `farewells` 필드 다음에 추가:

```ts
  // ── [북 연동 spec 2026-07-08 §①] 완주 후 산출물 — 에피소드(시드×A/B branch) 소유 ──
  /** 완주 요약 — Dialog 팝업 본문. branch별 2-3문장, 선택 종속 내용(조력자·해결 방식) 금지. {이름}·{주인공} 토큰 허용. */
  summaries?: [string, string];
  /** 제목 3개 × branch. 첫 어절 서로 비중복, ≥1개는 이름 토큰 없음, 대시 금지 [K1]. */
  titles?: [[string, string, string], [string, string, string]];
  /** 책 도입 비트(p1) — 무대·주인공 소개, 서술형 1-2문장. branch별. (LLM 입력 — 챗 구어체 아님) */
  bookIntro?: [string, string];
  /** 책 결말 비트(p20) — 하루의 닫힘. branch별 서술형. */
  bookEnding?: [string, string];
  /** 아웃라인 비트 지목수정 승격분 — 페이지번호(1-20) → branch별 비트. 조립 기본값 override. */
  beatOverrides?: Partial<Record<number, [string, string]>>;
```

- [ ] **Step 4: subNameTokens 추출 (동작 불변 리팩터)**

`companionTemplates.ts:174-179`의 인라인 `sub`를 export 함수로 승격 — 파일 하단(renderAuthoredTurn 위쪽 아무 곳)에:

```ts
/** [북 연동 2026-07-08] {이름}/{주인공} 토큰 치환 — 챗 렌더러와 북 조립이 공유 (치환 규칙 단일 소스). */
export function subNameTokens(s: string, childName: string, heroName: string): string {
  return s.replace(/\{이름:호격\}/g, josa(childName, "아/야"))
    .replace(/\{주인공:이야\}/g, josa(heroName, "이야/야"))
    .replace(/\{이름\}/g, childName)
    .replace(/\{주인공\}/g, heroName);
}
```

`renderAuthoredTurn` 내부(174-179행)는:

```ts
  const sub = (s: string) => subNameTokens(s, childName, heroName);
```

- [ ] **Step 5: companionBook.ts 접근자 + 폴백**

```ts
/**
 * companionBook.ts — [북 연동 spec 2026-07-08] 완주 산출물(요약·제목·아웃라인·factPack) 결정론 조립.
 * 챗과 같은 원칙: 모든 문장 = 팔레트 저작물. LLM 0콜. 미저작 필드는 결정론 기계 폴백(저작 라운드에서 대체).
 */
import {
  paletteV2For, episodeFor, epGoalIdx, goalPairForSeed,
  type SeedEpisode,
} from "./companionPalette.ts";
import { josa } from "../koreanJosa.ts";

/** 요약 — 에피소드 소유(spec §①). 미저작 폴백: 상황+목표 기계 조립(이름 토큰 없이 — josa 안전). */
export function bookSummaryFor(theme: string, seed: number, bi: 0 | 1): string {
  const ep: SeedEpisode | undefined = episodeFor(theme, seed);
  if (ep?.summaries) return ep.summaries[bi];
  const g = goalPairForSeed(theme, seed)[bi];
  const bg = paletteV2For(theme).backgrounds[((seed % 4) + 4) % 4];
  const situation = ep?.situation ?? `${bg}에서 아주 특별한 하루가 시작됐어.`;
  return `${situation} 우리는 ${josa(g.label, "을/를")} 해내려고 힘을 모았어. 오늘의 모험이 한 권의 그림책이 됐어!`;
}

/** 제목 3개 — 경로(시드×branch) 소유. 미저작 폴백: goal label 변형 3종. */
export function bookTitlesFor(theme: string, seed: number, bi: 0 | 1): [string, string, string] {
  const ep = episodeFor(theme, seed);
  if (ep?.titles) return ep.titles[bi];
  const g = goalPairForSeed(theme, seed)[bi];
  return [`{이름}의 ${g.label}`, `반짝반짝 ${g.label}`, `우리 함께 ${g.label}`];
}
```

(참고 1: `epGoalIdx` import는 Task 5에서 사용 — 이 태스크에선 import를 `paletteV2For, episodeFor, goalPairForSeed, type SeedEpisode`로만 하고 Task 5에서 추가한다.)

(참고 2 ⚠️: `josa`가 "을/를" pair를 지원하는지 `supabase/functions/_shared/koreanJosa.ts`에서 먼저 확인 — 없으면 기존 "아/야" 패턴과 동일하게 pair 추가 + `koreanJosa.test.ts`에 케이스(`josa("보물", "을/를") === "보물을"`, `josa("나비", "을/를") === "나비를"`) 추가. Task 5의 "이/가"도 동일.)

- [ ] **Step 6: 통과 확인 + 전체 게이트**

Run: `node --test supabase/functions/_shared/prompts/companionBook.test.ts && npm run typecheck && npm test`
Expected: 신규 3 테스트 PASS, 기존 전체 클린 (subNameTokens 리팩터는 스냅샷 테스트 `companionAuthoredRun.test.ts`가 동작 불변을 증명).

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/_shared/prompts/companionPalette.ts supabase/functions/_shared/prompts/companionTemplates.ts supabase/functions/_shared/prompts/companionBook.ts supabase/functions/_shared/prompts/companionBook.test.ts
git commit -m "feat: SeedEpisode book fields + subNameTokens + summary/title accessors with fallback"
```

---

### Task 5: buildAuthoredBookOutputs — 아웃라인·factPack·분석 결정론 조립

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionBook.ts` (Task 4 산출물에 추가)
- Test: `supabase/functions/_shared/prompts/companionBook.test.ts` (추가)

**Interfaces:**
- Consumes: `deriveGameStateV2(allAnswers, theme, seed)` (`companionGameState.ts:191`), `deriveInjectedMustIncludeV2` (`:217`), 팔레트 접근자 전부, `assignPageRoles(n)` (`../pipeline/storyStructure.ts`), `getPageDistribution('strong')` (`../pipeline/outlineComposer.ts:22`), `subNameTokens` (Task 4).
- Produces:
```ts
export type AuthoredBookInput = {
  theme: string; variationSeed: number; allAnswers: QaPair[];
  childName?: string; heroName?: string;
};
export type AuthoredBookOutputs = {
  summary_ko: string;
  titleSuggestions: [string, string, string];
  outline20: Array<Record<string, unknown>>; // LLM tool 출력과 같은 row shape (하단 참조)
  factPack: Record<string, unknown>;
  consistencyChecks: { hasGoal: boolean; hasConflictSeed: boolean; hasMagicalRule: boolean; hasAbilityArc: boolean; allPhaseCovered: boolean };
  storyAnalysis: StoryAnalysis;
};
export function buildAuthoredBookOutputs(input: AuthoredBookInput): AuthoredBookOutputs;
```
- outline row shape = LLM `create_enhanced_summary` 스키마(`summary.ts`)와 동일: `{ page, phase, beat, emotion, storyAct, tensionLevel, visualMood, nextPageHook, pageRole, causalLink }` — V2 필드(pageRole·causalLink)는 **항상** 채움 (OFF에선 하류가 안 읽음 — 스키마 분기 소멸, spec §②).

- [ ] **Step 1: 실패하는 테스트 작성** (`companionBook.test.ts`에 추가)

```ts
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { getPageDistribution } from "../pipeline/outlineComposer.ts";

/** companionAuthoredRun.test.ts와 동일한 완주 시뮬레이션. */
function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

test("buildAuthoredBookOutputs: 20행·phase 분배·V2 필드 완전체·토큰 잔존 0", () => {
  const allAnswers = playAnswers("magic", 1, 0);
  const book = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers, childName: "민준", heroName: "별이" });
  assert.equal(book.outline20.length, 20);
  const dist = getPageDistribution("strong");
  for (const row of book.outline20 as Array<{ page: number; phase: string; beat: string; pageRole?: string; causalLink?: string; tensionLevel?: number }>) {
    assert.ok(dist[row.phase as keyof typeof dist].includes(row.page), `p${row.page} phase ${row.phase} 분배 불일치`);
    assert.ok(row.beat.trim().length > 0, `p${row.page} 빈 beat`);
    assert.ok(row.pageRole && row.causalLink && row.tensionLevel, `p${row.page} V2 필드 누락`);
  }
  const all = JSON.stringify(book);
  for (const banned of ["{이름}", "{주인공}", "undefined", "null"]) {
    assert.ok(!all.includes(banned), `금지 토큰 잔존: ${banned}`);
  }
});

test("buildAuthoredBookOutputs: mustInclude 커버리지 1.0 (조립이 계약을 보장)", () => {
  for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
    const allAnswers = playAnswers(theme, 0, 1);
    const must = deriveInjectedMustIncludeV2(allAnswers, theme, 0);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: 0, allAnswers, childName: "민준", heroName: "별이" });
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat).join(" ");
    for (const m of must) assert.ok(beats.includes(m), `${theme}: mustInclude "${m}" 미포함`);
    assert.deepEqual((book.factPack as { mustInclude: string[] }).mustInclude, must);
  }
});

test("buildAuthoredBookOutputs: 결정론 + 이름 부재 폴백(주인공 이름 치환)", () => {
  const a = playAnswers("nature", 2, 1);
  assert.deepEqual(
    buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
    buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
  );
  const noName = buildAuthoredBookOutputs({ theme: "nature", variationSeed: 2, allAnswers: a, heroName: "별이" });
  assert.ok(!JSON.stringify(noName).includes("{이름}"));
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/companionBook.test.ts`
Expected: FAIL — `buildAuthoredBookOutputs` 미정의.

- [ ] **Step 3: 조립 구현** (`companionBook.ts`에 추가 — import 확장 포함)

```ts
import {
  paletteV2For, episodeFor, epGoalIdx, goalPairForSeed, helperPairForSeed,
  challengeSetV2For, optionById, goalIndexFromId, inviteFor, transitionFor,
  climaxLineFor, farewellLineFor, helperIntroBubble, farewellSignalFor,
  type SeedEpisode, type AuthoredOption, type AuthoredSolution, type ChallengeSetV2,
} from "./companionPalette.ts";
import { subNameTokens } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { assignPageRoles } from "../pipeline/storyStructure.ts";
import { getPageDistribution } from "../pipeline/outlineComposer.ts";
import { josa } from "../koreanJosa.ts";
import type { StoryAnalysis } from "../pipelineTypes.ts";
import type { ChatPhase } from "../types.ts";

const ACT_BY_PHASE: Record<string, 1 | 2 | 3 | 4 | 5> = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 5 };
/** 긴장 곡선 — 위기1 p9, 위기2 p13, 절정 p15(=assignPageRoles climax)와 정렬. */
const TENSION: number[] = [2, 3, 3, 4, 5, 6, 6, 7, 8, 7, 7, 8, 9, 9, 10, 9, 8, 5, 3, 2];
const EMOTIONS: string[] = [
  "peaceful", "curious", "curious", "surprised", "determined", "excited", "joyful",
  "worried", "worried", "brave", "excited", "worried", "brave", "determined",
  "triumphant", "joyful", "proud", "content", "content", "peaceful",
];

export function buildAuthoredBookOutputs(input: AuthoredBookInput): AuthoredBookOutputs {
  const theme = input.theme || "adventure";
  const hero = (input.heroName ?? "").trim() || "우리 친구";
  const child = (input.childName ?? "").trim() || hero; // 이름 부재 → 주인공 이름 (Global Constraints)
  const state = deriveGameStateV2(input.allAnswers, theme, input.variationSeed);
  const palette = paletteV2For(theme);

  // 시드: 1차 = Q1 역파생된 background의 인덱스(대화가 진실), 2차 = 클라이언트 시드 (기존 관례).
  const bgIdx = palette.backgrounds.indexOf(state.background);
  const seed = bgIdx >= 0 ? bgIdx : ((Math.trunc(input.variationSeed) % 4) + 4) % 4;
  const ep: SeedEpisode | undefined = episodeFor(theme, seed);
  const bi = epGoalIdx(theme, seed, state.goalId);
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;

  const goalOpt: AuthoredOption =
    (state.goalId ? (optionById(state.goalId) as AuthoredOption | undefined) : undefined) ??
    goalPairForSeed(theme, seed)[bi];
  const helperOpt: AuthoredOption =
    (state.helperId ? (optionById(state.helperId) as AuthoredOption | undefined) : undefined) ??
    helperPairForSeed(theme, seed)[0];

  // 위기 세트: 에피소드 crisisPick 우선 (renderAuthoredTurn Q5/Q7과 동일 규칙 — 챗과 책이 같은 위기).
  const setFor = (which: 0 | 1): ChallengeSetV2 =>
    (ep ? palette.challengeSets[ep.crisisPick[bi][which]] : undefined) ?? challengeSetV2For(theme, gi, which);
  const set1 = setFor(0);
  const set2 = setFor(1);
  const solOf = (set: ChallengeSetV2, nth: number): AuthoredSolution => {
    const id = state.solutionIds[nth];
    return (id ? set.solutions.find((s) => s.id === id) : undefined) ?? set.solutions[0];
  };
  const sol1 = solOf(set1, 0);
  const sol2 = solOf(set2, 1);

  // 턴 i(0-based) 선택의 value/result — optionId 조회, 레거시(무id)는 답 텍스트.
  const pickedValue = (i: number): string => {
    const a = input.allAnswers[i];
    if (!a) return "";
    const opt = a.optionId ? (optionById(a.optionId) as { value?: string } | undefined) : undefined;
    return (opt?.value ?? a.answer ?? "").trim();
  };
  const pickedResult = (i: number): string => {
    const a = input.allAnswers[i];
    const opt = a?.optionId ? (optionById(a.optionId) as { result?: string } | undefined) : undefined;
    return (opt?.result ?? "").trim();
  };

  const mustInclude = deriveInjectedMustIncludeV2(input.allAnswers, theme, input.variationSeed);
  const goalLabel = state.goal ?? goalOpt.label;
  const helperLabel = state.helper ?? helperOpt.label;

  // ── 아웃라인 비트 20행 — 스펙 §② 턴→페이지 맵 (getPageDistribution 정렬) ──
  // beat는 LLM 장면 지시서(아이 비노출) — 저작 문장 + 팔레트 명사 조립. 대시 허용.
  // mustInclude 커버리지 계약: background(p1)·goal(p5)·helper(p7)·item1(p10)·item2(p13)를 원문 그대로 포함.
  const crisisIntro1 = ep?.crisisIntros?.[bi]?.[0] ?? set1.crisisIntro ?? set1.crisis;
  const crisisIntro2 = ep?.crisisIntros?.[bi]?.[1] ?? set2.crisisIntro ?? set2.crisis;
  const rawBeats: string[] = [
    /* p1  */ ep?.bookIntro?.[bi] ?? `${state.background}. ${hero}와 {이름}의 신나는 하루가 시작된다`,
    /* p2  */ `${inviteFor(theme).bubble} 함께 ${pickedValue(0) || "신나게 놀기"} — 웃음과 설렘`,
    /* p3  */ `${ep?.sense ?? "저 앞에서 낯선 낌새가 느껴진다"} ${pickedValue(1)}`,
    /* p4  */ `${ep?.situation ?? `${josa(goalLabel, "이/가")} 눈앞에 나타난다`} — 놀라움`,
    /* p5  */ `${goalOpt.introFrag ?? `${josa(goalLabel, "이/가")} 우리를 기다린다`} 우리는 ${goalLabel}(${goalOpt.value})를 결심한다`,
    /* p6  */ `${ep?.goalResults?.[bi] ?? pickedResult(2) || "목표를 향한 첫걸음"} — 각오와 두근거림`,
    /* p7  */ `${helperIntroBubble(theme, seed)} ${helperLabel}(${helperOpt.value})와 함께 간다`,
    /* p8  */ `${transitionFor(theme, "S3")} 공기가 살짝 달라진다 — 긴장 예고`,
    /* p9  */ `${crisisIntro1} 첫 번째 위기: ${set1.crisis}`,
    /* p10 */ `${josa(sol1.item, "을/를")} 써서 ${sol1.value} — ${sol1.result ?? pickedResult(4) || "휴, 해냈다!"}`,
    /* p11 */ `${ep?.glimpses?.[bi] ?? "다음 할 일이 눈에 들어온다"} ${pickedValue(5)}`,
    /* p12 */ `${transitionFor(theme, "S4")} — 다시 긴장이 차오른다`,
    /* p13 */ `${crisisIntro2} 두 번째 위기: ${set2.crisis}. ${josa(sol2.item, "을/를")} 써서 ${sol2.value}`,
    /* p14 */ `${sol2.result ?? pickedResult(6) || "위기를 넘었다!"} ${josa(goalLabel, "이/가")} 코앞이다 — 바로 그때!`,
    /* p15 */ `${ep?.climaxes?.[bi] ?? climaxLineFor(theme, gi)}`,
    /* p16 */ `해냈다는 기쁨이 터진다 — {이름} 덕분이야! ${pickedResult(7) || "함성과 웃음"}`,
    /* p17 */ `축하 놀이: ${pickedValue(7) || "신나게 축하하기"} — 온몸으로 기뻐한다`,
    /* p18 */ `${ep?.echoes?.[bi] ?? transitionFor(theme, "S5")} ${pickedValue(8)}`,
    /* p19 */ `${ep?.farewells?.[bi] ?? farewellLineFor(theme, gi)}`,
    /* p20 */ ep?.bookEnding?.[bi] ?? `${farewellSignalFor(theme)} ${pickedValue(9) || "따뜻한 작별 인사"} — 오늘의 모험을 안고 하루가 포근하게 닫힌다`,
  ];
  const beats = rawBeats.map((b, i) => ep?.beatOverrides?.[i + 1]?.[bi] ?? b);

  const CAUSAL: string[] = [
    "이야기의 시작",
    "무대에 도착했기 때문",
    "놀던 중 낯선 낌새를 느꼈기 때문",
    "낌새를 따라가 상황을 마주했기 때문",
    "상황을 보고 돕기로 마음먹었기 때문",
    "목표를 결심했기 때문",
    "혼자보다 함께가 든든하기 때문",
    "길을 나섰기 때문",
    "긴장이 현실이 됐기 때문",
    "포기하지 않고 방법을 찾았기 때문",
    "위기를 넘어 한 걸음 나아갔기 때문",
    "목표에 가까워졌기 때문",
    "마지막 고비가 남았기 때문",
    "두 번째 위기도 이겨냈기 때문",
    "아이의 행동이 목표를 닫았기 때문",
    "목표가 이루어졌기 때문",
    "기쁨을 나누고 싶기 때문",
    "신나게 논 뒤의 여운 때문",
    "오늘 하루를 되짚었기 때문",
    "작별의 시간이 왔기 때문",
  ];

  const dist = getPageDistribution("strong");
  const phaseOf = (page: number): ChatPhase =>
    (Object.entries(dist).find(([, pages]) => pages.includes(page))?.[0] ?? "F") as ChatPhase;
  const roles = assignPageRoles(20);
  const sub = (s: string) => subNameTokens(s, child, hero);

  const outline20 = beats.map((beat, i) => {
    const page = i + 1;
    const phase = phaseOf(page);
    return {
      page, phase, beat: sub(beat), emotion: EMOTIONS[i],
      storyAct: ACT_BY_PHASE[phase], tensionLevel: TENSION[i],
      visualMood: page <= 3 ? "setup" : page <= 13 ? "rising" : page <= 17 ? "climax" : "resolution",
      nextPageHook: page % 2 === 0 && page < 20,
      pageRole: roles[i], causalLink: CAUSAL[i],
    };
  });

  // ── factPack — LLM 스키마(summary.ts)와 같은 키 구성. V2 필드 항상 채움. ──
  const factPack: Record<string, unknown> = {
    protagonistGoal: goalOpt.value,
    dream: goalOpt.value,
    keyLocations: [state.background],
    keyCharacters: [
      { name: hero, role: "other", trait: "용감하고 호기심 많은 주인공" },
      { name: helperLabel, role: "helper", trait: helperOpt.value },
    ],
    conflictSeed: set1.crisis,
    childPreferences: { likes: [pickedValue(0), pickedValue(7)].filter(Boolean), dislikes: [] },
    mustInclude,
    ...(theme === "magic" ? { magicalRule: `${sol1.item}과 ${sol2.item}의 마법은 아이의 용기로 완성된다` } : {}),
    storySpine: {
      goal: goalOpt.value,
      setup: ep?.situation ?? `${state.background}에서 모험이 시작된다`,
      incitingIncident: ep?.sense ?? set1.crisis,
      conflict: `${set1.crisis}. 그리고 ${set2.crisis}`,
      attempts: [sol1.value, sol2.value],
      climax: ep?.climaxes?.[bi] ?? climaxLineFor(theme, gi),
      payoff: ep?.echoes?.[bi] ?? `${goalLabel} 목표가 이루어진다`,
      coda: ep?.farewells?.[bi] ?? farewellLineFor(theme, gi),
    },
    protagonistPersonality: "용감하고 다정하다 — 말보다 행동으로 보여준다",
    childElements: mustInclude,
  };

  const storyAnalysis: StoryAnalysis = {
    locations: [state.background],
    protagonists: [hero],
    sideCharacters: [helperLabel],
    objects: [sol1.item, sol2.item],
    actions: [pickedValue(0), goalOpt.value, pickedValue(5), pickedValue(7)].filter(Boolean),
    emotions: ["excited", "joyful"] as StoryAnalysis["emotions"],
    primaryArousal: "high",
    primaryEnergyDirection: "outward",
    visualMetaphors: [],
    mustInclude,
    dream: goalOpt.value,
    conflictSeed: set1.crisis,
  };

  return {
    summary_ko: sub(bookSummaryFor(theme, seed, bi)),
    titleSuggestions: bookTitlesFor(theme, seed, bi).map(sub) as [string, string, string],
    outline20,
    factPack,
    consistencyChecks: {
      hasGoal: true, hasConflictSeed: true,
      hasMagicalRule: theme === "magic", hasAbilityArc: false, allPhaseCovered: true,
    },
    storyAnalysis,
  };
}
```

타입 2개(`AuthoredBookInput`, `AuthoredBookOutputs`)는 Interfaces 블록의 정의를 파일 상단에 그대로 추가.

⚠️ 구현 중 확인 2건 (컴파일이 잡아줌): ① `assignPageRoles` 반환 타입이 `string[]`이 아니면 `roles[i]`를 `String(roles[i])`로. ② `josa`가 "을/를"·"이/가" pair를 지원하는지 `koreanJosa.ts`에서 확인 — 없으면 pair 추가(기존 "아/야" 패턴과 동일)하고 `koreanJosa.test.ts`에 케이스 추가.

- [ ] **Step 4: 통과 확인 + 전체 게이트**

Run: `node --test supabase/functions/_shared/prompts/companionBook.test.ts && npm run typecheck && npm test`
Expected: 신규 테스트 전부 PASS (커버리지 1.0은 beat 템플릿이 mustInclude 원문을 품도록 설계됨 — 실패하면 beat 템플릿의 해당 페이지에 원문 문자열 추가), 기존 전체 클린.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/prompts/companionBook.ts supabase/functions/_shared/prompts/companionBook.test.ts supabase/functions/_shared/koreanJosa.ts supabase/functions/_shared/koreanJosa.test.ts
git commit -m "feat: buildAuthoredBookOutputs — deterministic outline/factPack/analysis assembly"
```

---

### Task 6: chat-summary-titles 결정론 분기 + 구 LLM 경로 우회 (점검④) + 프론트 문구

**Files:**
- Modify: `supabase/functions/chat-summary-titles/index.ts:92-127`
- Modify: `supabase/functions/generate-story-pages/index.ts` (beat-enrich 게이트, ~123행)
- Modify: `src/pages/StoryStudio.tsx:1301-1304`

**Interfaces:**
- Consumes: `buildAuthoredBookOutputs` (Task 5), `enrichOutline20`/`validateOutline20`(기존 import 유지), `buildStoryBible`(기존).

- [ ] **Step 1: companionNative 결정론 분기 삽입 + D10 블록 제거**

`chat-summary-titles/index.ts` — import에 추가:

```ts
import { buildAuthoredBookOutputs } from "../_shared/prompts/companionBook.ts";
```

92-101행의 D10 블록(`companionNative` 계산 + `mustIncludeOverride` + console.log)을 **아래로 교체** (storyBible 조립 직후):

```ts
    // [북 연동 spec 2026-07-08] companion(sprout) 완주 = 결정론 조립, LLM 0콜 (~0.5s — 요약 팝업 즉시).
    // 레거시 no-optionId 세션도 내부 휴리스틱 파생으로 같은 경로 (LLM 폴백 없음). Strong/OFF는 아래 기존 경로.
    const companionNative = isCompanionChatEnabled() && storyLevel === "sprout";
    if (companionNative) {
      const book = buildAuthoredBookOutputs({
        theme: (theme as string) || "adventure",
        variationSeed: variationSeed ?? 0,
        allAnswers,
        childName,
        heroName: (character as MainCharacter | null)?.name,
      });
      const enrichedPages = enrichOutline20(
        book.outline20 as Parameters<typeof enrichOutline20>[0],
        book.storyAnalysis,
      );
      const outlineValidation = validateOutline20(
        book.outline20 as Parameters<typeof validateOutline20>[0],
        book.storyAnalysis,
      );
      console.log("[book-authored] deterministic outputs:", JSON.stringify({
        titles: book.titleSuggestions,
        mustIncludeCoverage: outlineValidation.mustIncludeCoverage.toFixed(2),
      }));
      return successResponse({
        summary_ko: book.summary_ko,
        factPack: book.factPack,
        outline20: book.outline20,
        titleSuggestions: book.titleSuggestions,
        consistencyChecks: book.consistencyChecks,
        storyBible,
        storyAnalysis: book.storyAnalysis,
        enrichedPages,
        outlineValidation,
        summary: book.summary_ko, // legacy alias — 기존 응답 계약 유지
      });
    }
```

이어서 103-127행의 `analyzeStoryAnswers` 호출에서 `mustIncludeOverride` 인자 줄만 삭제 (이제 항상 undefined였던 값 — `storyAnalyzer.ts`의 옵셔널 파라미터 시그니처는 무변경). `deriveInjectedMustIncludeV2` import는 제거.

⚠️ `OPENAI_API_KEY` 체크(65-68행)는 결정론 분기보다 위에 있음 — **분기 아래로 이동**시켜 companion 경로가 키 없이도 동작하게 (Strong/OFF 경로 직전).

- [ ] **Step 2: generate-story-pages beat-enrich를 companion에서 우회**

`generate-story-pages/index.ts` beat-enrich 게이트(~123행):

```ts
    if (
      isBeatEnrichEnabled() &&
      storyLevel === "sprout" &&
```

→ (저작 아웃라인에 enrich 불필요 — Strong엔 sprout 조건이 이미 막고 있어 실질 companion 전용 우회):

```ts
    if (
      isBeatEnrichEnabled() &&
      storyLevel === "sprout" &&
      !isCompanionChatEnabled() && // [북 연동 2026-07-08] 저작 아웃라인은 enrich 불필요 (beat=저작물)
```

파일 상단 featureFlags import에 `isCompanionChatEnabled` 추가.

- [ ] **Step 3: 완주 toast 문구 — 대기 안내 제거**

`StoryStudio.tsx:1301-1304`:

```ts
        toast({
          title: `${totalQuestions}개 질문 완료!`,
          description: "이야기 요약과 제목을 만들고 있어요...",
        });
```

→

```ts
        toast({
          title: `${totalQuestions}개 질문 완료!`,
          description: isCompanionChatEnabled()
            ? "우리 이야기가 완성됐어! 제목을 골라 볼까?"
            : "이야기 요약과 제목을 만들고 있어요...",
        });
```

(75s timeout·Dialog·상태 배선 무변경 — spec §③.)

- [ ] **Step 4: 게이트 + 도달 불가 검증**

Run: `npm run typecheck && npm test && grep -c "gpt-" supabase/functions/chat-summary-titles/index.ts`
Expected: 게이트 클린. grep = 기존과 동일 개수(코드 잔존 — Strong/OFF 전용, companion 런타임 도달 0은 Step 1 분기 구조가 증명 + Task 10 실플레이에서 실측).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/chat-summary-titles/index.ts supabase/functions/generate-story-pages/index.ts src/pages/StoryStudio.tsx
git commit -m "feat: deterministic companion book outputs in chat-summary-titles — LLM calls bypassed"
```

---

### Task 7: 마법 테마 북 콘텐츠 저작 + 루브릭 가드 (⚠️ 상위 모델)

마법 테마 `episodes[0..3]`에 `summaries`(8)·`titles`(24)·`bookIntro`(8)·`bookEnding`(8) 저작. **AI 전량 초안 → 편집장 검수는 시트 라운드(Task 9 산출물)에서** — 협업 원칙 그대로.

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionPalette.ts` (magic episodes 4개)
- Test: `supabase/functions/_shared/prompts/companionPalette.test.ts` (가드 추가)

- [ ] **Step 1: 실패하는 가드 테스트 작성** (`companionPalette.test.ts`에 추가)

```ts
test("[북 연동] magic 북 필드 저작 완전성 + 루브릭", () => {
  const p = paletteV2For("magic");
  assert.ok(p.episodes?.length === 4);
  for (const [si, ep] of p.episodes!.entries()) {
    assert.ok(ep.summaries && ep.titles && ep.bookIntro && ep.bookEnding, `magic s${si} 북 필드 누락`);
    for (const bi of [0, 1] as const) {
      const summary = ep.summaries![bi];
      const titles = ep.titles![bi];
      // K1: 아이 노출 문장에 대시 금지 / 금지어 0
      for (const s of [summary, ...titles]) {
        assert.ok(!s.includes("—") && !s.includes("–"), `magic s${si}/${bi} 대시: ${s}`);
        for (const w of ["선택", "골라", "무서", "안도감"]) assert.ok(!s.includes(w), `magic s${si}/${bi} 금지어 ${w}`);
      }
      // 요약: ≤3문장, 선택 종속 내용(조력자 label) 금지
      assert.ok(summary.split(/[.!?…]/).filter((x) => x.trim()).length <= 3, `magic s${si}/${bi} 요약 3문장 초과`);
      for (const h of p.helpers) assert.ok(!summary.includes(h.label), `magic s${si}/${bi} 요약에 조력자 "${h.label}"`);
      // 제목: 3개, 첫 어절 비중복, ≥1 무이름
      assert.equal(new Set(titles.map((t) => t.split(/\s+/)[0])).size, 3, `magic s${si}/${bi} 제목 첫어절 중복`);
      assert.ok(titles.some((t) => !t.includes("{이름}")), `magic s${si}/${bi} 무이름 제목 없음`);
    }
  }
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/companionPalette.test.ts`
Expected: FAIL — magic 북 필드 미저작.

- [ ] **Step 3: 저작** — 규칙 (voice-bible 전 항목 + spec §①):

- 요약: [상황 요지 → 우리가 한 일(goal) → 책이 됐다는 설렘] 2-3문장, 4-6세 어휘, {이름}·{주인공} 허용, 조력자·해결 소품·전진 카드 언급 금지 (에피소드 소유 경계).
- 제목: 경로당 3결 — ① 이름 슬롯형(`{이름}의/와 …`) ② 사건형(에피소드 핵심 명사) ③ 감각/의성어형. 첫 어절 비중복, 대시 금지, 조사 결합이 필요한 슬롯은 `{이름}의`처럼 josa 불변 꼴만 사용.
- bookIntro/bookEnding: 서술형 1-2문장 (LLM 장면 지시서 — 챗 구어체 아님). intro = 무대+주인공+아이 등장, ending = 하루의 닫힘(에피소드 여운 콜백).

**예시 (magic 시드0 — "꺼진 별빛" 에피소드 가정, 실제 에피소드 내용에 맞춰 저작)**:

```ts
      // [북 연동 2026-07-08] 완주 산출물 저작 — spec §① (검수: companion-book-magic.md)
      summaries: [
        "마법 숲의 별빛이 깜깜하게 꺼져 버렸어. {이름}와 {주인공}는 별빛을 반짝 켜 주려고 마법 숲 구석구석을 누볐어. 오늘의 모험이 한 권의 그림책이 됐어!",
        "마법 숲에서 훌쩍훌쩍 우는 요정을 만났어. {이름}와 {주인공}는 요정을 활짝 웃게 해 주려고 힘을 모았어. 오늘의 모험이 한 권의 그림책이 됐어!",
      ],
      titles: [
        ["{이름}의 반짝 별빛 모험", "깜깜 숲을 밝힌 날", "반짝반짝 별빛 대작전"],
        ["{이름}와 눈물 요정", "요정을 웃게 한 날", "까르르 요정의 숲"],
      ],
      bookIntro: [
        "반짝여야 할 마법 숲의 별빛이 오늘따라 깜깜하다. {주인공}와 {이름}가 숲 입구에서 만난다",
        "마법 숲 어딘가에서 훌쩍이는 소리가 들려온다. {주인공}와 {이름}가 소리를 따라 나선다",
      ],
      bookEnding: [
        "다시 반짝이는 별빛 아래에서 마지막 인사를 나눈다. 오늘의 모험을 가슴에 안고 포근하게 잠든다",
        "까르르 웃는 요정의 배웅을 받으며 집으로 돌아간다. 웃음소리가 꿈속까지 따라온다",
      ],
```

시드 1-3도 같은 규칙으로 각 에피소드의 sense/situation/climaxes에 정합하게 저작 (에피소드 내용을 먼저 읽고 쓸 것 — 부품 조립 금지, 스토리 우선).

- [ ] **Step 4: 통과 확인 + 전체 게이트**

Run: `node --test supabase/functions/_shared/prompts/companionPalette.test.ts && npm test && npm run typecheck`
Expected: 가드 PASS + 전체 클린 (`companionBook.test.ts`의 magic 경로가 이제 저작 요약/제목을 사용).

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/prompts/companionPalette.ts supabase/functions/_shared/prompts/companionPalette.test.ts
git commit -m "content(magic): book summaries/titles/intro/ending authored + rubric guards"
```

---

### Task 8: 전수 스냅샷 — 48경로 북 산출물

**Files:**
- Create: `supabase/functions/_shared/prompts/companionBookRun.test.ts`

- [ ] **Step 1: 테스트 작성**

```ts
/**
 * companionBookRun.test.ts — [북 연동 spec 2026-07-08 검증게이트 2] 전수 스냅샷.
 * 6테마 × 시드 0-3 × A/B 완주 → 북 산출물: 금지어·대시·토큰 잔존 0, 제목 계약, outline 무결.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const BANNED = ["선택", "골라", "무서", "안도감", "{이름}", "{주인공}", "undefined", "null"];

function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

test("전수: 48경로 북 산출물 — 조립 무결", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const allAnswers = playAnswers(theme, seed, pick);
    const book = buildAuthoredBookOutputs({ theme, variationSeed: seed, allAnswers, childName: "민준", heroName: "별이" });
    const tag = `${theme}/s${seed}/${pick}`;

    // 아이 노출 문장 (summary·titles): 금지어 + K1 대시
    for (const s of [book.summary_ko, ...book.titleSuggestions]) {
      assert.ok(s.trim().length > 0, `${tag} 빈 문장`);
      for (const b of BANNED) assert.ok(!s.includes(b), `${tag} 금지어 "${b}": ${s}`);
      assert.ok(!s.includes("—") && !s.includes("–"), `${tag} 대시 [K1]: ${s}`);
    }
    assert.equal(new Set(book.titleSuggestions.map((t) => t.split(/\s+/)[0])).size, 3, `${tag} 제목 첫어절 중복`);

    // outline: 20행·빈 비트 0·토큰 잔존 0·커버리지 1.0
    assert.equal(book.outline20.length, 20, tag);
    const beats = (book.outline20 as Array<{ beat: string }>).map((r) => r.beat);
    for (const b of beats) {
      assert.ok(b.trim().length > 0, `${tag} 빈 beat`);
      assert.ok(!b.includes("{이름}") && !b.includes("undefined"), `${tag} beat 토큰/오염: ${b}`);
    }
    const joined = beats.join(" ");
    for (const m of deriveInjectedMustIncludeV2(allAnswers, theme, seed)) {
      assert.ok(joined.includes(m), `${tag} mustInclude 미커버: ${m}`);
    }
  }
});

test("결정론: 같은 (테마,시드,경로) 두 번 = 동일 북 산출물", () => {
  const a = playAnswers("magic", 2, 1);
  assert.deepEqual(
    buildAuthoredBookOutputs({ theme: "magic", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
    buildAuthoredBookOutputs({ theme: "magic", variationSeed: 2, allAnswers: a, childName: "민준", heroName: "별이" }),
  );
});

test("변주: 다른 시드·다른 branch = 다른 요약", () => {
  const s0 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 0, allAnswers: playAnswers("magic", 0, 0), childName: "민준", heroName: "별이" });
  const s1 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 1, allAnswers: playAnswers("magic", 1, 0), childName: "민준", heroName: "별이" });
  const b1 = buildAuthoredBookOutputs({ theme: "magic", variationSeed: 0, allAnswers: playAnswers("magic", 0, 1), childName: "민준", heroName: "별이" });
  assert.notEqual(s0.summary_ko, s1.summary_ko);
  assert.notEqual(s0.summary_ko, b1.summary_ko);
});
```

- [ ] **Step 2: 실행 — 폴백 경로 포함 전 경로 통과 확인**

Run: `node --test supabase/functions/_shared/prompts/companionBookRun.test.ts`
Expected: PASS. 미저작 5테마 폴백 문장이 금지어/대시에 걸리면 **폴백 템플릿(Task 4·5)을 수정**해 통과시킨다 (폴백도 아이 노출 문장 규칙 준수 — 대시 없는 조립).

- [ ] **Step 3: Commit**

```bash
git add supabase/functions/_shared/prompts/companionBookRun.test.ts
git commit -m "test: 48-path exhaustive snapshot for authored book outputs"
```

---

### Task 9: 북 시트 빌더 + 생성 스크립트 + byte 가드

**Files:**
- Create: `supabase/functions/_shared/prompts/companionBookSheet.ts`
- Create: `scripts/gen_companion_book_sheet.ts`
- Create: `supabase/functions/_shared/prompts/companionBookSheet.test.ts`
- Create: `docs/content/companion-book-{adventure,magic,family,friendship,growth,nature}.md` (스크립트 생성물)

**Interfaces:**
- Produces: `buildCompanionBookSheet(theme: string): string` — 결정론 (기존 `buildCompanionSheet` 패턴, `companionSheet.ts:35`).

- [ ] **Step 1: 빌더 작성**

```ts
/**
 * companionBookSheet.ts — 북 산출물 시트(markdown) 빌더. [북 연동 spec 2026-07-08 §⑤]
 * 코드(팔레트+조립)가 단일 진실 — 시트는 생성물. 편집 흐름은 companionSheet.ts와 동일:
 *   사용자가 docs/content/companion-book-{theme}.md 를 고침 → AI가 팔레트(북 필드/beatOverrides)에 반영 →
 *   `node scripts/gen_companion_book_sheet.ts {theme}` 재생성 → 가드 테스트가 미동기 편집을 fail로 잡음.
 */
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { buildAuthoredBookOutputs } from "./companionBook.ts";
import { episodeFor, paletteV2For } from "./companionPalette.ts";

function playAnswers(theme: string, seed: number, pick: 0 | 1): QaPair[] {
  const answers: QaPair[] = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    const c = t.choices[q === 3 ? pick : 0];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return answers;
}

export function buildCompanionBookSheet(theme: string): string {
  const L: string[] = [];
  L.push(`# companion 북 시트 — ${theme} (완주 산출물: 요약·제목·아웃라인)`);
  L.push("");
  L.push("> ⚠️ 이 파일은 팔레트+조립 코드에서 **생성**됩니다. 직접 편집 후에는 AI에게 \"반영해줘\"라고 요청하세요 —");
  L.push("> AI가 팔레트(북 필드·beatOverrides)에 반영하고 `node scripts/gen_companion_book_sheet.ts " + theme + "`로 재생성합니다.");
  L.push("");
  L.push("## 편집 규칙");
  L.push("");
  L.push("- **요약**(팝업 본문): 2-3문장. 상황+목표+책이 됐다는 설렘. 조력자·해결 소품 언급 금지 (선택마다 달라지는 내용은 책 본문 몫)");
  L.push("- **제목**: 경로당 3개 — 첫 단어가 서로 달라야 함, 1개는 이름 없는 제목. 대시(—) 금지");
  L.push("- **아웃라인 표**: 아이에게 안 보이는 LLM 장면 지시서 — 문장이 예뻐야 하는 게 아니라 **무슨 일이 그 페이지에서 일어나는지**가 맞아야 함. 고치면 해당 페이지만 승격(beatOverrides)");
  L.push("- `(조립)` 표기가 붙은 칸은 챗 저작 문장의 재사용 — 원본을 고치면 챗에도 반영됨 (지목 시 AI가 승격/원본 중 판단해 제안)");
  L.push("- 조사·문법·코드 반영은 전부 AI 몫");
  L.push("");

  for (let sd = 0; sd < 4; sd++) {
    for (const pick of [0, 1] as const) {
      const label = pick === 0 ? "A" : "B";
      const ep = episodeFor(theme, sd);
      const allAnswers = playAnswers(theme, sd, pick);
      const book = buildAuthoredBookOutputs({ theme, variationSeed: sd, allAnswers, childName: "민준", heroName: "별이" });
      L.push(`## 경로 시드${sd} · ${label} (아이=민준 · 주인공=별이 렌더)`);
      L.push("");
      L.push(`### 요약 (팝업) ${ep?.summaries ? "" : "(폴백 — 미저작)"}`);
      L.push("");
      L.push(`> ${book.summary_ko}`);
      L.push("");
      L.push(`### 제목 3개 ${ep?.titles ? "" : "(폴백 — 미저작)"}`);
      L.push("");
      for (const t of book.titleSuggestions) L.push(`- ${t}`);
      L.push("");
      L.push("### 아웃라인 20p (LLM 장면 지시서 — 산문은 LLM이 씀)");
      L.push("");
      L.push("| p | phase | beat |");
      L.push("|---|---|---|");
      for (const row of book.outline20 as Array<{ page: number; phase: string; beat: string }>) {
        const authored = row.page === 1 || row.page === 20 || ep?.beatOverrides?.[row.page];
        L.push(`| ${row.page} | ${row.phase} | ${authored ? "" : "(조립) "}${row.beat.replace(/\|/g, "\\|")} |`);
      }
      L.push("");
    }
  }

  L.push("## 팔레트 원본 (토큰 꼴 — 편집의 본체)");
  L.push("");
  for (let sd = 0; sd < 4; sd++) {
    const ep = episodeFor(theme, sd);
    L.push(`### 시드${sd}`);
    L.push("");
    L.push(`- summaries: A "${ep?.summaries?.[0] ?? "(미저작)"}" / B "${ep?.summaries?.[1] ?? "(미저작)"}"`);
    L.push(`- titles A: ${ep?.titles?.[0]?.join(" · ") ?? "(미저작)"}`);
    L.push(`- titles B: ${ep?.titles?.[1]?.join(" · ") ?? "(미저작)"}`);
    L.push(`- bookIntro: A "${ep?.bookIntro?.[0] ?? "(미저작)"}" / B "${ep?.bookIntro?.[1] ?? "(미저작)"}"`);
    L.push(`- bookEnding: A "${ep?.bookEnding?.[0] ?? "(미저작)"}" / B "${ep?.bookEnding?.[1] ?? "(미저작)"}"`);
    L.push("");
  }
  return L.join("\n");
}
```

- [ ] **Step 2: 생성 스크립트 + 6파일 생성**

`scripts/gen_companion_book_sheet.ts` (기존 `gen_companion_sheet.ts` 패턴):

```ts
/**
 * gen_companion_book_sheet.ts — 팔레트+조립 → docs/content/companion-book-{theme}.md 생성.
 * 사용: node scripts/gen_companion_book_sheet.ts [theme=magic] | all
 */
import { writeFileSync } from "node:fs";
import { buildCompanionBookSheet } from "../supabase/functions/_shared/prompts/companionBookSheet.ts";

const arg = process.argv[2] ?? "magic";
const themes = arg === "all" ? ["adventure", "magic", "family", "friendship", "growth", "nature"] : [arg];
for (const theme of themes) {
  const path = `docs/content/companion-book-${theme}.md`;
  writeFileSync(path, buildCompanionBookSheet(theme));
  console.log(`${path} written`);
}
```

Run: `node scripts/gen_companion_book_sheet.ts all`
Expected: 6개 파일 생성.

- [ ] **Step 3: byte 가드 테스트** (`companionBookSheet.test.ts` — 기존 `companionSheet.test.ts` 패턴)

```ts
/** companionBookSheet.test.ts — 시트 파일 == 빌더 출력 byte-동일 (미동기 편집 가드). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCompanionBookSheet } from "./companionBookSheet.ts";

for (const theme of ["adventure", "magic", "family", "friendship", "growth", "nature"]) {
  test(`북 시트 동기: companion-book-${theme}.md == buildCompanionBookSheet`, () => {
    const onDisk = readFileSync(`docs/content/companion-book-${theme}.md`, "utf8");
    assert.equal(onDisk, buildCompanionBookSheet(theme));
  });
}
```

(⚠️ 기존 `companionSheet.test.ts`가 파일 경로를 어떻게 해석하는지(cwd 기준) 먼저 확인해 동일하게 맞출 것.)

- [ ] **Step 4: 게이트 + Commit**

Run: `npm test && npm run typecheck`
Expected: 전체 클린.

```bash
git add supabase/functions/_shared/prompts/companionBookSheet.ts supabase/functions/_shared/prompts/companionBookSheet.test.ts scripts/gen_companion_book_sheet.ts docs/content/companion-book-*.md
git commit -m "feat: book sheet builder + 6 theme sheets + byte-diff guard"
```

---

### Task 10: 최종 검증 + 문서 갱신

**Files:**
- Modify: `docs/BACKLOG.md:17` (companion 항목), `CLAUDE.md` (현재 단계 문단)

- [ ] **Step 1: 전체 게이트 (증거 첨부)**

```bash
npm run typecheck && npm test
grep -rEn "['\"]gpt-" supabase/functions/ | wc -l   # 착수 전 대비 불변 또는 감소 확인
```

- [ ] **Step 2: BACKLOG.md 갱신** — companion 항목(:17)의 "다음 = 북 파이프라인 연동 라운드 …" 문장을 진행 상태로 교체: 구조 완료(결정론 조립·점검①②④·마법 저작·시트 6종) / 잔여(북 시트 5테마 검수 — 편집장, 챗 시트 3테마 검수, 실플레이, 머지·배포). 점검③ 감사 결과(Task 3)도 한 줄로.

- [ ] **Step 3: CLAUDE.md 현재 단계 문단에 한 줄 추가** — "2026-07-08: companion 완주 산출물(요약·제목·아웃라인·factPack) 결정론 조립 전환 — 완주 후 LLM 0콜, 산문만 LLM(generate-story-pages). 북 시트 = docs/content/companion-book-{theme}.md."

- [ ] **Step 4: 최종 보고** (작업 계약 형식 — `[변경 내용]`·`[영향 분석]`·`[검증 완료(증거)]`·`[검증 못한 것]`·`[남은 위험]`). 반드시 포함:
  - 배포 명령 안내(사용자가 main 머지 후): `supabase functions deploy chat-summary-titles && supabase functions deploy generate-story-pages`
  - Vercel env `VITE_PREVIEW_ASYNC_FLOW` 점검 결과 (Task 1)
  - 실플레이 체크리스트 (spec 검증 게이트 5 — 사용자와 함께): 마법 완주 → 팝업 즉시(<1s) → 제목 선택 → 표지 제목 확인 → 미결제 미리보기 3p+ 텍스트 잠금 → 책 20p 품질 체감
  - 산문 델타 (spec 검증 게이트 6, 배포 후): 같은 완주 입력으로 아웃라인 저작 전/후 judge 상대 비교 — 실측 항목으로 잔여 처리
  - 편집장 검수 요청: `docs/content/companion-book-magic.md` (Artifact 렌더 공유 — 기존 선호)

- [ ] **Step 5: Commit**

```bash
git add docs/BACKLOG.md CLAUDE.md
git commit -m "docs: book-pipeline integration round status update"
```
