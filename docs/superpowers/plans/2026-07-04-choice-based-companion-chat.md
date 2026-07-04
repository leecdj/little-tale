# 선택형 스토리 게임 대화 (동행 캐릭터 화자 재배치 + 5각도) — 구현 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 채팅을 취조에서 선택형 스토리 게임으로 — 루비(생성 캐릭터)가 in-world로 말 걸고, 아이 실명으로 답하며, 선택이 다음 문장에서 세계 반응으로 되돌아온다. 책 주인공·파이프라인·이미지 일관성 무손상.

**Architecture:** 기존 intent 로테이션 위에 **직교 5각도 결정론 스케줄**을 동적(user) 프롬프트부에 얹는다(정적 base diff=0 → gpt-4o 캐시 보존). 신규 flag `COMPANION_CHAT`으로 프론트+edge 동시 게이트(OFF=현행 byte-동일). 아이이름 book-gen 누수는 server-side strip(양 edge, q+a) + 프롬프트 규칙으로 막는다.

**Tech Stack:** Supabase Edge Functions (Deno/TS), OpenAI gpt-4o, React 18 + Vite (frontend), node:test 순수 유닛(vitest는 이 환경 hang), zod 요청 검증.

**Spec:** [`docs/superpowers/specs/2026-07-04-choice-based-companion-chat-design.md`](../specs/2026-07-04-choice-based-companion-chat-design.md) (design-reviewer 반영본).

## Global Constraints

- **절대룰 #2 (캐싱):** `buildStaticQuestionSystemBase`/`buildStaticHintsSystemBase` **무수정**. 신규 프롬프트는 전량 동적(user)부. (정적 base 변경 = 캐시 재워밍.)
- **절대룰 #3 (배포):** `story-questions`·`story-hints`는 **동시 배포**. book-gen 경로 변경 시 `chat-summary-titles`·`generate-story-pages` 배포.
- **절대룰 #5 (분기):** Sprout(10문항)·Strong(15문항) 양쪽 구현·검증.
- **절대룰 #8 (일관성):** 아이이름이 book-gen(StoryAnalysis→factPack→pages)로 새면 유령 캐릭터 → 참조 이미지 없음 → 일관성 붕괴. Task 5가 지킴.
- **flag OFF = 현행 byte-동일:** `COMPANION_CHAT` OFF일 때 프론트 라벨·edge 프롬프트·childName 전달 전부 현행과 동일.
- **테스트 러너:** `npm test` = `node --test` (모든 `*.test.ts`). vitest 금지.
- **타입 게이트:** `npm run typecheck` (= tsconfig.app.json = CI). `tsc -p tsconfig.json` 아님.
- **브랜치:** `feat/choice-based-companion-chat` (이미 생성됨). main 직접 커밋 금지. 배포는 사용자가 main 머지 후.
- **angle enum (단일 소스):** `"immediate" | "roleReversal" | "conspiracy" | "predictionBreak" | "ritual"` = ①②③④⑤.

---

## Phase 1 — 순수 helper (TDD, 배선 없음)

### Task 1: `stripCompanionAddress` — 아이이름·2인칭 strip 순수 helper

**Files:**
- Create: `supabase/functions/_shared/companionChat.ts`
- Test: `supabase/functions/_shared/companionChat.test.ts`
- Reuse: `supabase/functions/_shared/hintSanitizer.ts:13` `stripCharacterName(hint, name?)` (이름+조사 strip, 단어내부 미제거 검증됨)

**Interfaces:**
- Consumes: `stripCharacterName(hint: string, name?: string): string` (기존 export)
- Produces: `stripCompanionAddress(text: string, childName?: string): string` — 아이 실명(+조사) + 2인칭 호칭("너"·"네가"·"너의"·"널")을 제거/중립화. book-gen 입력의 질문·답변 양쪽에 적용.

- [ ] **Step 1: 실패 테스트 작성** — `supabase/functions/_shared/companionChat.test.ts`

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { stripCompanionAddress } from "./companionChat.ts";

test("strip: 아이 실명 + 조사 제거 (호격 '야')", () => {
  const out = stripCompanionAddress("별이야, 손전등을 켜줘!", "별이");
  assert.ok(!out.includes("별이"), "이름 제거");
  assert.match(out, /손전등을 켜줘/, "나머지 문장 보존");
});
test("strip: 주격 '별이가' → 이름 제거(유령 인물 방지)", () => {
  const out = stripCompanionAddress("별이가 문을 열었어", "별이");
  assert.ok(!out.includes("별이"), "주격도 제거");
});
test("strip: 2인칭 '네가' 중립화", () => {
  const out = stripCompanionAddress("네가 앞장서줘", "별이");
  assert.ok(!/네가|너의|널\b/.test(out), "2인칭 제거");
});
test("strip: 단어 내부 이름은 미제거 (꿈꾸는 별이야 → 야 버그 방지)", () => {
  const out = stripCompanionAddress("꿈꾸는 별이야기", "별이");
  assert.match(out, /꿈꾸는 별이야기/, "단어 내부 미제거");
});
test("strip: childName 없으면 원문 그대로", () => {
  assert.equal(stripCompanionAddress("안녕", undefined), "안녕");
  assert.equal(stripCompanionAddress("안녕", ""), "안녕");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/companionChat.test.ts`
Expected: FAIL — `stripCompanionAddress` not exported / module not found.

- [ ] **Step 3: 최소 구현** — `supabase/functions/_shared/companionChat.ts`

```typescript
/**
 * 선택형 스토리 게임 대화(동행 캐릭터) — 순수 로직.
 * spec: docs/superpowers/specs/2026-07-04-choice-based-companion-chat-design.md
 */
import { stripCharacterName } from "./hintSanitizer.ts";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const SECOND_PERSON = /(?:^|(?<=\s))(너의|네가|너를|너는|널|너)(?=$|[\s,.!?…])/g;

/**
 * book-gen 입력(질문·답변)에서 아이 호칭을 제거해 유령 2번째 캐릭터 방지(spec §3).
 * ⚠️ stripCharacterName은 주격/목적격 등 조사는 잡지만 **호격 "야/아"는 의도적으로 제외**
 * ("별이야기" 단어 보존용). companion 호칭("별이야,")은 반드시 제거해야 하므로 호격을 추가 처리.
 * 단어 내부 보존을 위해 호격 뒤가 한글이 아닐 때만 제거.
 */
export function stripCompanionAddress(text: string, childName?: string): string {
  const n = (childName ?? "").trim();
  if (!n) return text;
  // 1) 조사 붙은 이름(주격 "별이가" 등) — 검증된 stripCharacterName 재사용.
  let out = stripCharacterName(text, n);
  // 2) 호격("별이야"/"별이아") — 뒤가 한글이 아닐 때만(→ "별이야기" 보존).
  out = out.replace(new RegExp(`${escapeRegExp(n)}(?:야|아)(?![가-힣])`, "g"), "");
  // 3) 2인칭 호칭 중립화.
  out = out.replace(SECOND_PERSON, "");
  // 4) 잔여 호격 쉼표("별이야, " → " ")·중복 공백 정리.
  out = out.replace(/\s{2,}/g, " ").replace(/(^|\s)[,、]\s*/g, "$1").trim();
  return out;
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/companionChat.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/companionChat.ts supabase/functions/_shared/companionChat.test.ts
git commit -m "feat(companion): stripCompanionAddress 순수 helper (아이이름 누수 가드)"
```

---

### Task 2: 각도 스케줄 — `getAngleForTurn` + `phaseLocalIndex`

**Files:**
- Modify: `supabase/functions/_shared/companionChat.ts` (append)
- Test: `supabase/functions/_shared/companionChat.test.ts` (append)
- Reference: `supabase/functions/_shared/types.ts:451` `getChatPhase`, `:337` `getQuestionCountForLevel`, `:393-413` CHAT_PHASE_INFO_SPROUT/STRONG (Sprout A:1 B:1 C:2 D:3 E:2 F:1 / Strong A:2 B:2 C:3 D:3 E:3 F:2)

**Interfaces:**
- Consumes: `getChatPhase`, `getQuestionCountForLevel`, `getChatPhaseInfo`, `CHAT_PHASE_ORDER`, types `WriterLevel`·`ChatPhase` (from `./types.ts`)
- Produces:
  - `type Angle = "immediate" | "roleReversal" | "conspiracy" | "predictionBreak" | "ritual"`
  - `phaseLocalIndex(level: WriterLevel, questionNumber: number): { phase: ChatPhase; index: number }` — **level 기반 정확 phase**(totalQuestions 폴백 함정 회피, spec §4) + phase 내 0-based 위치
  - `getAngleForTurn(level: WriterLevel, phase: ChatPhase, index: number): Angle[]` — 이번 턴 스파이스 각도(빈 배열 = 쉼표 턴, ①만). ①(immediate)은 항상 ON이라 반환 안 함.

- [ ] **Step 1: 실패 테스트 작성** (append to companionChat.test.ts)

```typescript
import { getAngleForTurn, phaseLocalIndex } from "./companionChat.ts";

test("phaseLocalIndex: Sprout Q5 = D의 0번째", () => {
  const r = phaseLocalIndex("sprout", 5); // A1 B1 C2 → D는 5~7
  assert.equal(r.phase, "D");
  assert.equal(r.index, 0);
});
test("phaseLocalIndex: Sprout Q7 = D의 2번째", () => {
  assert.deepEqual(phaseLocalIndex("sprout", 7), { phase: "D", index: 2 });
});
test("phaseLocalIndex: Strong Q8 = D의 0번째", () => {
  // Strong A2 B2 C3 = 7 → D는 8~10
  assert.deepEqual(phaseLocalIndex("strong", 8), { phase: "D", index: 0 });
});
test("각도 스케줄 Sprout: D 아크 ② → ⑤ → ④", () => {
  assert.deepEqual(getAngleForTurn("sprout", "D", 0), ["roleReversal"]);
  assert.deepEqual(getAngleForTurn("sprout", "D", 1), ["ritual"]);
  assert.deepEqual(getAngleForTurn("sprout", "D", 2), ["predictionBreak"]);
});
test("각도 스케줄 Sprout: C 0=쉼표, 1=공모", () => {
  assert.deepEqual(getAngleForTurn("sprout", "C", 0), []);
  assert.deepEqual(getAngleForTurn("sprout", "C", 1), ["conspiracy"]);
});
test("각도 cap Sprout: ④예측깨기 정확히 1회(정점만)", () => {
  const all: Angle[] = [];
  for (let q = 1; q <= 10; q++) { const { phase, index } = phaseLocalIndex("sprout", q); all.push(...getAngleForTurn("sprout", phase, index)); }
  assert.equal(all.filter((a) => a === "predictionBreak").length, 1, "Sprout ④ cap=1");
  assert.equal(all.filter((a) => a === "ritual").length, 2, "Sprout ⑤ cap=2(후렴)");
});
test("각도 cap Strong: ④예측깨기 3~4회, ⑤리추얼 1회", () => {
  const all: Angle[] = [];
  for (let q = 1; q <= 15; q++) { const { phase, index } = phaseLocalIndex("strong", q); all.push(...getAngleForTurn("strong", phase, index)); }
  const four = all.filter((a) => a === "predictionBreak").length;
  assert.ok(four >= 3 && four <= 4, `Strong ④ cap 3~4, got ${four}`);
  assert.equal(all.filter((a) => a === "ritual").length, 1, "Strong ⑤ cap=1");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/companionChat.test.ts`
Expected: FAIL — `getAngleForTurn`/`phaseLocalIndex` not exported.

- [ ] **Step 3: 구현** (append to companionChat.ts)

```typescript
import type { WriterLevel, ChatPhase } from "./types.ts";
import { getChatPhase, getQuestionCountForLevel, getChatPhaseInfo, CHAT_PHASE_ORDER } from "./types.ts";

export type Angle = "immediate" | "roleReversal" | "conspiracy" | "predictionBreak" | "ritual";

/** level 기반 정확 phase(totalQuestions 폴백 함정 회피) + phase 내 0-based 위치. */
export function phaseLocalIndex(level: WriterLevel, questionNumber: number): { phase: ChatPhase; index: number } {
  const total = getQuestionCountForLevel(level);
  const phase = getChatPhase(questionNumber, total, level);
  const info = getChatPhaseInfo(level);
  let start = 0;
  for (const ph of CHAT_PHASE_ORDER) {
    if (ph === phase) break;
    start += info[ph].questions;
  }
  return { phase, index: Math.max(0, questionNumber - start - 1) };
}

// 스케줄: [phase][index] = 스파이스 각도(①는 항상 ON이라 미포함). spec §6.1/§6.2.
const SCHEDULE: Record<WriterLevel, Partial<Record<ChatPhase, Angle[][]>>> = {
  sprout: {
    A: [[]],                                             // Q1 도입
    B: [["ritual"]],                                     // Q2 ⑤ 후렴 첫 등장
    C: [[], ["conspiracy"]],                             // Q3 쉼표 · Q4 ③
    D: [["roleReversal"], ["ritual"], ["predictionBreak"]], // Q5 ② · Q6 ⑤ · Q7 ④ (아크)
    E: [["roleReversal"], []],                           // Q8 ② 회수 · Q9 쉼표
    F: [[]],                                             // Q10 마무리
  },
  strong: {
    A: [[], []],                                         // Q1·Q2 도입(쉼표) — ④는 B부터(cap ≤4 유지)
    B: [["predictionBreak"], ["conspiracy"]],            // Q3 ④ · Q4 ③ 밑밥
    C: [["conspiracy"], ["predictionBreak"], []],        // Q5 ③ · Q6 ④ · Q7 쉼표
    D: [["roleReversal"], ["ritual"], ["predictionBreak"]], // Q8 ② · Q9 ⑤ · Q10 ④ (아크)
    E: [["roleReversal"], [], ["predictionBreak"]],      // Q11 ② 회수 · Q12 쉼표 · Q13 ④ 반전
    F: [[], []],                                         // Q14 · Q15 마무리
  },
  // ④ predictionBreak 발동: B0·C1·D2·E2 = 4회(cap 3~4 준수). roleReversal 2·conspiracy 2·ritual 1.
};

/** 이번 턴 스파이스 각도(①는 항상 별도 ON). 범위 밖이면 쉼표(빈 배열)로 안전 폴백. */
export function getAngleForTurn(level: WriterLevel, phase: ChatPhase, index: number): Angle[] {
  return SCHEDULE[level]?.[phase]?.[index] ?? [];
}
```

- [ ] **Step 4: 통과 확인 + 타입**

Run: `node --test supabase/functions/_shared/companionChat.test.ts` → PASS
Run: `npm run typecheck` (edge는 별도지만 import 정합 확인) → 에러 0

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/companionChat.ts supabase/functions/_shared/companionChat.test.ts
git commit -m "feat(companion): getAngleForTurn 결정론 각도 스케줄(phase-상대, Sprout/Strong 곡선)"
```

---

### Task 3: `buildCompanionGuide` — 루비 페르소나 + 이번 턴 각도 지침(동적부 콘텐츠)

**Files:**
- Modify: `supabase/functions/_shared/companionChat.ts` (append)
- Test: `supabase/functions/_shared/companionChat.test.ts` (append)

**Interfaces:**
- Consumes: `getAngleForTurn`, `Angle`, `WriterLevel`, `ChatPhase`
- Produces: `buildCompanionGuide(input: { level: WriterLevel; phase: ChatPhase; index: number; childName: string; isLastQuestion: boolean }): string` — story-questions 동적부에 주입할 "루비 화자 + 이번 턴 각도 실행 지침". flag ON일 때만 호출.

- [ ] **Step 1: 실패 테스트 작성** (append)

```typescript
import { buildCompanionGuide } from "./companionChat.ts";

test("companion guide: 아이 이름을 호칭에 넣음 + in-world 지시", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "D", index: 0, childName: "별이", isLastQuestion: false });
  assert.match(g, /별이/, "아이 이름 호칭");
  assert.match(g, /역할|의지|앞장|도와|무서/, "② 역할역전 지침(D0)");
  assert.match(g, /관찰자|취조|다음에 뭐/, "취조 금지 명시"); // 금지 규칙 문구 존재
});
test("companion guide: ④ 예측깨기는 선택 존중 + 결과만 트위스트 명시", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "D", index: 2, childName: "별이", isLastQuestion: false });
  assert.match(g, /선택.*존중|고른.*반영/, "선택 존중");
  assert.match(g, /결과|예상 밖|유쾌/, "결과 트위스트");
});
test("companion guide: 쉼표 턴(각도 없음)도 루비 화자 + ① 유지", () => {
  const g = buildCompanionGuide({ level: "sprout", phase: "C", index: 0, childName: "별이", isLastQuestion: false });
  assert.match(g, /별이/, "이름 유지");
  assert.match(g, /물성|감각|되돌아|답/, "① 즉각반영 상시 지침");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/companionChat.test.ts`
Expected: FAIL — `buildCompanionGuide` not exported.

- [ ] **Step 3: 구현** (append). ①은 항상, 각도별 지침은 스케줄 결과로.

```typescript
const ANGLE_INSTRUCTION: Record<Angle, string> = {
  immediate: "", // ①은 아래 상시 블록에서 항상 적용
  roleReversal: "· [역할역전] 루비가 아이에게 **의지**하라. 약한 모습을 보이고(무섭다·못하겠다) '네가 앞장서주면 나도 갈 수 있어' 식으로 아이를 영웅으로 세워라. 징징대지 말고 딱 한 번 진심으로.",
  conspiracy: "· [공모] **속삭임 톤**으로 '우리만 아는 비밀 작전'을 제안하라(예: 작전 이름을 아이가 정하게). 괄호 지문·말줄임표로 소곤소곤 느낌을.",
  predictionBreak: "· [예측깨기] 아이 **선택은 그대로 존중·반영**하되, 그 *결과(세계의 반응)*에만 예상 밖의 **유쾌한** 전개 1개를 얹어라(무섭거나 부정적이지 않게). 선택 자체를 뒤집지 마라('내 선택이 의미없네' 금지).",
  ritual: "· [리추얼] 아이와 **함께 외치는 주문/카운트다운**을 만들어라(예: '내가 무지개야~ 하면 네가 이어서!'). 결과에서 '우리 둘이라서 됐다'를 명시해 합체 성공감을.",
};

export function buildCompanionGuide(input: {
  level: WriterLevel; phase: ChatPhase; index: number; childName: string; isLastQuestion: boolean;
}): string {
  const { level, phase, index, childName, isLastQuestion } = input;
  const name = (childName || "친구").trim();
  const angles = getAngleForTurn(level, phase, index);
  const angleLines = angles.map((a) => ANGLE_INSTRUCTION[a]).filter(Boolean).join("\n");
  const closing = isLastQuestion
    ? "· 지금은 마지막이야. 새 각도 없이 따뜻하게 마무리 행동만."
    : "";
  return `[선택형 스토리 게임 — 너는 '루비'다]
- 너(루비)는 관찰자·사회자가 아니라 **이야기 속 등장인물**이다. ${name}에게 **직접 말을 걸고 상황을 던져라**. ("${name}야, 앞에 ~가 있어! 어떻게 할까?")
- ❌ 취조·관찰자 질문 금지: "다음에 뭐 했어?"·"어떤 기분이야?"·"뭘 배웠어?" 절대 금지.
- ① [즉각반영·상시] ${name}의 직전 답 핵심어를 **다음 문장 첫머리에 물성·감각으로** 되돌려라. "그 말이 통했다"는 전능감을 줘라. (직전 답 없어도 똑같을 대사면 실패)
- ${name}는 루비 곁의 **보이지 않는 단짝**이다. 루비가 겪는 모험이 이야기가 된다.
${angleLines ? angleLines + "\n" : ""}${closing}`.trim();
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/companionChat.test.ts` → PASS (전체)

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/companionChat.ts supabase/functions/_shared/companionChat.test.ts
git commit -m "feat(companion): buildCompanionGuide 루비 페르소나+각도 지침(동적부 콘텐츠)"
```

---

## Phase 2 — flag + 스키마 (byte-동일 OFF)

### Task 4: `COMPANION_CHAT` flag + childName 스키마 필드

**Files:**
- Modify: `supabase/functions/_shared/featureFlags.ts` (append, `readFlag` 패턴 미러)
- Modify: `supabase/functions/_shared/validateRequestBody.ts:40-62` (두 스키마에 childName 추가)
- Test: `supabase/functions/_shared/featureFlags.test.ts` (기존 파일 append)

**Interfaces:**
- Produces: `isCompanionChatEnabled(env?: EnvLike): boolean`; `storyQuestionsBodySchema`·`storyHintsBodySchema`에 `childName?: string` top-level 필드.
- ⚠️ childName은 **character 객체가 아닌 body top-level**(book-gen이 쓰는 `characterBodySchema`엔 안 넣음, spec §3-5).

- [ ] **Step 1: 실패 테스트 작성** (append to featureFlags.test.ts)

```typescript
import { isCompanionChatEnabled } from "./featureFlags.ts";
test("COMPANION_CHAT: 미설정 OFF / on-true-1 ON", () => {
  assert.equal(isCompanionChatEnabled({ get: () => undefined }), false);
  assert.equal(isCompanionChatEnabled({ get: () => "on" }), true);
  assert.equal(isCompanionChatEnabled({ get: () => "off" }), false);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/featureFlags.test.ts` → FAIL (not exported)

- [ ] **Step 3: flag 구현** (append to featureFlags.ts, 기존 `readFlag` 재사용)

```typescript
/**
 * 선택형 스토리 게임 대화(동행 캐릭터 화자 재배치 + 5각도) 토글.
 * OFF(기본) = 현행 byte-동일(프론트 라벨·edge 프롬프트·childName 전달). env COMPANION_CHAT=on.
 */
export function isCompanionChatEnabled(env?: EnvLike): boolean {
  return readFlag(env, "COMPANION_CHAT");
}
```

- [ ] **Step 4: 스키마에 childName 추가** — `validateRequestBody.ts`

`storyQuestionsBodySchema`(:40) `.object({...})` 안에 추가:
```typescript
    childName: z.string().max(100).optional(),
```
`storyHintsBodySchema`(:52) `.object({...})` 안에도 동일 추가:
```typescript
    childName: z.string().max(100).optional(),
```
(⚠️ `characterBodySchema`엔 **추가하지 않는다** — book-gen 누수 표면 축소.)

- [ ] **Step 5: 통과 + 타입**

Run: `node --test supabase/functions/_shared/featureFlags.test.ts` → PASS
Run: `npm run typecheck` → 0 에러

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/_shared/featureFlags.ts supabase/functions/_shared/featureFlags.test.ts supabase/functions/_shared/validateRequestBody.ts
git commit -m "feat(companion): COMPANION_CHAT flag + childName 스키마 필드(.strip orphan 해소)"
```

---

## Phase 3 — 아이이름 누수 가드 (최고 위험, server-side)

### Task 5: book-gen 입력 strip(양 edge, q+a) + 프롬프트 규칙

> **reviewer open-Q #1 해소:** `generate-story-pages`가 answer를 **독립 소비**하므로 chat-summary-titles 한 곳 strip으론 부족 → 양 edge에서 strip. childName은 **strip 목적으로만** 전달(LLM 입력엔 절대 미포함 — 테스트로 강제).

**Files:**
- Modify: `supabase/functions/_shared/pipeline/storyAnalyzer.ts:115-123` (`buildAnalysisUserMessage`에 strip) + `:130` signature에 childName
- Modify: `supabase/functions/chat-summary-titles/index.ts:86-95` (`analyzeStoryAnswers` 호출에 childName 전달; 프롬프트 규칙)
- Modify: `supabase/functions/generate-story-pages/index.ts:304-305` (answer strip)
- Test: `supabase/functions/_shared/pipeline/storyAnalyzer.test.ts` (신규 or append)

**Interfaces:**
- Consumes: `stripCompanionAddress` (Task 1)
- Produces: `analyzeStoryAnswers`가 `childName?: string`를 받아 Q&A를 strip 후 LLM에 전달.

- [ ] **Step 1: 실패 테스트 작성** — storyAnalyzer의 순수 부분(buildAnalysisUserMessage) export 후 테스트. 먼저 `buildAnalysisUserMessage`를 `export` 하고 childName 인자 추가.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildAnalysisUserMessage } from "./storyAnalyzer.ts";

test("analysis 입력: 질문의 아이이름 호칭 strip(유령 인물 방지)", () => {
  const msg = buildAnalysisUserMessage(
    [{ question: "별이야, 어디로 갈까?", answer: "숲으로 갔어" }], "별이",
  );
  assert.ok(!msg.includes("별이"), "질문의 아이이름 제거");
  assert.match(msg, /숲으로 갔어/, "내용 보존");
});
test("analysis 입력: 자유입력 답변의 아이이름도 strip", () => {
  const msg = buildAnalysisUserMessage(
    [{ question: "무엇을 했을까?", answer: "별이가 문을 열었어" }], "별이",
  );
  assert.ok(!msg.includes("별이"), "답변의 아이이름도 제거");
});
test("analysis 입력: childName 없으면 현행 동일(byte)", () => {
  const msg = buildAnalysisUserMessage([{ question: "q", answer: "a" }], undefined);
  assert.match(msg, /Q1: q\nA1: a/, "현행 포맷 보존");
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/pipeline/storyAnalyzer.test.ts` → FAIL (buildAnalysisUserMessage not exported / childName 인자 없음)

- [ ] **Step 3: 구현** — `storyAnalyzer.ts`

`buildAnalysisUserMessage`를 export + childName 인자 + strip (현재 :115-123 교체):
```typescript
import { stripCompanionAddress } from "../companionChat.ts";

/** 답변 배열을 LLM 입력 형식으로 변환. childName 있으면 질문·답변에서 아이 호칭 strip(누수 방지). */
export function buildAnalysisUserMessage(
  allAnswers: Array<{ question: string; answer: string }>,
  childName?: string,
): string {
  const clean = (t: string) => (childName ? stripCompanionAddress(t, childName) : t);
  const formatted = allAnswers
    .map((qa, idx) => `Q${idx + 1}: ${clean(qa.question)}\nA${idx + 1}: ${clean(qa.answer)}`)
    .join('\n\n');
  return `다음 ${allAnswers.length}개 Q&A를 분석해 JSON으로 추출:\n\n${formatted}`;
}
```
`analyzeStoryAnswers` signature(:130)에 `childName?: string` 추가하고, 내부에서 `buildAnalysisUserMessage(input.allAnswers, input.childName)` 호출. 시스템 프롬프트에 규칙 한 줄 추가: `"대화 상대(아이)의 이름·2인칭 호칭은 등장인물이 아니다. 모든 행동은 주인공에게 귀속하라."`

- [ ] **Step 4: 호출부 배선** — `chat-summary-titles/index.ts:86-95` `analyzeStoryAnswers({...})`에 `childName: (childName as string) || undefined` 추가. childName은 요청 body에서 읽음(이 edge의 body 파싱에 childName optional 추가 — 스키마 없으면 `body.childName` 직접).

- [ ] **Step 5: generate-story-pages answer strip** — `index.ts:304-305`:
```typescript
// 현행: const answers = effectiveAnswers.map(a => a.answer)
const answers = effectiveAnswers.map((a) => childName ? stripCompanionAddress(a.answer, childName) : a.answer);
```
+ import `stripCompanionAddress`. childName은 이 edge body에서 읽음(optional). 프롬프트에 동일 귀속 규칙 1줄.

- [ ] **Step 6: 통과 + 타입**

Run: `node --test supabase/functions/_shared/pipeline/storyAnalyzer.test.ts` → PASS
Run: `npm test` (전체 회귀) → 0 fail
Run: `npm run typecheck` → 0 에러

- [ ] **Step 7: 커밋**

```bash
git add supabase/functions/_shared/pipeline/storyAnalyzer.ts supabase/functions/_shared/pipeline/storyAnalyzer.test.ts supabase/functions/chat-summary-titles/index.ts supabase/functions/generate-story-pages/index.ts
git commit -m "feat(companion): book-gen 아이이름 누수 가드(양 edge q+a strip + 귀속 규칙)"
```

---

## Phase 4 — edge 프롬프트 주입 (flag-gated 동적부)

### Task 6: story-questions — 루비 페르소나 + 각도 주입

**Files:**
- Modify: `supabase/functions/story-questions/index.ts:60-75` (body에서 childName 읽기) + `:95-173` (동적부에 companionBlock)

**Interfaces:**
- Consumes: `isCompanionChatEnabled`, `buildCompanionGuide`, `phaseLocalIndex` (Tasks 2·3·4)
- Produces: flag ON일 때 `baseUserContent`에 루비 페르소나+각도 블록 주입. OFF면 빈 문자열(byte-동일).

- [ ] **Step 1: body에서 childName 파싱** — `storyQuestionsBodySchema.parseAsync` 결과에서 `childName` 구조분해(스키마에 이미 추가됨, Task 4).

- [ ] **Step 2: companionBlock 조립** — `enrichmentBlock` 정의 직후(:~168)에 추가:
```typescript
import { isCompanionChatEnabled } from "../_shared/featureFlags.ts";
import { buildCompanionGuide, phaseLocalIndex } from "../_shared/companionChat.ts";

const companionOn = isCompanionChatEnabled();
const companionBlock = companionOn
  ? (() => {
      const { phase, index } = phaseLocalIndex(storyLevel, currentQuestionNumber);
      return buildCompanionGuide({ level: storyLevel, phase, index, childName: childName ?? "", isLastQuestion }) + "\n\n";
    })()
  : "";
```

- [ ] **Step 3: baseUserContent에 주입** — `:173` 교체(companionBlock을 creativeGuide 앞에, enrichmentBlock 뒤):
```typescript
const baseUserContent = `${storyMemoryBlock}\n\n${enrichmentBlock}${companionBlock}${creativeGuide}\n\n${dynamicGuidance}\n\n---\n\n${dynamicSuffix}`;
```

- [ ] **Step 4: flag OFF byte-동일 확인** — 스냅샷 유닛: `COMPANION_CHAT` 미설정 시 companionBlock="" → baseUserContent가 현행과 동일. (프롬프트 조립 순수부를 뽑아 테스트하거나, `isCompanionChatEnabled({get:()=>undefined})===false` + 문자열 결합 논리로 확인.)

Run: `npm run typecheck` → 0 에러

- [ ] **Step 5: curl 실동작(flag ON)** — 로컬/스테이징에서 `COMPANION_CHAT=on`으로 story-questions 호출, 응답 질문이 "별이야,..." in-world 톤인지 육안 + edge 로그에 childName 수신 확인.

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/story-questions/index.ts
git commit -m "feat(companion): story-questions 루비 페르소나+각도 동적부 주입(flag-gated)"
```

---

### Task 7: story-hints — in-world 선택지 톤 + 각도 동기화

**Files:**
- Modify: `supabase/functions/story-hints/index.ts` (body childName 파싱 + 동적부에 힌트 톤 가이드)

**Interfaces:**
- Consumes: `isCompanionChatEnabled`, `phaseLocalIndex`, `getAngleForTurn`, 기존 `buildHintAlignmentGuide`(dialogueContext) 계승
- Produces: flag ON일 때 힌트가 루비에게 건네는 in-world 선택지 톤(③공모=속삭임 선택지, ⑤리추얼=외칠 주문). OFF byte-동일.

- [ ] **Step 1: 실패 테스트** — 힌트 톤 가이드 순수 helper `buildCompanionHintGuide(level, phase, index): string`를 companionChat.ts에 추가하고 테스트(각도별 톤 문구 존재, 발산적 예시=정답아님 계승).

```typescript
import { buildCompanionHintGuide } from "./companionChat.ts";
test("companion hint: ③공모 턴은 속삭임 선택지 톤", () => {
  const g = buildCompanionHintGuide("sprout", "C", 1); // C1=conspiracy
  assert.match(g, /속삭|비밀|작전/, "공모 톤");
  assert.match(g, /정답 아니|예시|발산|서로 다른/, "발산 예시 계승");
});
```

- [ ] **Step 2: 실패 확인** → FAIL

- [ ] **Step 3: 구현** (companionChat.ts append) — getAngleForTurn 결과로 톤 분기, 없으면 일반 발산 예시.

```typescript
export function buildCompanionHintGuide(level: WriterLevel, phase: ChatPhase, index: number): string {
  const angles = getAngleForTurn(level, phase, index);
  const tone = angles.includes("conspiracy") ? "지금은 **속삭임 비밀 작전** 장면 — 힌트도 소곤소곤 작전 선택지처럼."
    : angles.includes("ritual") ? "지금은 **함께 외치는 주문** 장면 — 힌트도 외칠 말 선택지처럼."
    : "";
  return `[힌트 = 루비에게 건네는 in-world 선택지]
- 힌트 2개는 아이가 루비에게 주는 **서로 다른 방향의 선택지**(정답 아님·발산). 그대로 눌러도 좋고 직접 입력도 좋게.
- 지금 루비 대사의 의도·문법에 정합. 완성 정답형("빛나는 나비야") 지양.
${tone}`.trim();
}
```

- [ ] **Step 4: 배선** — story-hints/index.ts에서 `isCompanionChatEnabled()` ON일 때 위 가이드를 동적부(force 프롬프트 user content)에 주입. childName 파싱(스키마 추가됨). phase/index는 `phaseLocalIndex(storyLevel, currentQuestionNumber)`.

- [ ] **Step 5: 통과 + 타입 + curl**

Run: `node --test supabase/functions/_shared/companionChat.test.ts` → PASS
Run: `npm run typecheck` → 0

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/_shared/companionChat.ts supabase/functions/_shared/companionChat.test.ts supabase/functions/story-hints/index.ts
git commit -m "feat(companion): story-hints in-world 선택지 톤+각도 동기화(flag-gated)"
```

---

## Phase 5 — 프론트 화자 재배치 (flag-gated)

### Task 8: 작가이름 필수화 + childName 전달

**Files:**
- Modify: `src/components/BookCreationCard.tsx:134-143` (authorName **required** 검증 — 이미 수집 중, 검증만 추가)
- Modify: `src/pages/StoryStudio.tsx:707-714` (story-questions body에 `childName` 추가) + story-hints fetch body에도 동일
- Create: `src/lib/companionFlag.ts` (프론트 flag — `VITE_COMPANION_CHAT`)

**Interfaces:**
- Produces: 프론트가 `childName`(=`character.authorName`)를 두 edge fetch body에 전달. flag OFF면 미전달. authorName 빈값이면 다음 스텝 차단.

- [ ] **Step 1: 프론트 flag** — `src/lib/companionFlag.ts`:
```typescript
export const isCompanionChatEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env.VITE_COMPANION_CHAT ?? "").trim().toLowerCase());
```

- [ ] **Step 2: authorName 필수 검증** — BookCreationCard의 "name" 스텝 진행 버튼 `disabled`에 `!localCharacter.authorName?.trim()` 추가(신규 생성만; 레거시 resume은 Task 9 폴백). 에러 카피 "작가 이름을 알려줘! 루비가 불러줄 거야 ✏️".

- [ ] **Step 3: childName 전달** — StoryStudio story-questions fetch body(:707-714)에 추가:
```typescript
            childName: isCompanionChatEnabled() ? (character?.authorName ?? undefined) : undefined,
```
story-hints fetch body에도 동일 추가. (`character.authorName`는 `Character` 인터페이스에 존재, bookTypes.ts:74.)

- [ ] **Step 4: 타입 + 빌드 확인**

Run: `npm run typecheck` → 0 에러

- [ ] **Step 5: 커밋**

```bash
git add src/lib/companionFlag.ts src/components/BookCreationCard.tsx src/pages/StoryStudio.tsx
git commit -m "feat(companion): 작가이름 필수화 + childName edge 전달(프론트 flag)"
```

---

### Task 9: ChatBubble 화자 재배치 + 레거시 resume 폴백

**Files:**
- Modify: `src/components/ChatBubble.tsx` (AI측 라벨/아바타를 루비로, prop 추가)
- Modify: `src/pages/StoryStudio.tsx:1743-1750` (ChatBubble 호출 — AI=루비명+초상, 답변=아이실명+기본아바타)

**Interfaces:**
- Consumes: `isCompanionChatEnabled` (프론트), `character.name`(루비)·`character.imageUrl`(루비 초상)·`character.authorName`(아이)
- Produces: flag ON일 때 질문 버블=루비(명+초상), 답변 버블=아이 실명. OFF면 현행("이야기 친구"/캐릭터명).

- [ ] **Step 1: ChatBubble에 AI 캐릭터 표시 prop 추가** — `aiName?`·`aiImageUrl?` prop. `displayName = isAI ? (aiName ?? "이야기 친구") : characterName`. AI 아바타: `aiImageUrl` 있으면 `<img>`, 없으면 기존 `<Mascot>`.

```typescript
interface ChatBubbleProps {
  message: string; isAI?: boolean; className?: string;
  characterName?: string; characterImageUrl?: string;
  aiName?: string; aiImageUrl?: string;   // 신규: 루비 화자
}
// displayName = isAI ? (aiName ?? "이야기 친구") : characterName;
// AI avatar: aiImageUrl ? <img .../> : <Mascot size={40} />
```

- [ ] **Step 2: 호출부 재배치** — StoryStudio:1743-1750:
```typescript
const companion = isCompanionChatEnabled();
return (
  <ChatBubble
    key={msg.id ?? idx}
    message={msg.text}
    isAI={msg.isAI}
    aiName={companion ? (character?.name || "이야기 친구") : undefined}
    aiImageUrl={companion ? character?.imageUrl : undefined}
    characterName={msg.isAI ? undefined : (companion ? (character?.authorName || "친구") : (character?.name || "나"))}
    characterImageUrl={msg.isAI ? undefined : (companion ? undefined : character?.imageUrl)}
  />
);
```
(companion ON: AI=루비명+초상, 답변=아이실명+기본✨아바타. `characterImageUrl=undefined`면 ChatBubble이 ✨ 폴백 — 답변 버블 아바타 결정: 기본 ✨ 유지, spec §14 open. OFF: 현행 그대로.)

- [ ] **Step 3: 레거시 resume 폴백** — `character.authorName` 없이 저장된 옛 스토리 이어하기 시 호칭이 "친구"로(위 `|| "친구"`). ⚠️ **런타임 확인**: 실제 옛 저장분에 authorName 유무 확인(`MyLibrary`에서 resume → `character.authorName` 로깅). 없으면 폴백 "친구" 동작 확인(빈 이름 "야," 방지).

- [ ] **Step 4: 타입 + 육안(flag ON/OFF 양쪽)**

Run: `npm run typecheck` → 0 에러
`VITE_COMPANION_CHAT=off npm run dev` → 현행 UI(이야기친구/루비 답변). `=on` → 루비 질문/아이 답변.

- [ ] **Step 5: 커밋**

```bash
git add src/components/ChatBubble.tsx src/pages/StoryStudio.tsx
git commit -m "feat(companion): ChatBubble 화자 재배치(루비 질문/아이 답변)+레거시 폴백"
```

---

## Phase 6 — 검증 하네스

### Task 10: A/B probe 스크립트 + StoryAnalysis 누수 로깅

**Files:**
- Create: `scripts/probe_dialogue.mjs` (기존 `scripts/probe_book_gen.mjs` 패턴 참조)

**Interfaces:**
- Produces: `COMPANION_CHAT` OFF vs ON을 6테마 × 2레벨로 story-questions 연쇄 호출, transcript 저장. `dialogue-immersion-judge`가 채점할 입력 생성. + StoryAnalysis.sideCharacters/mustInclude에 childName 0건 로깅(§13 2단 검증).

- [ ] **Step 1: probe 스크립트 작성** — 각 (theme, level) 조합에 대해 Q1→마지막까지 순차 호출(직전 답을 다음 요청 previousAnswers에 축적), childName="별이" 포함. OFF/ON 각각 transcript를 `scratchpad/dialogue-<theme>-<level>-<flag>.txt`로 저장. 자유입력 답변에 "별이가 ~" 케이스 1개 포함(누수 재현 테스트).

- [ ] **Step 2: 실행 + judge** — probe 실행 후 `dialogue-immersion-judge` 에이전트에 transcript 경로를 주어 OFF vs ON 델타 채점. 수용 게이트(§13): 취조탈출·choice→consequence·나이별 곡선 3축이 ON에서 확실히 ↑.

- [ ] **Step 3: 누수 2단 검증** — chat-summary-titles를 "별이가 ~" 포함 답변으로 호출 → 반환 StoryAnalysis의 sideCharacters/mustInclude에 "별이" 0건 확인(Task 5 가드 실동작).

- [ ] **Step 4: 커밋**

```bash
git add scripts/probe_dialogue.mjs
git commit -m "chore(companion): A/B probe 스크립트(OFF vs ON, 누수 2단 검증)"
```

---

## 배포 순서 (구현 후, 사용자 main 머지 후)

1. `npm test` + `npm run typecheck` 그린 확인.
2. **flag OFF 배포**(byte-동일): `supabase functions deploy story-questions story-hints chat-summary-titles generate-story-pages generate-preview-pages` — 프롬프트 변화 0 확인. (⚠️ generate-preview-pages 포함 — 최종리뷰에서 3번째 누수 경로로 발견·strip 추가됨. 미리보기=전환 첫인상.)
3. 내부 A/B(Task 10) → `dialogue-immersion-judge` 게이트 통과.
4. reviewer 에이전트 최종 검수(DoD).
5. 프론트 `VITE_COMPANION_CHAT`·edge `COMPANION_CHAT` **동시 ON**(프론트/edge 정합, spec §11) → 소규모 관찰 → 전면.

## 검증 게이트 (DoD)

- [ ] 순수 helper node:test 전부 PASS(strip·angle·guide·hint·flag·schema·analysis).
- [ ] `npm run typecheck` 0 에러, `npm test` 0 fail.
- [ ] flag OFF = 프론트+edge byte-동일(스냅샷/육안).
- [ ] flag ON A/B: 취조탈출·choice→consequence·나이별곡선 ↑ (judge 델타).
- [ ] 아이이름 누수 0 (StoryAnalysis 진원 + 20p 본문, 자유입력 케이스 포함).
- [ ] 루비 호칭 실동작(edge 로그 childName 수신).
- [ ] 절대룰 #2(캐싱: 정적 base diff=0)·#3(양 edge 배포)·#5(양 레벨)·#8(일관성) 위반 0.

## Self-review 반영 (스펙 커버리지)

- spec §3 누수가드 → Task 1·5. §4 각도 결정론/phase-상대 → Task 2. §5 각도 정의 → Task 3. §6 곡선/cap → Task 2 테스트. §7 D 아크 → Task 2 SCHEDULE(D=②⑤④). §8 힌트 → Task 7. §9 스키마/ChatBubble/authorName → Task 4·8·9. §11 flag/2-flag/단계배포 → Task 4·6·배포순서. §13 수용기준 → Task 10·DoD. §14 열린질문(아바타·레거시 폴백·경량폴백·비용) → Task 9 Step3·배포·후속.
