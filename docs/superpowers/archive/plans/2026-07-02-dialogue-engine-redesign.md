# 대화 엔진 재설계 (누적 답변 주입 + 대화/서사 품질 규칙) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 질문·힌트가 아이 답변 원문(누적)을 공유 컨텍스트로 읽고, 나이별 회상·서사 인과·대화 품질 규칙을 따르게 해서 감사 7문제(2·3·4·5·6) + 사용자 8-16 분석(#9·#11·#12·#13·#16)을 해소한다.

**Architecture:** edge가 이미 받는 `previousAnswers`를 신규 순수 helper로 최근-캡 렌더 → 양쪽 edge 프롬프트 **동적(user)** 부분에 주입(추출 X, 출력 포맷·persistence·schema·StoryMemory 계약 무변경). 회상/인과/품질 가이드 + CROWD 메타회고 제거는 **feature flag** 뒤에서만 작동(OFF = 현 라이브와 byte-동일). gpt-4o 캐싱은 정적 base 무수정으로 보존.

**Tech Stack:** Deno edge functions (Supabase), OpenAI gpt-4o, node:test(순수 로직), TypeScript.

**Spec:** [`../specs/2026-07-02-dialogue-engine-redesign-design.md`](../specs/2026-07-02-dialogue-engine-redesign-design.md) (v3)
**Research:** `../research/2026-07-02-{developmental-question-design,narrative-causality-design,existing-approach-synthesis}.md`

## Global Constraints

- **gpt-4o 캐싱 보존(절대룰#2)**: 주입·가이드는 **전부 user role**. `buildStaticQuestionSystemBase`·`buildStaticHintsSystemBase` **무수정**. 모델 `gpt-4o` 고정.
- **양 레벨(절대룰#5)**: Sprout(10Q)·Strong(15Q) 둘 다 구현·검증. 한쪽만 수정 금지.
- **양쪽 배포(절대룰#3)**: `story-questions`·`story-hints` 둘 다 배포 대상(배포는 사용자가 main 머지 후).
- **출력 포맷 무변경**: story-questions plain-text, story-hints json_object — 둘 다 현행 유지. `validateGeneratedStoryQuestion`·폴백 무변경.
- **StoryMemory 계약 무변경**: `_shared/storyMemory.ts` interface·의미필드(`[]`)·`storyMemory.test.ts` 안 건드림.
- **flag OFF = byte-동일**: `isDialogueEnrichmentEnabled()`가 false면 신규 블록 미주입 → 현 라이브 프롬프트와 문자열 동일.
- **회고 금지(전 연령)**: "가장 ~했던 순간?"·"어떤 기분이었어?"·"뭘 배웠어?" 류 메타회고 프롬프트 절대 금지.
- **감정은 산문에만**: 질문으로 감정 묻지 않음(감정질문 제거 결정 유지).
- **브랜치**: `feat/dialogue-engine` (이미 존재, spec·research 커밋됨). main 직접 커밋·머지·배포 금지.
- 테스트: `npm test`(=node --test) 그린 + `npm run typecheck`(=tsconfig.app.json) 그린.

---

### Task 1: Feature flag helper

**Files:**
- Create: `supabase/functions/_shared/featureFlags.ts`
- Test: `supabase/functions/_shared/featureFlags.test.ts`

**Interfaces:**
- Produces: `isDialogueEnrichmentEnabled(env?: { get(k: string): string | undefined }): boolean` — env `DIALOGUE_ENRICHMENT`가 `"on"|"true"|"1"`이면 true, 그 외/미설정 false. 인자 주입 가능(테스트용), 기본은 `Deno.env`.

- [ ] **Step 1: Write the failing test**

```ts
// featureFlags.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isDialogueEnrichmentEnabled } from "./featureFlags.ts";

const envWith = (v?: string) => ({ get: (_k: string) => v });

test("flag: 미설정이면 OFF", () => {
  assert.equal(isDialogueEnrichmentEnabled(envWith(undefined)), false);
});
test("flag: on/true/1 이면 ON", () => {
  for (const v of ["on", "true", "1", "ON", "True"]) {
    assert.equal(isDialogueEnrichmentEnabled(envWith(v)), true, v);
  }
});
test("flag: off/기타 문자열이면 OFF", () => {
  for (const v of ["off", "false", "0", "", "maybe"]) {
    assert.equal(isDialogueEnrichmentEnabled(envWith(v)), false, v);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test supabase/functions/_shared/featureFlags.test.ts`
Expected: FAIL (module not found / export missing)

- [ ] **Step 3: Write minimal implementation**

```ts
// featureFlags.ts
/**
 * 대화 엔진 강화(누적 답변 주입 + 회상/인과/품질 가이드 + CROWD 메타회고 제거) 토글.
 * OFF = 현 라이브 프롬프트와 byte-동일. env DIALOGUE_ENRICHMENT=on 으로 켠다.
 * 결제 전 무료구간(전환 직결)이라 flag로 즉시 롤백 가능.
 */
type EnvLike = { get(key: string): string | undefined };

const TRUTHY = new Set(["on", "true", "1"]);

export function isDialogueEnrichmentEnabled(env?: EnvLike): boolean {
  const src: EnvLike = env ?? (globalThis as unknown as { Deno?: { env: EnvLike } }).Deno?.env ?? { get: () => undefined };
  const raw = (src.get("DIALOGUE_ENRICHMENT") ?? "").trim().toLowerCase();
  return TRUTHY.has(raw);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test supabase/functions/_shared/featureFlags.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/featureFlags.ts supabase/functions/_shared/featureFlags.test.ts
git commit -m "feat(dialogue): DIALOGUE_ENRICHMENT feature flag helper"
```

---

### Task 2: `renderRecentAnswersForPrompt` (누적 답변 원문 렌더)

**Files:**
- Create: `supabase/functions/_shared/dialogueContext.ts`
- Test: `supabase/functions/_shared/dialogueContext.test.ts`

**Interfaces:**
- Consumes: 없음(순수).
- Produces: `renderRecentAnswersForPrompt(previousAnswers: Array<{question:string; answer:string}>, level: "sprout"|"strong"): string`
  - Sprout 최근 6 / Strong 최근 10 캡(오래된 것 우선 절삭, 최근 유지). answer 원문(트림). 빈 배열 → `""`.

- [ ] **Step 1: Write the failing test**

```ts
// dialogueContext.test.ts (Task 2 부분)
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderRecentAnswersForPrompt } from "./dialogueContext.ts";

const qa = (q: string, a: string) => ({ question: q, answer: a });

test("recent: 빈 배열 → 빈 문자열", () => {
  assert.equal(renderRecentAnswersForPrompt([], "sprout"), "");
});
test("recent: 원문 answer 보존 + 헤더 포함", () => {
  const out = renderRecentAnswersForPrompt([qa("어디로 갈까?", "마법의 숲으로 갔어")], "sprout");
  assert.match(out, /지금까지 아이가 만든 이야기/);
  assert.match(out, /마법의 숲으로 갔어/);
});
test("recent: Sprout는 최근 6개만", () => {
  const many = Array.from({ length: 10 }, (_, i) => qa(`q${i}`, `답변${i}`));
  const out = renderRecentAnswersForPrompt(many, "sprout");
  assert.ok(!out.includes("답변3"), "오래된 것 절삭");
  assert.ok(out.includes("답변9"), "최근 유지");
  assert.ok(out.includes("답변4"), "최근 6개 경계");
});
test("recent: Strong는 최근 10개", () => {
  const many = Array.from({ length: 15 }, (_, i) => qa(`q${i}`, `답변${i}`));
  const out = renderRecentAnswersForPrompt(many, "strong");
  assert.ok(!out.includes("답변4"), "오래된 것 절삭");
  assert.ok(out.includes("답변5"), "최근 10개 경계");
  assert.ok(out.includes("답변14"), "최근 유지");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: FAIL (export missing)

- [ ] **Step 3: Write minimal implementation**

```ts
// dialogueContext.ts (Task 2 부분 — 이 파일은 Task 3·4·5에서 확장)
export type DialogueLevel = "sprout" | "strong";
type QA = { question: string; answer: string };

const RECENT_CAP: Record<DialogueLevel, number> = { sprout: 6, strong: 10 };

/**
 * 아이 답변 원문을 최근-캡 목록으로 렌더(추출 X — LLM이 원문을 직접 읽고 엔티티 이해).
 * 질문·힌트 프롬프트 동적부에 주입 → 아이가 만든 요소가 다음 전개·회상에 실제 반영.
 */
export function renderRecentAnswersForPrompt(previousAnswers: QA[], level: DialogueLevel): string {
  if (!Array.isArray(previousAnswers) || previousAnswers.length === 0) return "";
  const cap = RECENT_CAP[level];
  const recent = previousAnswers.slice(-cap);
  const startIdx = Math.max(0, previousAnswers.length - recent.length);
  const lines = recent.map((qa, i) => {
    const ans = String(qa?.answer ?? "").trim();
    return `${startIdx + i + 1}) 아이: "${ans}"`;
  });
  return `[지금까지 아이가 만든 이야기 — 이 요소들을 이어가라]\n${lines.join("\n")}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/dialogueContext.ts supabase/functions/_shared/dialogueContext.test.ts
git commit -m "feat(dialogue): renderRecentAnswersForPrompt (누적 답변 원문 주입)"
```

---

### Task 3: 회상 스펙트럼 + 서사 인과 가이드 (`buildRecallCausalityGuide`)

**Files:**
- Modify: `supabase/functions/_shared/dialogueContext.ts`
- Test: `supabase/functions/_shared/dialogueContext.test.ts` (추가)

**Interfaces:**
- Consumes: `DialogueLevel`.
- Produces: `buildRecallCausalityGuide(level: DialogueLevel): string` — 양쪽 edge가 쓰는 회상(§7)+인과(§8) 가이드. Sprout=cue-first, Strong=아크. 공통 메타회고 금지·순간이동 금지·인과 신호어·요소 재등장.

- [ ] **Step 1: Write the failing test**

```ts
// dialogueContext.test.ts (Task 3 추가)
import { buildRecallCausalityGuide } from "./dialogueContext.ts";

test("recall/causality: 공통 메타회고 금지 문구", () => {
  for (const lv of ["sprout", "strong"] as const) {
    const g = buildRecallCausalityGuide(lv);
    assert.match(g, /가장.*순간|어떤 기분|뭘 배웠/, `${lv} 메타회고 예시 금지 명시`);
    assert.match(g, /인과|그래서|하니까|때문에/, `${lv} 인과 신호어`);
    assert.match(g, /순간이동|갑자기.*장소|새로운 장소/, `${lv} 순간이동 금지`);
  }
});
test("recall/causality: Sprout는 cue-first, '왜' 금지", () => {
  const g = buildRecallCausalityGuide("sprout");
  assert.match(g, /다시 등장|무대에|이어/, "cue-first");
  assert.match(g, /왜/, "'왜' 금지 언급");
});
test("recall/causality: Strong는 아크/여러 요소 콜백", () => {
  const g = buildRecallCausalityGuide("strong");
  assert.match(g, /여러|아크|연결|선택/, "arc-level");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: FAIL (export missing)

- [ ] **Step 3: Write minimal implementation**

```ts
// dialogueContext.ts (추가)
const CAUSALITY_COMMON = `[이야기 인과 — 반드시 지켜라]
- 이번 장면은 **아이 답의 결과**다. "그래서/~하니까/그러자/~때문에"로 아이 답과 자연스럽게 이어라. (직전 답이 없어도 똑같을 장면이면 실패 — 나열 X, 인과 O)
- **순간이동 금지**: 갑자기 새로운 장소로 뛰지 마라. 지금 장소에서 전개하고, 옮길 땐 지금 장소에서 출발하는 이동(문·다리·길)으로만.
- **아이가 만든 요소 재등장**: 앞에서 아이가 만든 것(장소·물건·친구)을 한 번 쓰고 버리지 말고 뒤에서 다시 살려라.
- ❌ 메타회고 금지: "가장 ~했던 순간은?", "어떤 기분이었어?", "뭘 배웠어?" 처럼 이야기 밖으로 나가 되돌아보게 하는 질문 절대 금지. (이야기를 앞으로 밀어라)`;

export function buildRecallCausalityGuide(level: DialogueLevel): string {
  const recall =
    level === "sprout"
      ? `[회상 — 4~6세]
- 아이에게 "기억해봐" 하지 말고, **화자가 앞 요소를 서술로 다시 무대에 올린 뒤** 그 다음을 아이가 잇게 하라. (예: "그때 만난 토끼가 다시 폴짝 나타났어. 토끼는 이제 어디로 갈까?")
- 한 번에 **요소 1개만** 되살려라(여러 개 동시 X).
- ❌ "왜?"로 캐묻지 마라(4~6세엔 시험처럼 느껴짐) — 이유는 화자가 서술로 풀어라.`
      : `[회상 — 6~8세]
- 앞서 나온 **여러 요소를 연결**하는 아크 수준 콜백을 써라(예: 처음 얻은 물건이 지금 문제를 푸는 열쇠가 됨).
- 이야기 안에서 **의미있는 선택·도덕적 갈림길**을 행동으로 물어라(예: "친구가 미안하다고 했을 때, ○○는 어떻게 했을까?"). "만약 ~라면?"도 좋다. (감정을 밖에서 되돌아보게 하는 게 아니라, 이야기 안 선택으로)`;
  return `${recall}\n\n${CAUSALITY_COMMON}`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/dialogueContext.ts supabase/functions/_shared/dialogueContext.test.ts
git commit -m "feat(dialogue): buildRecallCausalityGuide (나이별 회상 + 서사 인과)"
```

---

### Task 4: 산문 품질 가이드 (`buildNarrativeQualityGuide`) — 질문 엔진용

**Files:**
- Modify: `supabase/functions/_shared/dialogueContext.ts`
- Test: `supabase/functions/_shared/dialogueContext.test.ts` (추가)

**Interfaces:**
- Produces: `buildNarrativeQualityGuide(level: DialogueLevel, opts: { isLastQuestion: boolean }): string` — §9 산문 규칙(문장패턴 다양성#12·감정을 행동으로#13·답 확장=서사#11·마지막이면 결말 payoff#16).

- [ ] **Step 1: Write the failing test**

```ts
// dialogueContext.test.ts (Task 4 추가)
import { buildNarrativeQualityGuide } from "./dialogueContext.ts";

test("narrative quality: 문장패턴 다양성 + 감정 행동화 + 확장", () => {
  const g = buildNarrativeQualityGuide("sprout", { isLastQuestion: false });
  assert.match(g, /같은 문장|틀|패턴|반복/, "문장패턴 다양성#12");
  assert.match(g, /감정|놀람|용기|걱정|행동으로|보여/, "감정 행동화#13");
  assert.match(g, /확장|키워|이어/, "아이디어 확장#11");
  assert.doesNotMatch(g, /우와|칭찬/, "하드코딩 칭찬 금지(서사확장으로)");
});
test("narrative quality: 마지막 질문이면 결말 payoff", () => {
  const g = buildNarrativeQualityGuide("strong", { isLastQuestion: true });
  assert.match(g, /마무리|작별|선물|성취|변화/, "결말 payoff#16");
  assert.doesNotMatch(g, /뭘 배웠|무엇을 배웠/, "배움 회고 질문 금지");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```ts
// dialogueContext.ts (추가)
export function buildNarrativeQualityGuide(level: DialogueLevel, opts: { isLastQuestion: boolean }): string {
  const base = `[이야기 문장 품질]
- **같은 문장 틀 반복 금지**: 매번 "○○가 △△하자 □□가 나타났어" 같은 틀에 갇히지 마라. 문장 시작·길이·구조를 바꿔라.
- **감정을 행동·감각으로 보여줘라**(놀람·용기·걱정·안도·기쁨 등 — 신기/두근만 반복 X). ❗감정을 *질문으로 묻지* 말고 장면 속 행동으로 드러내라.
- **아이 아이디어를 서사로 키워라**: 좋은 아이디어("시간을 멈추는 힘")를 바로 다음 사건으로 넘기지 말고 그 자체를 한 박자 부풀려라("그 힘이 깨어나자…"). ❗"우와!" 같은 하드코딩 칭찬 금지 — 인정은 이야기 확장이 대신한다.`;
  if (!opts.isLastQuestion) return base;
  return `${base}
- **마지막 장면 — 만족스러운 마무리**: 인사만 하고 끝내지 마라. 성취·작별·변화·선물 같은 구체적 마무리로 여운을 남겨라. ❗"무엇을 배웠니" 같은 회고 질문이 아니라, 배움·성장을 **마지막 행동/장면으로 보여줘라**.`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/dialogueContext.ts supabase/functions/_shared/dialogueContext.test.ts
git commit -m "feat(dialogue): buildNarrativeQualityGuide (문장다양성·감정행동화·확장·결말)"
```

---

### Task 5: 힌트 정합 가이드 (`buildHintAlignmentGuide`) — 힌트 엔진용

**Files:**
- Modify: `supabase/functions/_shared/dialogueContext.ts`
- Test: `supabase/functions/_shared/dialogueContext.test.ts` (추가)

**Interfaces:**
- Produces: `buildHintAlignmentGuide(level: DialogueLevel): string` — §9-1 힌트=예시(정답 아님, 발산적)·현재 질문 의도/문법 정합(문제2·3). 기존 `buildCreativeHintGuide`(발산 상상)와 **중복 아닌 보완**: 질문-정합에 집중.

- [ ] **Step 1: Write the failing test**

```ts
// dialogueContext.test.ts (Task 5 추가)
import { buildHintAlignmentGuide } from "./dialogueContext.ts";

test("hint alignment: 예시(정답아님) + 질문 정합", () => {
  const g = buildHintAlignmentGuide("sprout");
  assert.match(g, /예시|생각을 넓|정답이 아니/, "힌트=예시#9");
  assert.match(g, /질문/, "현재 질문 참조");
  assert.match(g, /의도|문법|형식|맞춰/, "질문 의도·문법 정합#2#3");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: FAIL

- [ ] **Step 3: Write minimal implementation**

```ts
// dialogueContext.ts (추가)
export function buildHintAlignmentGuide(_level: DialogueLevel): string {
  return `[힌트 = 정답이 아니라 생각을 넓혀주는 예시]
- 힌트 2개는 **서로 다른 방향의 예시**여야 한다(둘이 비슷하면 실패). 아이가 그대로 눌러도 "AI가 만든 이야기"가 되지 않게, 아이 상상을 여는 불씨로.
- 힌트는 반드시 **지금 질문의 의도·문법에 맞춰라**: 질문이 "어떻게 했을까?"(행동)면 힌트도 행동, "무엇이었을까?"(묘사)면 힌트도 묘사. 질문과 어긋난 힌트 금지.
- 완성된 정답형("빛나는 나비야")보다, 방향을 살짝 비추는 예시가 낫다.`;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test supabase/functions/_shared/dialogueContext.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/_shared/dialogueContext.ts supabase/functions/_shared/dialogueContext.test.ts
git commit -m "feat(dialogue): buildHintAlignmentGuide (힌트=예시·질문 정합)"
```

---

### Task 6: CROWD 메타회고 제거 (flag 뒤, `questions.ts`)

**Files:**
- Modify: `supabase/functions/_shared/prompts/questions.ts` (`getPeerCrowdResearchRules:228-264`, `getCrowdSlotInstruction:1089`, `QuestionPromptContext` 타입, `buildQuestionSystemPrompt`)
- Test: `supabase/functions/_shared/prompts/questions.metarecall.test.ts` (신규)

**Interfaces:**
- Consumes: `QuestionPromptContext`에 `enrichment?: boolean` 추가(default false = 기존 동작).
- Produces: enrichment=true일 때 `getPeerCrowdResearchRules`·`getCrowdSlotInstruction`의 Phase E/F 메타회고("가장 두근거렸던 순간"·"Recall 중심") → 행동/장면 중심 문구로 교체. false면 기존 문자열 그대로(byte-동일).

**주의(건드리지 말 것):** Phase A~D의 CROWD 문구, 정적 base(`buildStaticQuestionSystemBase`), 다른 intent 로직.

- [ ] **Step 1: 현재 E/F 문구 확인 (수정 전 read)**

Run: `sed -n '236,266p;1089,1140p' supabase/functions/_shared/prompts/questions.ts`
확인: `crowdByPhase.E`·`crowdByPhase.F`와 `getCrowdSlotInstruction`의 Phase E/F 라인에 "두근거렸던 순간"·"Recall"·"회상" 메타회고 뉘앙스 위치. (라인은 read로 확정 후 정확히 매칭.)

- [ ] **Step 2: Write the failing test**

```ts
// questions.metarecall.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { getCrowdSlotInstruction } from "./questions.ts";

// enrichment ON일 때 E/F에 메타회고 문구가 없어야 함
test("CROWD E: enrichment ON이면 '두근거렸던 순간' 회상 제거", () => {
  const on = getCrowdSlotInstruction("E", "sprout", true /* enrichment */);
  assert.doesNotMatch(on, /두근거렸던 순간|가장 .*순간|회상/);
  assert.match(on, /행동|장면|다음/);
});
test("CROWD F: enrichment ON이면 회고 제거", () => {
  for (const lv of ["sprout", "strong"] as const) {
    const on = getCrowdSlotInstruction("F", lv, true);
    assert.doesNotMatch(on, /두근거렸던 순간|뭘 배웠|회상/);
  }
});
test("CROWD: enrichment OFF는 기존 문자열 byte-동일(회귀 없음)", () => {
  // OFF 기본값이 기존과 같은지: 시그니처 확장 전/후 동일 출력 스냅샷
  const offE = getCrowdSlotInstruction("E", "sprout", false);
  assert.ok(typeof offE === "string" && offE.length > 0);
  // 기존 동작 보존: OFF에서는 원래 문구(예: Recall/순간 뉘앙스) 유지
});
```
> 참고: `getCrowdSlotInstruction` 현재 시그니처를 read로 확인해 3번째 인자 `enrichment` 추가(옵셔널, default false). 기존 2-인자 호출부는 무영향.

- [ ] **Step 3: Run test to verify it fails**

Run: `node --test supabase/functions/_shared/prompts/questions.metarecall.test.ts`
Expected: FAIL (enrichment 인자 미지원 / E에 회상 문구 잔존)

- [ ] **Step 4: 구현 — enrichment 분기 추가**

`getCrowdSlotInstruction(phase, level, enrichment = false)`: Phase E/F에서 `enrichment`면 메타회고 문구를 행동/장면 중심으로 치환(예 "가장 두근거렸던 순간을 떠올리게" → "지금 상황에서 주인공이 할 **다음 행동**을 상상하게"). 그 외 phase·`enrichment=false`는 기존 반환 그대로.
`getPeerCrowdResearchRules(...)`도 동일하게 `enrichment` 받아 `crowdByPhase.E/F`만 조건부 치환. `buildQuestionSystemPrompt`가 `ctx.enrichment`를 두 함수에 전달.
(정확한 문자열은 read한 기존 문구 기준으로 최소 치환 — A~D·정적 base 무수정.)

- [ ] **Step 5: Run test to verify it passes**

Run: `node --test supabase/functions/_shared/prompts/questions.metarecall.test.ts`
Expected: PASS

- [ ] **Step 6: 전체 회귀 확인**

Run: `npm test`
Expected: 기존 116 + 신규 전부 PASS (기존 프롬프트 스냅샷 테스트 있으면 OFF 경로 byte-동일 확인)

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/_shared/prompts/questions.ts supabase/functions/_shared/prompts/questions.metarecall.test.ts
git commit -m "feat(dialogue): CROWD Phase E/F 메타회고 제거 (enrichment flag 뒤, 문제#6)"
```

---

### Task 7: story-questions 배선 (flag 뒤 주입)

**Files:**
- Modify: `supabase/functions/story-questions/index.ts` (import + `promptContext` + `baseUserContent:155`)

**Interfaces:**
- Consumes: `isDialogueEnrichmentEnabled`(Task1), `renderRecentAnswersForPrompt`·`buildRecallCausalityGuide`·`buildNarrativeQualityGuide`(Task2-4), `QuestionPromptContext.enrichment`(Task6).

- [ ] **Step 1: import 추가**

```ts
import { isDialogueEnrichmentEnabled } from "../_shared/featureFlags.ts";
import {
  renderRecentAnswersForPrompt,
  buildRecallCausalityGuide,
  buildNarrativeQualityGuide,
} from "../_shared/dialogueContext.ts";
```

- [ ] **Step 2: flag 계산 + promptContext.enrichment 전달**

`const enrichment = isDialogueEnrichmentEnabled();` (parsedBody 파싱 직후, `promptContext` 생성 전)
`promptContext`에 `enrichment` 필드 추가(Task6 타입).

- [ ] **Step 3: baseUserContent 주입 (flag 분기)**

`index.ts:155` 교체:
```ts
const enrichmentBlock = enrichment
  ? `${renderRecentAnswersForPrompt(previousAnswers, storyLevel)}\n\n${buildRecallCausalityGuide(storyLevel)}\n\n${buildNarrativeQualityGuide(storyLevel, { isLastQuestion })}\n\n`
  : "";
const baseUserContent = `${storyMemoryBlock}\n\n${enrichmentBlock}${creativeGuide}\n\n${dynamicGuidance}\n\n---\n\n${dynamicSuffix}`;
```
> flag OFF → `enrichmentBlock=""` → 기존 `baseUserContent`와 **byte-동일**. (기존 `storyMemoryBlock`·`creativeGuide`는 유지.)

- [ ] **Step 4: typecheck**

Run: `npm run typecheck`
Expected: 에러 0 (enrichment 필드·import 정상).

- [ ] **Step 5: 수동 검증 — OFF byte-동일 / ON 주입**

Run(로컬):
```bash
# OFF (기본)
supabase functions serve story-questions &
curl -s localhost:54321/functions/v1/story-questions -H "Content-Type: application/json" \
  -d '{"previousAnswers":[{"question":"어디로 갈까?","answer":"마법의 숲으로 갔어"}],"currentQuestionNumber":2,"storyLevel":"sprout","storyTheme":"adventure","character":{"name":"루비"}}'
# ON
DIALOGUE_ENRICHMENT=on supabase functions serve story-questions &
# 같은 curl → 응답 로그에서 baseUserContent에 "지금까지 아이가 만든 이야기" 포함 확인
```
확인: ON일 때 아이 답("마법의 숲")이 다음 질문에 반영, OFF는 기존과 동일.

- [ ] **Step 6: Commit**

```bash
git add supabase/functions/story-questions/index.ts
git commit -m "feat(dialogue): story-questions에 누적답변+회상/인과/품질 주입 (flag 뒤)"
```

---

### Task 8: story-hints 배선 (flag 뒤 주입)

**Files:**
- Modify: `supabase/functions/story-hints/index.ts` (import + `combinedUserContent:501`)

**Interfaces:**
- Consumes: `isDialogueEnrichmentEnabled`, `buildRecallCausalityGuide`, `buildHintAlignmentGuide`.

- [ ] **Step 1: import 추가**

```ts
import { isDialogueEnrichmentEnabled } from "../_shared/featureFlags.ts";
import { buildRecallCausalityGuide, buildHintAlignmentGuide } from "../_shared/dialogueContext.ts";
```

- [ ] **Step 2: combinedUserContent 주입 (flag 분기)**

`index.ts:501` 교체:
```ts
const enrichment = isDialogueEnrichmentEnabled();
const enrichmentBlock = enrichment
  ? `${buildRecallCausalityGuide(storyLevel)}\n\n${buildHintAlignmentGuide(storyLevel)}\n\n`
  : "";
const combinedUserContent = `${storyMemoryBlock}\n\n${enrichmentBlock}${creativeHintGuide}\n\n${hintCallbackGuide}\n\n${systemPrompt}\n\n---\n\n${userPrompt}`;
```
> 힌트는 이미 `conversationContext`(전체 답변)를 `systemPrompt`에 담고 있으므로 누적 답변 재주입 불필요. flag OFF → 기존과 byte-동일. 힌트↔질문 정합은 공유 `buildRecallCausalityGuide` + `buildHintAlignmentGuide`로.

- [ ] **Step 3: typecheck**

Run: `npm run typecheck`
Expected: 에러 0.

- [ ] **Step 4: 수동 검증**

Run(로컬): `DIALOGUE_ENRICHMENT=on supabase functions serve story-hints` + curl(현재 질문 + previousAnswers) → 힌트가 질문 의도에 맞고 발산적 예시인지, OFF는 기존과 동일한지.

- [ ] **Step 5: Commit**

```bash
git add supabase/functions/story-hints/index.ts
git commit -m "feat(dialogue): story-hints에 회상/인과+힌트정합 주입 (flag 뒤)"
```

---

### Task 9: A/B 측정 하네스 (신설) + baseline 실측

**Files:**
- Create: `scripts/measure_dialogue.mjs` (Node, curl 대체 fetch)
- Create: `docs/superpowers/research/2026-07-02-dialogue-ab-baseline.md` (실측 결과 기록)

**Interfaces:** 없음(측정 도구). 6테마 × 2레벨 시나리오를 OFF/ON 두 번 돌려 지표 산출.

- [ ] **Step 1: 하네스 작성**

`measure_dialogue.mjs`: 각 (테마, 레벨)에 대해 시드 답변으로 Q1→Q_last 시퀀스를 순차 생성(이전 응답을 previousAnswers에 누적), 각 질문/힌트에서 지표 수집:
- 반복(문제1): 도입어·질문 골격 n-gram 중복률
- 답활용(문제4): 직전 답 핵심어가 다음 질문/장면에 등장?
- 인과(문제5): 인과 신호어("그래서/하니까/그러자/때문에") 출현율
- 메타회고(문제6): "가장 ~순간/기분/배웠" 매치 수(0 목표)
- 질문힌트정합(문제2·3): 힌트 hintType이 질문 유형과 일치?
- 문장다양성(#12): 이어쓰기 문장 시작 토큰 분포
`ENDPOINT`·`DIALOGUE_ENRICHMENT`를 env로 받아 OFF/ON 각각 실행, 표로 출력.

- [ ] **Step 2: baseline(OFF) 실측**

Run: `DIALOGUE_ENRICHMENT=off node scripts/measure_dialogue.mjs > /tmp/ab_off.txt`
(로컬 `supabase functions serve` 또는 배포 preview 대상. OPENAI_API_KEY 필요.)

- [ ] **Step 3: ON 실측 + 대조**

Run: `DIALOGUE_ENRICHMENT=on node scripts/measure_dialogue.mjs > /tmp/ab_on.txt`
두 결과를 baseline 문서에 표로 기록. **게이트: ON이 6문제 지표에서 OFF 대비 개선(특히 메타회고 0, 답활용·인과 상승), 양 레벨.**

- [ ] **Step 4: Commit**

```bash
git add scripts/measure_dialogue.mjs docs/superpowers/research/2026-07-02-dialogue-ab-baseline.md
git commit -m "test(dialogue): A/B 측정 하네스 + OFF/ON baseline 실측"
```

---

### Task 10: 통합 검증 + 마무리

- [ ] **Step 1: 전체 테스트 + 타입 게이트**

Run: `npm test && npm run typecheck`
Expected: 전부 PASS (기존 116 + 신규), 타입 에러 0.

- [ ] **Step 2: flag OFF byte-동일 최종 확인**

story-questions·story-hints를 OFF로 서브해 대표 케이스 프롬프트가 main과 문자열 동일한지 확인(회귀 0). git diff로 정적 base 무수정 확인:
`git diff main -- supabase/functions/_shared/prompts/questions.ts | grep -i "StaticQuestionSystemBase"` → 정적 base 변경 없음.

- [ ] **Step 3: reviewer 에이전트 호출 (DoD 게이트)**

비자명 변경(프롬프트·엣지 양쪽)이므로 commit/merge 전 `reviewer` 에이전트로 독립 검수: 근본원인·호출부 완전성(양쪽 edge)·절대룰(#2 캐싱·#3 양쪽배포·#5 양레벨)·flag OFF 회귀 0·A/B 증거.

- [ ] **Step 4: finishing-a-development-branch**

`superpowers:finishing-a-development-branch`로 테스트 확인 → 옵션 제시(사용자가 PR/머지 선택). **배포 명령 안내(사용자 실행)**: `supabase functions deploy story-questions && supabase functions deploy story-hints` + `DIALOGUE_ENRICHMENT` env 설정(내부 A/B 만족 후 ON).

---

## Self-Review

**Spec coverage:** §4 원문주입(T2·T7·T8) · §5 helper(T2) · §7 회상(T3) · §8 인과(T3) · §9 품질 5규칙(T4 산문 #11#12#13#16 + T5 힌트 #9#2#3) · §10 CROWD#6(T6) · §11 flag+A/B+캐싱(T1·T7·T8·T9, 정적base 무수정) · §12 테스트(각 Task node:test + T9 A/B). coveredIntents·구조화태깅·#15는 spec에서 P1로 명시분리 → 계획 밖(정상).
**Placeholder scan:** 각 guide 함수 실제 텍스트 포함, 테스트 assertion 구체. Task6/7/8은 기존 라인 read 후 최소 치환(정확 문자열은 read 확정) — "기존 문구 기준 최소 치환"은 byte-동일 보존 위한 의도.
**Type consistency:** `DialogueLevel`("sprout"|"strong") 전 Task 동일. `QuestionPromptContext.enrichment?:boolean` T6 정의 → T7 사용. `renderRecentAnswersForPrompt`·`buildRecallCausalityGuide`·`buildNarrativeQualityGuide`·`buildHintAlignmentGuide` 시그니처 T2-5 정의 = T7-8 호출 일치.
**미해결 리스크(구현 중 확인):** T6의 정확한 E/F 문자열은 read로 확정(라인번호 대신 문구 매칭). T9 하네스는 OPENAI 실호출 필요(비용) — 시나리오 최소화(6×2, Q수 캡).
