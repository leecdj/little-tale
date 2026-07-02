# Phase C-3a (few-shot 장면 견본) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline). Steps use `- [ ]`.

**Goal:** 작가(generate-story-pages)에게 "요약❌ / 장면✅" few-shot 견본을 flag 뒤로 주입해, outline beat를 **얇은 요약이 아니라 구체 장면**으로 쓰게 한다 (judge 진단: C2로 outline은 나아졌으나 작가가 장면 변환을 안 함 = 병목).

**Architecture:** 신규 `sceneExamplesBlock.ts`가 4개 before/after 견본(show-don't-tell·강렬 절정·복선 회수 장면·구체 사건)을 렌더. `buildStorybookSystemPrompt`가 flag ON일 때 프롬프트에 주입. OFF=byte-동일.

**Tech Stack:** Deno edge(TS), `node --test`.

## Global Constraints
- flag `STORY_GEN_V2` 뒤(`v2 ? block : ''`). OFF = byte-동일(테스트).
- `node --test` / `npm run typecheck`.
- gpt-4o/캐싱 무변경. 배포 대상: **generate-story-pages**(작가 프롬프트).
- **프롬프트 품질 위임**(예시로 가르침) — 새 결정론 검증기 없음.
- few-shot은 *기법*을 가르치되 **"플롯을 베끼지 마라"** 명시(과거 ②-prompt 동질화 교훈).
- 효과는 book-gen-judge(12차원)로 측정. C2 baseline 4.2 대비 장면성·아크·복선·밀도 상승 목표.

---

## File Structure
- Create: `supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.ts` — `buildSceneExamplesBlock({ v2 }): string`.
- Create: `supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.test.ts`.
- Modify: `supabase/functions/_shared/prompts/storybook.ts` — import + 블록 배열에 추가(v2 flag).

---

## Task 1: sceneExamplesBlock 생성

**Files:**
- Create: `supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.ts`
- Test: `supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.test.ts`

**Interfaces:**
- Produces: `buildSceneExamplesBlock(input: { v2?: boolean }): string` — v2=true면 견본 블록, 아니면 `''`.

- [ ] **Step 1: 실패 테스트** — `sceneExamplesBlock.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSceneExamplesBlock } from "./sceneExamplesBlock.ts";

test("v2: 장면 견본 렌더 (요약❌/장면✅ + 플롯베끼기 금지)", () => {
  const out = buildSceneExamplesBlock({ v2: true });
  assert.match(out, /요약.*장면|장면 쓰기/);
  assert.match(out, /깨달았어요/);      // telling 반례 인용
  assert.match(out, /플롯.*베끼/);       // 플롯 복제 금지
});
test("OFF: 빈 문자열 (byte-동일)", () => {
  assert.equal(buildSceneExamplesBlock({}), "");
  assert.equal(buildSceneExamplesBlock({ v2: false }), "");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.test.ts`
Expected: FAIL (모듈 없음)

- [ ] **Step 3: 구현** — `sceneExamplesBlock.ts`:

```ts
/** STORY_GEN_V2 — 작가에게 "요약→장면" 변환을 few-shot으로 가르친다.
 *  judge 진단: outline은 C2로 나아졌으나 작가가 beat를 얇은 요약으로 씀. 예시로 기법 교육. */
export function buildSceneExamplesBlock(input: { v2?: boolean }): string {
  if (!input.v2) return "";
  return `
## 🎬 장면 쓰기 (요약 ❌ → 장면 ✅) — 아래 *기법*을 배워라 (플롯을 베끼지 마라)
각 페이지를 "정보 요약"이 아니라 "장면"으로 써라. 감정은 '느꼈어요/깨달았어요'로 설명하지 말고 **행동·몸·감각·대사**로 보여줘라.

[1] 감정 설명 → 행동으로 (show-don't-tell)
❌ "별이는 가족의 소중함을 깨달았어요."
✅ "별이는 엄마 손을 꼭 잡았어요. 말은 안 했지만, 손끝이 따뜻했지요."

[2] 얇은 절정 → 강렬한 절정 (짧고 강하게, 감정은 이미지로)
❌ "별이는 용기를 내어 가족과 화해했어요."
✅ "별이는 숨을 크게 들이쉬었어요. 그리고 떨리는 목소리로 노래를 시작했지요. 엄마의 눈에 눈물이 반짝, 맺혔어요."

[3] 복선 설명 → 회수 장면 (씨앗이 열쇠가 되는 걸 *장면으로*)
❌ "포도의 노래가 가족을 이어주었어요."
✅ "별이가 포도의 노래를 부르자, 부엌에 있던 엄마가 하던 일을 멈췄어요. '이 노래…' 엄마가 천천히 돌아봤지요."

[4] generic 필러 → 구체 사건 + 넘김 hook
❌ "가족과 모험을 떠났어요. 어려움을 만났어요."
✅ "별이는 마법꽃을 들고 골목을 뛰었어요. 그런데 꽃잎 하나가 바람에 톡, 떨어졌어요. '앗!'"

⚠️ 위는 *기법* 예시다. 이 플롯(포도·꽃)을 그대로 베끼지 말고, 이 이야기의 씨앗으로 같은 *기법*을 적용하라.
`;
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.test.ts`
Expected: PASS (2 테스트)

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.ts supabase/functions/_shared/prompts/storybook/sceneExamplesBlock.test.ts
git commit -m "feat(book-gen): sceneExamplesBlock few-shot (요약→장면 기법 교육, flag 뒤) (C3a-1)"
```

---

## Task 2: storybook.ts 배선

**Files:**
- Modify: `supabase/functions/_shared/prompts/storybook.ts` (import + 블록 배열)

**Interfaces:**
- Consumes: `buildSceneExamplesBlock({ v2 })` (Task 1), `storyGenV2`(스코프에 있음).

- [ ] **Step 1: import 추가** — `storybook.ts` import 구역(다른 storybook/ import 옆):

```ts
import { buildSceneExamplesBlock } from "./storybook/sceneExamplesBlock.ts";
```

- [ ] **Step 2: 블록 배열에 추가** — `buildWritingRulesBlock({ level, bookLanguage: language, v2: storyGenV2 }),` **다음 줄**에:

```ts
    buildSceneExamplesBlock({ v2: storyGenV2 }),
```

- [ ] **Step 3: 타입 + 전체 테스트 + OFF 확인**

Run: `npm run typecheck && npm test`
Expected: typecheck 클린, 전체 pass. (sceneExamplesBlock OFF=빈 문자열이라 storybook 프롬프트 OFF byte-동일 유지)

- [ ] **Step 4: 커밋**

```bash
git add supabase/functions/_shared/prompts/storybook.ts
git commit -m "feat(book-gen): sceneExamplesBlock을 작가 프롬프트에 배선 (C3a-2)"
```

---

## Task 3: reviewer + 배포 + judge 측정

- [ ] **Step 1: push + reviewer** — `git push`; reviewer 호출(OFF byte-동일 / 계약아닌 프롬프트위임 / 배포=generate-story-pages).
- [ ] **Step 2: 사용자 배포** (본인 금지): `supabase functions deploy generate-story-pages`
- [ ] **Step 3: book-gen-judge(12차원) 측정** — C2 baseline 4.2 대비. 특히 **1 장면성·8 아크·12 복선·2 밀도** (few-shot이 겨냥). "깨달았어요" telling·generic 필러 줄었나. 절정이 장면으로 채워졌나.
- [ ] **Step 4: 결과 보고 + 다음 판단** — 장면성/아크 오르면 성공. 그래도 padding/pacing 남으면 C3b(scene grouping), 변동 크면 대사 anti-zero floor.

---

## Self-Review
**1. Spec coverage (§C3 few-shot):** few-shot "요약❌/장면✅"(Task1) ✓ / 밀도·show-tell·리듬 예시 ✓ / 플롯 베끼기 금지(Task1 경고) ✓ / OFF byte-동일(Task1 test + sceneExamplesBlock 빈문자열) ✓ / judge 측정(Task3) ✓. **scene grouping·대사 floor·R2 retire는 이 계획에서 제외** — few-shot 효과를 먼저 측정(한 레버씩). 필요 시 C3b.
**2. Placeholder scan:** 실제 코드/명령. TBD 없음.
**3. Type consistency:** `buildSceneExamplesBlock({ v2 })` 시그니처 Task1 정의 ↔ Task2 호출 일치.
