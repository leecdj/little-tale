# 동화책 20페이지 생성 재설계 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`).

**Goal:** 질문+답(아이 재료) → 아이입력=뼈대 + 아크·인과·테마관통·문체·감정선을 갖춘 20페이지 동화책.

**Architecture:** factPack에 Story Spine 슬롯, PageOutline에 pageRole/causalLink/foreshadowing/thematicElement, outlineComposer가 아크 배치(CLIMAX_PAGE=15 단일상수), 검증 신설(레벨별), commitment 정합. 전부 `STORY_GEN_V2` flag 뒤(OFF=tool schema/프롬프트 현행 = byte-동일). 2페이즈: A(프롬프트, 즉시)→B(구조).

**Tech Stack:** Deno edge, OpenAI gpt-4o(tool call), node:test, React(타입 미러).

**Spec:** [`../specs/2026-07-02-book-generation-redesign-design.md`](../specs/2026-07-02-book-generation-redesign-design.md)

## Global Constraints
- **flag `STORY_GEN_V2`**: OFF = 현 파이프라인 byte-동일. **byte-동일 메커니즘 = tool schema/시스템 프롬프트를 flag 분기**(`additionalProperties:false` 때문에 optional 필드론 불가).
- **`CLIMAX_PAGE = 15` 단일 상수**: arc5(6테마)·summary 곡선·emotionToTension·validatePageRole이 전부 이 상수 참조 (현 p14/p15-17 3중분열 해소).
- **레벨별 검증**: 새싹=causality+ending+emotion+utilization(4종) / 튼튼=전체 7종. 복선·복잡 pageRole은 새싹 제외.
- **홀수 hook**: flag ON만(OFF=짝수 유지).
- **commitment 정합**: conflictResolved 제거 → storySpine 권위, missingEntities만 유지.
- **양 레벨(#5)·양쪽 배포(#3)**: chat-summary-titles + generate-story-pages. 정서 품질(의미 천장)=full-book judge 파킹.
- 브랜치 `feat/book-gen-overhaul`. `npm test`+`npm run typecheck` 그린. 배포는 main 머지 후(본인 배포 금지).

---

# Phase A — 프롬프트 quick-win (flag 뒤, 즉시 배포 가능)

### Task A1: `STORY_GEN_V2` flag 헬퍼

**Files:** Modify `supabase/functions/_shared/featureFlags.ts`; Test `.../featureFlags.test.ts`

- [ ] **Step 1: 실패 테스트** (기존 featureFlags.test.ts에)
```ts
import { isStoryGenV2Enabled } from "./featureFlags.ts";
const envWith = (v?: string) => ({ get: (_k: string) => v });
test("STORY_GEN_V2: on/true/1이면 ON", () => {
  for (const v of ["on","true","1"]) assert.equal(isStoryGenV2Enabled(envWith(v)), true, v);
});
test("STORY_GEN_V2: 미설정/off면 OFF", () => {
  assert.equal(isStoryGenV2Enabled(envWith(undefined)), false);
  assert.equal(isStoryGenV2Enabled(envWith("off")), false);
});
```
- [ ] **Step 2: 실패 확인** `node --test supabase/functions/_shared/featureFlags.test.ts`
- [ ] **Step 3: 구현** (기존 `isDialogueEnrichmentEnabled` 패턴 복제)
```ts
export function isStoryGenV2Enabled(env?: EnvLike): boolean {
  const src: EnvLike = env ?? (globalThis as unknown as { Deno?: { env: EnvLike } }).Deno?.env ?? { get: () => undefined };
  const raw = (src.get("STORY_GEN_V2") ?? "").trim().toLowerCase();
  return TRUTHY.has(raw);
}
```
(`EnvLike`·`TRUTHY`는 기존 모듈 내 존재 — 재사용. 없으면 파일 상단 확인.)
- [ ] **Step 4: 통과 확인** → PASS
- [ ] **Step 5: Commit** `git commit -m "feat(book-gen): STORY_GEN_V2 flag 헬퍼 (A1)"`

### Task A2: 문체 다양성 프롬프트 (종결형·문장리듬·감각 depth)

**Files:** Modify `supabase/functions/_shared/prompts/storybook/writingRulesBlock.ts`; 호출부 `storybook.ts`

**Interfaces:** Consumes: `isStoryGenV2Enabled`(A1). 프롬프트 블록에 flag ON일 때만 강화 텍스트 append.

- [ ] **Step 1: writingRulesBlock에 flag 인자 + 강화 블록** — `buildWritingRulesBlock(level)` 시그니처에 `enrichment: boolean` 추가(또는 storybook.ts에서 flag ON시 append). ON일 때 추가:
```
[문장 리듬·문체 다양성 — v2]
- 종결어미: 연속 2문장 초과 동일 어미 금지. 한 페이지에 3종류+ 섞기(-어요/-단다/-지요/-구나/현재형/감탄·명사 종결).
- 문장 길이: 한 페이지에 짧은(3-7단어)+긴(15단어+) 혼재 — 낭독 리듬.
- 감각 depth: 좋은 소재는 한 줄로 버리지 말고 **1소재 = 2감각 × 2문장**, 강한 동사·의인화.
- (before) "노래하는 포도가 있었어요." (after) "포도송이가 조롱조롱 매달려 흥얼흥얼 노래했어요. 달콤한 냄새가 코끝을 간질였지요."
```
- [ ] **Step 2: storybook.ts 호출부에 flag 전달** — `buildStorybookSystemPrompt`가 flag를 받아 writingRulesBlock에 전달. flag OFF면 텍스트 미추가(byte-동일).
- [ ] **Step 3: typecheck** `npm run typecheck`
- [ ] **Step 4: Commit** `git commit -m "feat(book-gen): 문체 다양성·감각 depth 프롬프트 (flag 뒤) (A2)"`

### Task A3: 목표·테마·결말 프롬프트 (structureBlock/summary)

**Files:** Modify `supabase/functions/_shared/prompts/storybook/structureBlock.ts` + `_shared/prompts/summary.ts`

- [ ] **Step 1: structureBlock/summary에 flag ON 강화** — GOAL 초반 명시("Act1에서 주인공이 원하는 것 선언") + 각 beat 테마 발현("이 장면이 <theme>을 어떻게 드러내나") + 결말=행동("교훈 진술 금지, lessonByAction을 주인공 행동으로"). 전부 flag ON 경로에만.
- [ ] **Step 2: flag 분기 확인** — OFF면 기존 텍스트(byte-동일).
- [ ] **Step 3: typecheck + Commit** `git commit -m "feat(book-gen): 목표 Act1·테마 per-beat·결말 행동 프롬프트 (flag 뒤) (A3)"`

### Task A4: Phase A book-gen 프로브 (프롬프트만 효과 실측)

**Files:** Create `scripts/probe_book_gen.mjs`

- [ ] **Step 1: 프로브 작성** — 별이/가족 실제 Q&A(spec 근거)로 chat-summary-titles→generate-story-pages 호출, 20p 출력 + 지표(종결형 최대연속·감각수·목표언급·결말행동). flag env로 ON/OFF.
- [ ] **Step 2: 문법 확인** `node --check scripts/probe_book_gen.mjs`
- [ ] **Step 3: Commit** `git commit -m "test(book-gen): book-gen 프로브 (별이/가족 재생성 지표) (A4)"`
  (실행은 배포 후.)

**→ Phase A 배포 게이트**: `npm test`+typecheck 그린 → reviewer(프롬프트 flag 분기·byte-동일) → main 머지 → `supabase functions deploy generate-story-pages chat-summary-titles` + `STORY_GEN_V2` secret → 프로브 실측(A4).

---

# Phase B — 구조 (스키마·아크·검증)

### Task B1: `CLIMAX_PAGE` 단일 상수 + arc5/tension 통일

**Files:** Create/Modify `supabase/functions/_shared/pipeline/storyStructure.ts`(신규 상수) 또는 `constants.ts`; Modify `constants.ts`(arc5 6테마), `summary.ts`(tension 곡선), `outlineComposer.ts`(emotionToTension); Test `storyStructure.test.ts`

**Interfaces:** Produces: `CLIMAX_PAGE = 15`, `DARKEST_PAGE = 12`, `INCITING_PAGE = 4`, `CIRCLE_BACK_PAGE = 19`, `climaxRange(level): [number,number]`(새싹 [14,16]/튼튼 [15,15]).

- [ ] **Step 1: 상수 + 테스트** — `climaxRange('sprout')`=[14,16], `climaxRange('strong')`=[15,15]. 상수 값 고정.
- [ ] **Step 2: 실패 확인** → PASS(신규 모듈)
- [ ] **Step 3: arc5/tension이 상수 참조하도록 (flag ON 경로)** — ⚠️ 현재 arc5 tension `[10,9,8,7]`@p14(constants.ts 6테마)와 summary.ts:216 곡선을 **flag ON일 때 CLIMAX_PAGE(15) 기준으로** 재배치. flag OFF는 기존 p14 유지(byte-동일). validatePageRole(B5)이 climaxRange 참조.
- [ ] **Step 4: 통과 확인** `npm test`(6테마×양레벨 회귀 0)
- [ ] **Step 5: Commit** `git commit -m "feat(book-gen): CLIMAX_PAGE 단일상수 + 아크 앵커 (p14/p15 분열해소) (B1)"`

### Task B2: 스키마 확장 (types.ts + 클라 bookTypes.ts + pipelineTypes)

**Files:** Modify `_shared/types.ts`(:188 FactPack, :221 PageOutline), `src/lib/bookTypes.ts`(:263,289), `_shared/pipelineTypes.ts`(:110 PageContext)

**Interfaces:** Produces: `FactPack.storySpine`·`protagonistPersonality`·`childElements`(optional), `PageOutline.pageRole`·`causalLink`·`foreshadowing?`·`thematicElement`(optional). 클라 미러 동일.

- [ ] **Step 1: types.ts 확장** — FactPack/PageOutline에 신규 optional 필드(spec §4·§5 shape).
- [ ] **Step 2: bookTypes.ts 동일 미러** — 프론트 타입에 같은 필드(안 하면 factPack 재전송 시 유실).
- [ ] **Step 3: pipelineTypes PageContext 반영** — pageRole 등 enrich 대상 필드.
- [ ] **Step 4: typecheck** `npm run typecheck`(optional이라 기존 소비처 무영향)
- [ ] **Step 5: Commit** `git commit -m "feat(book-gen): FactPack/PageOutline 스키마 확장(optional) + 클라 미러 (B2)"`

### Task B3: tool schema flag 분기 (create_enhanced_summary + create_storybook)

**Files:** Modify `_shared/prompts/summary.ts`(getSummaryToolDefinition :442, buildSummarySystemPrompt), `_shared/prompts/storybook/toolDefinition.ts`(:75), `storybook.ts`(buildStorybookSystemPrompt); 호출부 `chat-summary-titles/index.ts`, `generate-story-pages/index.ts`

**Interfaces:** Consumes: `isStoryGenV2Enabled`. Produces: flag ON schema에 storySpine/childElements/personality + outline 신규필드; OFF=현 schema(byte-동일).

- [ ] **Step 1: getSummaryToolDefinition에 flag 인자** — `getSummaryToolDefinition(language, v2: boolean)`. v2면 factPack에 storySpine 8슬롯+personality+childElements 프로퍼티 추가 + outline20 item에 pageRole/causalLink/foreshadowing/thematicElement 추가. `additionalProperties:false` 유지(그래서 스키마에 명시). OFF=기존.
- [ ] **Step 2: buildSummarySystemPrompt에 flag** — v2면 "storySpine을 outline20보다 먼저 채워라(뼈대 먼저)" + 슬롯 설명 **프롬프트 뒤에 append**(캐시 prefix 보존).
- [ ] **Step 3: create_storybook 동일** — toolDefinition/buildStorybookSystemPrompt에 flag, v2면 outline 신규필드 준수 지시 + outlineBlock.ts:22-58 렌더에 pageRole/causalLink/foreshadowing/thematicElement 추가.
- [ ] **Step 4: 호출부 배선** — chat-summary-titles·generate-story-pages가 `isStoryGenV2Enabled()`를 위 함수에 전달.
- [ ] **Step 5: byte-동일 유닛** — flag OFF일 때 schema JSON.stringify가 main과 동일(스냅샷). Test `summary.schemabranch.test.ts`.
- [ ] **Step 6: typecheck + Commit** `git commit -m "feat(book-gen): tool schema/프롬프트 flag 분기 (OFF byte-동일) (B3)"`

### Task B4: storySpine 슬롯 배정 + 활용률 registry (프롬프트/storyAnalyzer)

**Files:** Modify `_shared/pipeline/storyAnalyzer.ts`(raw 추출 강화), `_shared/prompts/summary.ts`(슬롯 배정 지시)

- [ ] **Step 1: storyAnalyzer가 childElements(전체 아이 요소) + personality 추출** — 기존 mustInclude 외 objects/locations/actions를 childElements registry로. personality 필드.
- [ ] **Step 2: summary 프롬프트가 storySpine 슬롯 배정** — 아이 답 중 어떤 게 goal/conflict/climax/payoff인지 LLM이 factPack.storySpine에 배정(B3 schema와 정합). 아이 원어 보존 지시.
- [ ] **Step 3: typecheck + Commit** `git commit -m "feat(book-gen): storyAnalyzer childElements/personality + storySpine 슬롯 배정 (B4)"`

### Task B5: 검증함수 신설 (순수 로직, 레벨별)

**Files:** Create `_shared/pipeline/postProcessors/{causalityChecker,foreshadowingChecker,pageRoleChecker,thematicCoherenceChecker,detailUtilization,endingDiversityChecker,emotionContinuityChecker}.ts` + 각 test

**Interfaces:** 각 순수 함수 `(pages, outline/factPack, level) → {ok, issues, score}`. `CLIMAX_PAGE`/`climaxRange`(B1)·`THEME_PALETTE`(themePalette.ts) 참조. **flag ON인데 필드 undefined = FAIL**.

- [ ] **Step 1~ (함수당 TDD)**: 각 검증함수에 대해 실패 테스트 → 구현 → 통과. 예 `endingDiversityChecker`:
```ts
test("연속 3문장 같은 종결어미 → 감점", () => {
  const r = checkEndingDiversity([{pageNumber:1, storyText:"갔어요. 봤어요. 웃었어요."}]);
  assert.ok(r.issues.length > 0);
});
test("종결어미 다양 → 통과", () => {
  const r = checkEndingDiversity([{pageNumber:1, storyText:"갔단다. 하늘이 파랬어! 새가 노래했지요."}]);
  assert.equal(r.issues.length, 0);
});
```
  (causality=신호어+나열, foreshadowing=hint↔payoffPage, pageRole=앵커 분포, thematic=themePalette 정합, utilization=childElements 등장%, emotionContinuity=인접 급변. 각 미채움 필드는 FAIL.)
- [ ] **Step 2: 레벨별 세트 함수** `validatePagesV2(pages, ctx, level)` — 새싹=4종(causality/ending/emotion/utilization), 튼튼=7종. `pageWriter.ts:61 void pageContexts` 해제해 emotionContinuity 연결.
- [ ] **Step 3: node:test 전부 PASS + Commit** `git commit -m "feat(book-gen): 검증함수 7종(레벨별) + void pageContexts 해제 (B5)"`

### Task B6: outlineComposer 아크 배치 + pageRole 결정론

**Files:** Modify `_shared/pipeline/outlineComposer.ts`(enrichOutline20 :204, validateOutline20 :150)

- [ ] **Step 1: enrichOutline20이 pageRole 결정론 배정** — CLIMAX_PAGE/앵커 기준 pageRole 계산(LLM 값보다 결정론 우선), causalLink/thematicElement는 LLM 값 유지(내용). foreshadowing은 튼튼만.
- [ ] **Step 2: validateOutline20 확장** — 신규 필드 채움 검사(flag ON). Test.
- [ ] **Step 3: typecheck + Commit** `git commit -m "feat(book-gen): outlineComposer pageRole 결정론 배정 + 아크 앵커 (B6)"`

### Task B7: commitment 정합 (conflictResolved 제거 → storySpine)

**Files:** Modify `_shared/pipeline/commitmentRegistry.ts`(:53-63), `generate-story-pages/index.ts`(:213-226)

- [ ] **Step 1: commitmentRegistry conflictResolved 제거** — checkCommitments가 missingEntities만 반환. Test 갱신(기존 conflictResolved 테스트 제거/이관).
- [ ] **Step 2: 호출부 동시 수정** — generate-story-pages:217-226에서 commit.conflictResolved 참조 제거. conflict 해소는 B5 검증(storySpine 권위)이 담당.
- [ ] **Step 3: `npm test`(commitmentRegistry 테스트 회귀) + Commit** `git commit -m "feat(book-gen): commitment conflictResolved 제거→storySpine 권위(thrashing방지) + 호출부 (B7)"`

### Task B8: 홀수 hook 전환 (flag ON)

**Files:** Modify `_shared/pipeline/postProcessors/hookGenerator.ts`(:31), `pageWriter.ts`(:114), `outlineComposer.ts`(:243), summary 프롬프트

- [ ] **Step 1: shouldHaveHook 홀수(flag ON)** — `shouldHaveHook(pageNumber, v2)`: v2면 `pageNumber % 2 === 1 && pageNumber < 20`, 아니면 기존 짝수. Test 양쪽.
- [ ] **Step 2: enrichOutline20 기본값·프롬프트 문구 flag 분기.**
- [ ] **Step 3: node:test + Commit** `git commit -m "feat(book-gen): nextPageHook 홀수(넘김직전) 전환 flag ON (B8)"`

### Task B9: generate-story-pages/chat-summary-titles repair 게이트 배선

**Files:** Modify `generate-story-pages/index.ts`, `chat-summary-titles/index.ts`

- [ ] **Step 1: flag ON일 때 validatePagesV2(B5) + 신규 검증 실패를 repair 타겟에 합류** — repair 타겟 **상한**(앵커 우선) + 기존 배치 repair 재사용. flag OFF=현 경로.
- [ ] **Step 2: chat-summary-titles가 v2 schema/프롬프트 전달**(B3 배선 완결).
- [ ] **Step 3: typecheck + Commit** `git commit -m "feat(book-gen): Phase B repair 게이트 배선(레벨별 검증, 상한) (B9)"`

### Task B10: 통합 검증 + 마무리

- [ ] **Step 1: 전체 테스트 + 타입** `npm test && npm run typecheck` → PASS.
- [ ] **Step 2: OFF byte-동일** — flag OFF로 chat-summary-titles·generate-story-pages가 main과 동일(schema+프롬프트 스냅샷).
- [ ] **Step 3: reviewer 에이전트** — 관통(스키마 5파일)·flag OFF byte-동일·commitment 호출부·양레벨·양배포·CLIMAX 단일상수.
- [ ] **Step 4: finishing-a-development-branch** — push+PR. 배포 안내: `supabase functions deploy chat-summary-titles generate-story-pages` + `STORY_GEN_V2`.
- [ ] **Step 5: book-gen 프로브(게이트)** — 별이/가족 flag ON 재생성 → 현재본 대조. **통과 기준**: 클라이맥스 존재(p15)·인과 신호어·테마관통(off-theme 0)·활용률↑·종결형 다양·감정 급변 0. 회귀 시 flag OFF 롤백.

---

## Self-Review
- **Spec coverage**: §4(B2·B3·B4) §5(B2) §6(B1·B6·B8) §7(B5·B7·B9) §8 Phase A(A2·A3) §9 테마/문체(A2·B5) §10 안전(A1·B3 flag·byte-동일) §11 프로브(A4·B10). ③정서천장=파킹.
- **Placeholder scan**: 순수함수/flag/상수/schema는 실제 코드·shape. 프롬프트 태스크(A2·A3·B3·B4)는 **required 내용+flag 분기 지점** 명시(정확 문구는 구현 시 spec §4·§7·§8 참조). B5 검증함수는 함수당 TDD.
- **Type consistency**: `isStoryGenV2Enabled`(A1)=전 태스크. `CLIMAX_PAGE`/`climaxRange`(B1)=B5·B6. FactPack/PageOutline 신규 필드(B2)=B3·B4·B5·B6. flag 분기 시그니처(B3)=호출부 B9.
- **위험(구현 중)**: B1 arc5 6테마×양레벨 동시(절대룰#5) · B3 schema 스냅샷으로 OFF byte-동일 증명 · B7 호출부 누락=undefined 진동. 이 3개가 reviewer 집중.
