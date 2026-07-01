# R1 Enrichment A — 힌트 의미 콜백 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** story-hints 프롬프트에 "콜백 가이드"를 추가해, 힌트가 아이가 앞서 만든 요소(장소·물건·인물·약속)를 관련 있을 때 자연스럽게 이어주게 한다 — "AI가 내 이야기를 기억한다" 몰입.

**Architecture:** story-hints의 힌트 생성 LLM은 이미 전체 대화(`conversationContext` = 질문+답 전부)를 프롬프트에서 본다(`story-hints/index.ts:458`). 별도 추출·누적·영속화 없이, **동적 user 콘텐츠에 콜백 가이드 문자열만 추가**(정적 캐시 base 무변경, gpt-4o 유지). `buildCreativeHintGuide` 패턴을 그대로 따른다.

**Tech Stack:** Supabase Edge Function (Deno, story-hints) · gpt-4o(json_object) · node:test(순수 헬퍼, 로드 가능 시).

## Global Constraints

- **범위 A만**: story-hints 프롬프트만. story-questions·client·DB·기억판 구조 **무변경**(design-reviewer 3대 위험 회피).
- **캐싱(#2)**: 콜백 가이드는 **동적 `combinedUserContent`** 에 넣는다(정적 `buildStaticHintsSystemBase` 무변경 → 캐시 보존). gpt-4o 유지.
- **기존 힌트 규칙과 정합**: 같은 hintType 2개·주인공 이름 금지·완결 어미·**중복 힌트 금지**(아이 답 단어 반복 X)와 충돌 없어야 함 → 콜백은 과거 요소를 *새 방향으로* 이어주는 것이지 반복이 아님(가이드에 명시).
- **자연스러움**: "관련 있을 때만, 매 힌트 강제 X."
- Edge 배포(#3): **story-hints만** 재배포. 브랜치 `feat/r1-enrichment`. Sprout/Strong·direction/answer 양쪽 검증.
- **검증 = 현실 A/B**(구현 후): 콜백 발생률 + 자연스러움 + 힌트 품질 회귀 감시. 이게 B(질문 확장) 진행 관문.

---

### Task 1: buildHintCallbackGuide 추가 + story-hints 배선

**Files:**
- Modify: `supabase/functions/_shared/prompts/questions.ts` (`buildCreativeHintGuide` 근처, `:1269`)
- Modify: `supabase/functions/_shared/prompts/index.ts` (barrel export)
- Modify: `supabase/functions/story-hints/index.ts` (import + `combinedUserContent` 배선, `:16`·`:498-499`)
- Test: `supabase/functions/_shared/prompts/hintCallbackGuide.test.ts` (신규, 순수 — 로드 가능 시)

**Interfaces:**
- Produces: `buildHintCallbackGuide(): string` — 콜백 가이드 문자열(레벨 무관, 보편 지침).

- [ ] **Step 1: 순수 헬퍼 구현 (questions.ts)**

`supabase/functions/_shared/prompts/questions.ts`의 `buildCreativeHintGuide` 함수 **바로 다음**에 추가:

```ts
/**
 * R1-A 콜백 가이드 — 힌트가 아이가 앞서 만든 요소를 *관련 있을 때만* 이어주게.
 * story-hints의 conversationContext(전체 답)를 LLM이 이미 보므로 지침만 추가.
 */
export function buildHintCallbackGuide(): string {
  return `## 이야기 기억 — 콜백 (관련 있을 때만)
위 「지금까지의 이야기」에서 아이가 만든 요소(장소·물건·인물·약속)가 이번 질문과 이어지면, 힌트에서 그걸 자연스럽게 **다시 불러와 앞으로 이어줘**.
예: 아이가 앞서 "숲에서 열쇠를 주웠어"라고 했으면 → "그 열쇠로 문을 열어봐" 처럼 과거 요소를 새 행동으로 잇기.
- **관련 있을 때만.** 매 힌트마다 억지로 넣지 말 것(어색한 반복 금지).
- 과거 요소를 *그대로 반복*하지 말고 **새 방향으로 이어줄 것**(중복 힌트 금지 규칙 유지).
- 위의 모든 규칙(같은 hintType 2개·주인공 이름 금지·완결 어미) 그대로 준수.`;
}
```

- [ ] **Step 2: barrel export (index.ts)**

`supabase/functions/_shared/prompts/index.ts`의 export 목록(`buildCreativeHintGuide` 옆, `:38`)에 추가:

```ts
  buildCreativeHintGuide,
  buildHintCallbackGuide,
```
(기존 export 블록 형식에 맞춰 한 줄 추가.)

- [ ] **Step 3: story-hints 배선 (index.ts)**

import 라인(`:16`) 수정:
```ts
import { buildStaticHintsSystemBase, buildCreativeHintGuide, buildHintCallbackGuide } from "../_shared/prompts/index.ts";
```

`combinedUserContent` 조립부(`:498-499`)에 가이드 추가:
```ts
    const creativeHintGuide = buildCreativeHintGuide(storyLevel);
    const hintCallbackGuide = buildHintCallbackGuide();
    const combinedUserContent = `${storyMemoryBlock}\n\n${creativeHintGuide}\n\n${hintCallbackGuide}\n\n${systemPrompt}\n\n---\n\n${userPrompt}`;
```
(기존 `combinedUserContent`에 `${hintCallbackGuide}`만 삽입. 정적 `staticSystemBase`·`messages` 무변경 → 캐시 보존.)

- [ ] **Step 4: 순수 테스트 (로드 가능 시)**

`supabase/functions/_shared/prompts/hintCallbackGuide.test.ts`:
```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildHintCallbackGuide } from "./questions.ts";

test("buildHintCallbackGuide: 콜백 지침 + '관련 있을 때만' 포함", () => {
  const g = buildHintCallbackGuide();
  assert.match(g, /콜백/);
  assert.match(g, /관련 있을 때만/);
  assert.match(g, /새 방향/); // 중복 아닌 forward 명시
});
```
Run: `node --test supabase/functions/_shared/prompts/hintCallbackGuide.test.ts`
- **PASS면** 통과.
- **로드 실패(Deno URL/alias import로 questions.ts가 node에서 안 열림)면**: 이 테스트 파일 **삭제**하고, 가이드는 배포 후 A/B(Step 6)로 검증 — `validateRequestBody.ts` 등과 같은 정당한 예외. 구현 시 `node --test`로 즉시 판별.

- [ ] **Step 5: 전체 스위트 + 커밋**

Run: `npm test` → 기존 107 + (신규 or 삭제) 반영, fail 0.
```bash
git add supabase/functions/_shared/prompts/questions.ts supabase/functions/_shared/prompts/index.ts supabase/functions/story-hints/index.ts supabase/functions/_shared/prompts/hintCallbackGuide.test.ts 2>/dev/null
git commit -m "feat(r1): 힌트 콜백 가이드 — 아이가 만든 요소 관련 시 이어주기(A)"
```

- [ ] **Step 6: 배포 + 현실 A/B 검증 (사용자 배포 후)**

배포 안내: `supabase functions deploy story-hints`.
A/B 측정(`scratchpad/measure_themes.py` 방식, `verify_jwt=false`+anon key로 story-hints 직접 호출):
- **콜백 발생률**: 앞선 답에 요소를 심은 시나리오(Q1 "숲에서 열쇠 주웠어" → Q3 힌트 요청)에서 힌트가 그 요소를 이어주는지.
- **자연스러움/과잉**: 억지 반복·매 턴 강제 아닌지(눈).
- **힌트 품질 회귀 감시**: 같은 hintType 정합·주인공 이름 금지·중복 금지·어미 지표가 before 대비 안 나빠지나.
- → 콜백이 wow + 회귀 없음이면 **B(질문 확장)** 착수 근거. 별로면 여기서 멈춤(B의 3중 비용 안 냄).

---

## Reviewer 게이트 + 마무리

- [ ] reviewer 에이전트(비자명 프롬프트 변경·기존 힌트 규칙 정합·캐시 보존·절대룰). 특히 **콜백 가이드 ↔ 중복금지 규칙 충돌 여부** 집중.
- [ ] 사용자 보고: diff·테스트·배포 명령(`supabase functions deploy story-hints`)·A/B 계획.
- [ ] `docs/BACKLOG.md` 갱신: R1-A 완료 표시, R1-B(질문 확장, A 검증 후) 추가.

## Self-Review (작성자 체크)

- **Spec coverage**: 콜백 가이드 추가(T1 S1-3)·동적부 배치/캐시 보존(S3, `combinedUserContent`)·중복금지 정합(가이드 문구)·자연스러움("관련 있을 때만")·story-questions/client/DB 무변경(범위 A)·A/B 측정(S6) — 매핑됨.
- **Placeholder scan**: 코드·가이드 문자열 전부 실제 내용. 테스트는 로드 가능성에 따라 유지/삭제(판별법 명시).
- **Type consistency**: `buildHintCallbackGuide(): string` — 정의(questions.ts)·export(index.ts)·호출(story-hints) 일치.
- **주의(리뷰어)**: (a) 콜백 가이드가 중복금지 규칙과 싸워 어색한 힌트 안 만드는지(A/B 감시). (b) 정적 base 무변경으로 캐시 보존 확인.
