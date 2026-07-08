# Companion Agency Refine (커밋 A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** companion-native 대화에서 캐릭터를 "나 뭐 할까?" 리모컨 → 자기 의지(70/30)·설렘형 긴장·상태 기억을 가진 동행으로. 프롬프트+검증기+결정론 주입만(계약 변경 0).

**Architecture:** system base(캐시 안정) 하드룰 교체 + turn guide에 결정론 유도-상태·테마 주입 + 검증기 동시 개정 + best-of 재시도. Sprout·flag-gated.

**Tech Stack:** Deno/TS edge functions, OpenAI gpt-4o, node:test.

**Spec:** `docs/superpowers/specs/2026-07-04-companion-agency-refine-design.md`

## Global Constraints

- **Sprout only**: `companionNative = COMPANION_CHAT && level==='sprout'`. Strong·OFF는 **byte-동일**(companion 분기 밖 무수정).
- **덧대기 금지, 교체**: 하드룰을 바꾸되 새 섹션 추가 금지. `buildCompanionSystemBase("sprout").length < 1600`(현 1357), `buildCompanionTurnGuide(...).length < 700`.
- **캐싱(절대룰 #2)**: `buildCompanionSystemBase`는 per-request 값 주입 금지(static 유지). 테마·상태·이름은 **turn guide(user)** 에만.
- **품질(①②④)은 코드 검증 불가** → 배포 후 dialogue-immersion-judge가 유일 게이트. 검증기는 포맷만.
- 게이트: `npm test`(node:test) + `npm run typecheck`(tsconfig.app.json). 배포: `supabase functions deploy story-questions story-hints`.

---

### Task 1: deriveCompanionState — 답변 로그 순수 유도 상태

**Files:**
- Create: `supabase/functions/_shared/companionState.ts`
- Test: `supabase/functions/_shared/companionState.test.ts`

**Interfaces:**
- Produces: `interface CompanionState { operations: string[]; items: string[]; allies: string[] }`; `deriveCompanionState(answers: { question: string; answer: string }[]): CompanionState`; `renderCompanionState(s: CompanionState): string`.

- [ ] **Step 1: Write failing tests**

```ts
import { test } from "node:test";
import assert from "node:assert";
import { deriveCompanionState, renderCompanionState } from "./companionState.ts";

test("작전/아이템/동료 분류", () => {
  const s = deriveCompanionState([
    { question: "q", answer: "무지개 작전이야" },
    { question: "q", answer: "빛나는 열쇠를 얻었어" },
    { question: "q", answer: "용이랑 친구가 됐어" },
  ]);
  assert.ok(s.operations.some((x) => x.includes("무지개")));
  assert.ok(s.items.some((x) => x.includes("열쇠")));
  assert.ok(s.allies.some((x) => x.includes("용")));
});

test("중복 답변 dedupe (재실행/더블탭 무해)", () => {
  const a = [{ question: "q", answer: "무지개 작전" }, { question: "q", answer: "무지개 작전" }];
  const s = deriveCompanionState(a);
  assert.equal(s.operations.length, 1);
});

test("멱등: 같은 입력 N번 → 동일", () => {
  const a = [{ question: "q", answer: "빛나는 열쇠" }];
  assert.deepEqual(deriveCompanionState(a), deriveCompanionState(a));
});

test("원본 불변 + 빈 입력 안전", () => {
  const a = [{ question: "q", answer: "용 친구" }];
  const copy = JSON.parse(JSON.stringify(a));
  deriveCompanionState(a);
  assert.deepEqual(a, copy);
  assert.deepEqual(deriveCompanionState([]), { operations: [], items: [], allies: [] });
});

test("render: 있으면 '지금까지' 헤더, 없으면 빈 문자열", () => {
  assert.equal(renderCompanionState({ operations: [], items: [], allies: [] }), "");
  const r = renderCompanionState({ operations: ["무지개 작전"], items: ["열쇠"], allies: [] });
  assert.ok(r.includes("지금까지") && r.includes("무지개 작전") && r.includes("열쇠"));
});
```

- [ ] **Step 2: Run → fail** (`node --test supabase/functions/_shared/companionState.test.ts`, "module not found")

- [ ] **Step 3: Implement**

```ts
/** companion 상태 = 답변 로그의 순수 유도(저장 X → 멱등). spec D4. */
export interface CompanionState { operations: string[]; items: string[]; allies: string[]; }

export function deriveCompanionState(
  answers: { question: string; answer: string }[],
): CompanionState {
  const seen = new Set<string>();
  const st: CompanionState = { operations: [], items: [], allies: [] };
  for (const a of Array.isArray(answers) ? answers : []) {
    const raw = (a?.answer ?? "").trim();
    const key = raw.replace(/\s+/g, "").toLowerCase();
    if (key.length < 2 || seen.has(key)) continue;
    seen.add(key);
    if (/작전|계획|비밀/.test(raw)) st.operations.push(raw);
    else if (/열쇠|지도|검|보석|상자|반지|꽃|씨앗/.test(raw)) st.items.push(raw);
    else if (/친구|요정|용|동료|만났|함께/.test(raw)) st.allies.push(raw);
  }
  return st;
}

export function renderCompanionState(s: CompanionState): string {
  const parts = [...s.operations, ...s.items, ...s.allies];
  if (parts.length === 0) return "";
  return `[지금까지] ${parts.join(" · ")} — 새 대사에서 이걸 잊지 말고 자연스럽게 이어가.`;
}
```

- [ ] **Step 4: Run → pass**
- [ ] **Step 5: Commit** `feat(companion): deriveCompanionState — 답변 로그 순수 유도 상태 (D4)`

---

### Task 2: themeAnchor — 테마 결정론 앵커

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` (export 추가)
- Test: `supabase/functions/_shared/prompts/companionQuestion.test.ts` (append)

**Interfaces:**
- Produces: `themeAnchor(theme: string): string`.

- [ ] **Step 1: Write failing tests** (append)

```ts
import { themeAnchor } from "./companionQuestion.ts";
test("themeAnchor: 6테마 각각 다른 문자열 + 폴백", () => {
  assert.ok(themeAnchor("magic").includes("마법"));
  assert.ok(themeAnchor("friendship").includes("우정") || themeAnchor("friendship").includes("함께"));
  assert.notEqual(themeAnchor("magic"), themeAnchor("adventure"));
  assert.equal(themeAnchor("존재안함"), themeAnchor("adventure")); // 안전 폴백
});
```

- [ ] **Step 2: Run → fail**
- [ ] **Step 3: Implement** (companionQuestion.ts에 추가)

```ts
const THEME_ANCHOR: Record<string, string> = {
  magic: "여긴 마법 세계 — 주문·마법 규칙이 살아있게.",
  adventure: "여긴 모험 세계 — 낯선 길·발견·도전 위주.",
  friendship: "여긴 우정 세계 — 함께·도움·화해 위주.",
  animal: "여긴 동물 세계 — 동물 친구들과의 교감.",
  space: "여긴 우주 세계 — 별·행성·미지의 신비.",
  dream: "여긴 꿈 세계 — 말랑말랑 비현실 논리.",
};
export function themeAnchor(theme: string): string {
  return THEME_ANCHOR[theme] ?? THEME_ANCHOR.adventure;
}
```
> 6 테마 키는 실제 테마 enum과 일치시킬 것(구현 시 `prompts/questions.ts` 또는 theme 소스 grep으로 확인 — magic/adventure/friendship/animal/space/dream이 실제 키인지 검증, 다르면 실제 키로 교체).

- [ ] **Step 4: Run → pass**
- [ ] **Step 5: Commit** `feat(companion): themeAnchor 결정론 테마 맵 (D4)`

---

### Task 3: buildCompanionSystemBase 재작성 (70/30·긴장·인과) + 길이 예산

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` (`buildCompanionSystemBase` 하드룰 교체)
- Test: `companionQuestion.test.ts` (기존 갱신 + 길이 예산)

**Interfaces:** 시그니처 무변경 `buildCompanionSystemBase(level: WriterLevel): string`.

- [ ] **Step 1: 테스트 갱신** — 기존 "system base: 아이를 이름으로 부름 + 자기 행동을 물음"는 "나 이제 뭐 할까?" 문구에 의존하지 않게. 추가:

```ts
test("system base: 70/30 — 빈 위임 금지 + 구체 갈림길", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/70|먼저.*행동|리드|갈림길|두 갈래/.test(s), "70/30 지시");
  assert.ok(/빈 위임|뭐 할까.*금지|고르게/.test(s));
});
test("system base: 설렘형 긴장 (공포 0)", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/조마조마|두근|될까 말까|설렘/.test(s));
  assert.ok(/공포|무섭|위협/.test(s), "공포 0 명시(금지어로 등장)");
});
test("system base: 인과 논리 (비약 금지)", () => {
  assert.ok(/논리|이어지는|비약/.test(buildCompanionSystemBase("sprout")));
});
test("system base 길이 예산 < 1600", () => {
  assert.ok(buildCompanionSystemBase("sprout").length < 1600, buildCompanionSystemBase("sprout").length + "자");
  assert.ok(buildCompanionSystemBase("strong").length < 1600);
});
```

- [ ] **Step 2: Run → fail**
- [ ] **Step 3: 하드룰 교체** — companionQuestion.ts:20-26 영역. **룰 3 폐기→70/30, 룰 6 인과 강화, 긴장 룰 추가, 예시 교체.** (새 섹션 추가 아니라 룰 텍스트 교체. 1600자 유지.) 교체 후 문구 예:
  - 룰 3(교체): `**[70/30] 먼저 네가 하고 싶은 것·감정·행동을 보여주고(앞부분), 마지막에 아이에게 **구체적인 두 갈림길**을 물어. "나 이제 뭐 할까?" 빈 위임 금지 — 너는 리드하고 아이는 고른다.`
  - 룰 6(강화): `**인과**: 첫 문장은 아이 직전 선택의 결과 — 그 선택에서 **논리적으로 이어지는** 것만(비약 금지).`
  - 신규 긴장 룰: `**[설렘형 긴장]** '될까 말까' 조마조마·두근두근 한 스푼, 반드시 아이 선택으로 **성공** 해소. 공포·실패·위협·비난 0.`
  - 좋은 예 교체: 위 spec D1의 보트 예시.
- [ ] **Step 4: Run → pass** (typecheck 포함)
- [ ] **Step 5: Commit** `feat(companion): system base 70/30 자기의지+설렘긴장+인과 (D1/D2/D3)`

---

### Task 4: buildCompanionTurnGuide — 상태·테마 주입 + tail 재강조 + 길이 예산

**Files:**
- Modify: `companionQuestion.ts` (`buildCompanionTurnGuide` 시그니처에 `theme`, `stateLine` 추가)
- Test: `companionQuestion.test.ts`

**Interfaces:**
- Consumes: Task1 `renderCompanionState` 결과(문자열), Task2 `themeAnchor`.
- Produces: `buildCompanionTurnGuide(input: { level; phase; index; heroName; childName; theme: string; stateLine: string; isFirstQuestion; isLastQuestion; isJackpot }): string` — **`theme`·`stateLine` 2개 신규 필드**(호출부 Task 7에서 갱신).

- [ ] **Step 1: 테스트** — 기존 turn guide 테스트에 신규 필드 추가(모든 호출에 `theme:"adventure", stateLine:""`). 추가:

```ts
test("turn guide: 상태·테마 주입 + tail 70/30 재강조", () => {
  const g = buildCompanionTurnGuide({ level:"sprout", phase:"C", index:0, heroName:"별이", childName:"지은", theme:"magic", stateLine:"[지금까지] 무지개 작전", isFirstQuestion:false, isLastQuestion:false, isJackpot:false });
  assert.ok(g.includes("무지개 작전"), "상태 주입");
  assert.ok(g.includes("마법"), "테마 앵커 주입");
  assert.ok(/두 갈래|갈림길|고르게/.test(g.slice(-120)), "tail(마지막)에 70/30 재강조");
});
test("turn guide 길이 예산 < 700", () => {
  const g = buildCompanionTurnGuide({ level:"sprout", phase:"D", index:0, heroName:"별이", childName:"지은", theme:"adventure", stateLine:"", isFirstQuestion:false, isLastQuestion:false, isJackpot:false });
  assert.ok(g.length < 700, g.length + "자");
});
```

- [ ] **Step 2: Run → fail** (시그니처 불일치 typecheck)
- [ ] **Step 3: Implement** — input에 `theme`·`stateLine` 추가. 본문에 `themeAnchor(theme)` 한 줄 + `stateLine`(있으면) 주입. 마지막 줄을 `"…${child}아, 네가 나 대신 **두 갈래 중 하나** 골라줘"` 식 70/30 재강조로(현행 "나 이제 뭐 할까?처럼" 문구 교체). isFirstQuestion 분기는 인사 유지(단 옛날이야기 금지 유지).
- [ ] **Step 4: Run → pass**
- [ ] **Step 5: Commit** `feat(companion): turn guide 상태·테마 주입 + tail 70/30 재강조 (D4)`

---

### Task 5: buildCompanionHintGuide — 구어체 + 반스포일러

**Files:**
- Modify: `supabase/functions/_shared/companionChat.ts` (`buildCompanionHintGuide`)
- Test: `companionChat.test.ts`

**Interfaces:** 시그니처 무변경.

- [ ] **Step 1: 테스트 추가**

```ts
test("companion hint: 구어체 강제 + 과거형/결과 금지 명시", () => {
  const g = buildCompanionHintGuide("sprout", "C", 0);
  assert.ok(/~자|~해봐|구어/.test(g), "구어체");
  assert.ok(/과거형|결과|되었어|스포/.test(g), "반스포일러(과거형/결과 금지)");
});
```

- [ ] **Step 2: Run → fail**
- [ ] **Step 3: Implement** — 기존 guide에 2줄 추가(D5): `무조건 아동 구어 ~자!/~해봐! (평서문·명령조·존댓말 금지)` + `과거형·결과-상태("~가 되었어") 금지 — 현재형 행동 제안만(스포일러 방지)`. 기존 "질문과 어긋난 힌트 금지"는 유지.
- [ ] **Step 4: Run → pass**
- [ ] **Step 5: Commit** `feat(companion): 힌트 구어체+반스포일러 강화 (D5)`

---

### Task 6: 검증기 동시 개정 (storyQuestionValidation.ts companion 분기)

**Files:**
- Modify: `supabase/functions/_shared/storyQuestionValidation.ts` (companion early-return 분기 + 헬퍼 2개)
- Test: `storyQuestionValidation.test.ts`

**Interfaces:** `validateGeneratedStoryQuestion` 시그니처 무변경(companion 분기 내부만).

- [ ] **Step 1: 테스트** — 기존 companion 테스트 유지 + 추가:

```ts
test("companion: 70/30 긴 대사(5문장) 통과", () => {
  const t = "지은아, 나 빛을 따라왔더니 연못이 나왔어! 나 보트 타고 건너보고 싶어. 근데 물이 깊어서 조마조마해. 그래도 네가 있으니 괜찮아. 지은아, 나 혼자 저을까 아니면 같이 저을까?";
  const r = validateGeneratedStoryQuestion({ text: t, keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, r.reasons.join());
});
test("companion: 3인칭 부분일치 오탐 없음('특별이' 통과)", () => {
  const t = "지은아, 특별이 반짝이는 문이 나왔어! 나 두근거려. 지은아, 왼쪽 갈까 오른쪽 갈까?";
  const r = validateGeneratedStoryQuestion({ text: t, keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(r.ok, "heroName 부분일치 오탐: " + r.reasons.join());
});
test("companion: 진짜 3인칭('별이가 갔어')는 여전히 실패", () => {
  const r = validateGeneratedStoryQuestion({ text: "별이가 문으로 갔어. 지은아 뭐 할까?", keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C", companionNative: true, heroName: "별이" });
  assert.ok(!r.ok);
});
```

- [ ] **Step 2: Run → fail**
- [ ] **Step 3: Implement** — companion 분기(storyQuestionValidation.ts:292-313):
  - 문장 수 `sc < 2 || sc > 4` → **`sc < 2 || sc > 6`**.
  - `(text.match(/[?？]/g)||[]).length !== 1` → **`countChildFacingQuestions(text) !== 1`**.
  - 3인칭 부분일치 → **`isThirdPersonSubject(text, v.heroName)`**.
  - 헬퍼 추가:
```ts
function countChildFacingQuestions(text: string): number {
  return text.split(/(?<=[.!?…。！？])\s+/).filter((s) => /[?？]\s*$/.test(s.trim())).length;
}
function isThirdPersonSubject(text: string, hero?: string): boolean {
  if (!hero || hero.length < 2) return false;
  const h = hero.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[\\s.!?…。「("'])${h}(는|가|은|이)\\s*\\S*?(했|였|었|한다|보였|들렸|웃었|갔)`, "u");
  return re.test(text);
}
```
  - **비-companion 분기(315줄 이하)는 무수정**(byte-동일).
- [ ] **Step 4: Run → pass** (typecheck 포함)
- [ ] **Step 5: Commit** `fix(companion): 검증기 70/30 수용 + 3인칭 오탐 제거 (D6)`

---

### Task 7: story-questions 배선 — 상태·테마 주입 + best-of 재시도

**Files:**
- Modify: `supabase/functions/story-questions/index.ts`
- (기존 companionQuestion.test 등은 Task 1-6에서 커버)

**Interfaces:**
- Consumes: Task1 `deriveCompanionState`/`renderCompanionState`, Task2 `themeAnchor`, Task4 turn guide 신규 필드.

- [ ] **Step 1: 배선** — companionNative `baseUserContent` 구성부:
  - import: `deriveCompanionState, renderCompanionState` (companionState.ts), `themeAnchor` (companionQuestion.ts).
  - `buildCompanionTurnGuide` 호출에 `theme: storyTheme || "adventure"`, `stateLine: renderCompanionState(deriveCompanionState(previousAnswers))` 추가.
- [ ] **Step 2: best-of 루프** — `for (attempt=1; attempt<=2)` → **`<=3`**. 실패 후보 중 **위반 수 최소**를 보존, 성공 없으면 그걸 출고:
```ts
let best = { text: "", violations: Infinity };
// 루프 안, validation 후:
if (validation.ok) { question = candidate; break; }
if (validation.reasons.length < best.violations) best = { text: candidate, violations: validation.reasons.length };
lastValidationReasons = validation.reasons;
// 루프 후:
if (!question) question = best.text;
```
  - **companionNative일 때만** best-of 적용해도 되고 전체 적용해도 되나, **비-companion 회귀 방지 위해 companionNative 조건부** 권장(구현 시 판단, OFF byte-동작 보존 우선).
- [ ] **Step 3: typecheck + 관련 test** — `npm run typecheck`, `npm test`. companionNative=false(Strong/OFF) 경로 무변경 확인.
- [ ] **Step 4: Commit** `feat(companion): story-questions 상태·테마 주입 + best-of 재시도 (D4/D7)`

---

## Self-Review 체크

- 스펙 커버: D1(T3)·D2(T3)·D3(T3)·D4(T1·T2·T4·T7)·D5(T5)·D6(T6)·D7(T7)·D8(T3·T4 길이테스트). ✅
- Non-goal(커밋B 병합·상태 영속·Strong)은 계획에 없음. ✅
- OFF/Strong byte-동일: T6 early-return 격리, T7 companionNative 조건부. 각 태스크 "비-companion 무수정" 명시. ✅
- 배포: story-questions(+ story-hints Task 5 반영) 함께.

## 실측 게이트 (배포 후, 코드 아님)

dialogue-immersion-judge로 Sprout 대화 채점(이전 3.0/10 대비) + 6테마 일관성 + 힌트 싱크. **이게 ①②④ 품질의 유일 게이트.** ⑥(미스매치) 잔존 시 커밋 B(병합) 착수 판단.
