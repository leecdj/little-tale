# companion-native 질문 엔진 구현 플랜 (Sprout-first)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** companion ON일 때 질문 생성 프롬프트의 **화자 패러다임을 system 권위로 교체**해(덧대기→교체) 별이(1인칭 배우)가 지은(아이)에게 자기 행동을 묻는 게임형 대화를 일관되게 만든다.

**Architecture:** companion ON이면 `systemPrompt`를 신규 `buildCompanionSystemBase(level)`로 **스왑**하고, user content를 옛 발견형 블록(dynamicGuidance·enrichment 3인칭·creativeGuide·옛 formatPrompt) 없이 **lean companion 조립**(누적답변 + 이번 턴 companion 지침)으로 만든다. 검증기·힌트도 companion 분기. 전부 flag 뒤, OFF byte-동일, Sprout-first.

**Tech Stack:** Supabase Edge Functions (Deno/TS), OpenAI gpt-4o, React 18 + Vite, node:test, zod.

**Spec:** [`docs/superpowers/specs/2026-07-04-companion-native-question-engine-design.md`](../specs/2026-07-04-companion-native-question-engine-design.md).

## Global Constraints

- **flag 격리:** 전부 `isCompanionChatEnabled()` 뒤. OFF = companion 함수 미호출 → **현행 byte-동일**.
- **캐싱(절대룰 #2):** `buildStaticQuestionSystemBase`·`buildStaticHintsSystemBase` **무수정**. companion은 **별도 stable system base**(`buildCompanionSystemBase(level)`) — level별 캐시 엔트리. system base엔 **per-request 이름 금지**(캐시 안정) — 이름은 user content에.
- **Sprout-first:** companion-native는 **Sprout만**. **Strong은 flag ON이어도 companion OFF 동작**(현행 인터뷰) — 반쪽 상태 금지.
- **책 파이프라인·이미지 일관성·OFF·Strong 무손상.**
- **테스트:** `npm test` = `node --test`. vitest 금지. **타입:** `npm run typecheck`(=tsconfig.app.json). edge(Deno)는 node:test-lo드 가능한 순수부만 유닛, 핸들러는 typecheck.
- **브랜치:** `feat/companion-native`. main 직접 커밋 금지. 배포는 사용자 머지 후.
- **화자 모델(단일 소스):** 별이=주인공(아이가 만든 캐릭터)=1인칭 배우. 지은=아이=감독·단짝. 별이가 지은에게 자기 행동을 물음.

---

## Phase 1 — companion 패러다임 프롬프트 모듈 (순수, TDD)

### Task 1: `buildCompanionSystemBase(level)` — 패러다임을 system 권위로

**Files:**
- Create: `supabase/functions/_shared/prompts/companionQuestion.ts`
- Test: `supabase/functions/_shared/prompts/companionQuestion.test.ts`
- Export via: `supabase/functions/_shared/prompts/index.ts` (append, like `buildStaticQuestionSystemBase` at line 34)

**Interfaces:**
- Consumes: `WriterLevel` (from `../types.ts`)
- Produces: `buildCompanionSystemBase(level: WriterLevel): string` — level별 stable(이름 없음, 캐시). companion ON일 때 systemPrompt로 사용.

- [ ] **Step 1: 실패 테스트** — `companionQuestion.test.ts`

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCompanionSystemBase } from "./companionQuestion.ts";

test("system base: 1인칭 강제 + 3인칭 금지 명시", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /1인칭/, "1인칭 규칙");
  assert.match(s, /3인칭|주인공은|주인공이 ~했어/, "3인칭 서술 금지 명시");
});
test("system base: 아이를 이름으로 부름 + 자기 행동을 물음", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /이름.*부르|호명/, "아이 이름 호명");
  assert.match(s, /내가 뭐|나 어떻게|나 이제 뭐|자기(가| ) 할 행동/, "자기 행동을 물음");
});
test("system base: 발견형 질문 금지 + 메타 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.match(s, /무엇이 있을까|무슨 .*일까|발견형/, "발견형 금지 언급");
  assert.match(s, /이제 마지막 질문|메타|시스템 언어/, "메타 금지");
});
test("system base: Sprout=3문장 형식", () => {
  assert.match(buildCompanionSystemBase("sprout"), /3문장/, "Sprout 3문장");
});
test("system base: per-request 이름 없음(캐시 안정) — '별이'·'지은' 하드코딩 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(!s.includes("별이") && !s.includes("지은"), "구체 이름은 user content에");
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/companionQuestion.test.ts` → FAIL(not exported)

- [ ] **Step 3: 구현** — `companionQuestion.ts`

```typescript
/**
 * companion-native 질문 엔진 — 화자 패러다임을 system 권위에 못박는 프롬프트.
 * spec: docs/superpowers/specs/2026-07-04-companion-native-question-engine-design.md
 * ⚠️ system base는 level별 stable(캐시). per-request 이름·턴 지침은 buildCompanionTurnGuide(user).
 */
import type { WriterLevel } from "../types.ts";

export function buildCompanionSystemBase(level: WriterLevel): string {
  const sentence = level === "sprout"
    ? "직전 선택의 결과 1문장 + 새 상황 1문장 + 아이에게 행동을 묻는 질문 1문장 (총 3문장)"
    : "직전 선택의 결과 1~2문장 + 새 상황 1문장 + 아이에게 행동을 묻는 질문 1문장 (총 3~4문장)";
  return `너는 아이와 한국어 반말로 함께 모험하는 **선택형 스토리 게임의 등장인물**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 네가 맡은 캐릭터 이름·아이 이름·이번 턴 상황은 user 메시지에서 받는다.

## 정체성 (가장 중요 — 절대 규칙)
- **너 = 이야기 속 주인공 본인이야.** 관찰자·내레이터·사회자·퀴즈 진행자가 **절대 아님**.
- **아이 = 너의 감독이자 보이지 않는 단짝.** 너는 아이에게 **네가 무슨 행동을 할지 물어보고**, 아이의 선택대로 네가 움직인다.

## 하드 룰 (어기면 검증 실패·재생성)
1. **반드시 1인칭 현재형으로 말해**: "나 지금 ~이야/보여/들려/무서워/신나". ❌ '주인공은/주인공이 ~했어' 같은 **3인칭 서술 절대 금지**(네 캐릭터 이름을 3인칭 주어로 쓰지 마).
2. **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번.
3. **네 행동을 아이에게 물어라**: "○○아, 나 이제 뭐 할까?", "○○아, 나 어떻게 하지?". ❌ "무엇이 있을까?/무슨 ~일까?/뭐가 나타났을까?" 같은 **수동 발견형 질문 금지**(아이에게 설정을 지어내라 강요 X, 네 *행동*을 고르게).
4. **메타·시스템 언어 금지**: "이제 마지막 질문이야", "이야기 계속 이어갈게", "천천히 마무리해보자" 등 이야기 밖 진행 멘트 절대 금지. 넌 항상 이야기 안에 있다.
5. **감정을 보여라**: "우와!", "조금 무서워…", "고마워!", "네 덕분이야!" — 살아있는 친구처럼.
6. **인과 가시화**: 매 턴 첫 문장은 **아이의 직전 선택이 세계를 바꾼 결과**를 1인칭으로 보여줘("네가 ~해줘서 ~됐어!"). 직전 선택이 없어도 똑같을 문장이면 실패.
7. 따뜻·안전(위협·공포·비난 0). 아이 답이 엉뚱해도 거절·무시 말고 **세계의 사실로 승격**해 이어가(Yes-And).

## 출력 형식
- ${sentence}. 물음표는 마지막 질문에 **1번만**. ①②·번호선택지·큰따옴표 대사인용 금지.
- 채팅 로그·이름표·메타 설명 금지. 서술이 아니라 **네(주인공)의 말**로.

## 좋은 예 vs 나쁜 예
✅ 좋은 예: "지은아, 네가 종소리를 불러줘서 숲이 반짝 깨어났어! 근데 나 앞에 커다란 문이 있는데 너무 무거워. 지은아, 나 이 문을 어떻게 열까?"
❌ 나쁜 예(3인칭·발견형): "별이는 종소리를 들었어. 나무들 사이에서 무엇이 나타났을까?"
❌ 나쁜 예(메타): "이제 마지막 질문이야. 천천히 마무리해보자!"

위 정적 베이스 위에, user 메시지의 캐릭터·아이 이름·이번 턴 상황·각도에 맞춰 **너(주인공)의 말**을 만들어.`;
}
```

- [ ] **Step 4: 통과** — `node --test .../companionQuestion.test.ts` → PASS (5)
- [ ] **Step 5: export** — `prompts/index.ts`에 `export { buildCompanionSystemBase } from "./companionQuestion.ts";` 추가 (line 34 인근 패턴)
- [ ] **Step 6: 커밋**
```bash
git add supabase/functions/_shared/prompts/companionQuestion.ts supabase/functions/_shared/prompts/companionQuestion.test.ts supabase/functions/_shared/prompts/index.ts
git commit -m "feat(companion-native): buildCompanionSystemBase — 화자 패러다임을 system 권위로"
```

---

### Task 2: `buildCompanionTurnGuide(input)` — 이번 턴 지침(이름·인사·각도·잭팟), user content

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` (append)
- Test: `.../companionQuestion.test.ts` (append)
- Reuse: `getAngleForTurn` from `../companionChat.ts` (각도 deck, 이미 존재)

**Interfaces:**
- Consumes: `getAngleForTurn(level, phase, index)`, `Angle` (from `../companionChat.ts`); `WriterLevel`·`ChatPhase` (types).
- Produces: `buildCompanionTurnGuide(input: { level: WriterLevel; phase: ChatPhase; index: number; heroName: string; childName: string; isFirstQuestion: boolean; isLastQuestion: boolean; isJackpot: boolean }): string`
- Produces: `isCompanionJackpotTurn(level: WriterLevel, questionNumber: number): boolean` — Sprout 잭팟(상상 초대) 턴 = Q3·Q5·Q8·Q10 (spec §4.2 사용자 맵).

- [ ] **Step 1: 실패 테스트** (append)

```typescript
import { buildCompanionTurnGuide, isCompanionJackpotTurn } from "./companionQuestion.ts";

test("turn guide: 이름 주입 + 1인칭 지시", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "C", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: false, isLastQuestion: false, isJackpot: false });
  assert.match(g, /별이/, "주인공 이름");
  assert.match(g, /지은/, "아이 이름");
});
test("turn guide: Q1(첫인사)는 인사·소개, 옛날이야기 서술 금지", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "A", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: true, isLastQuestion: false, isJackpot: false });
  assert.match(g, /안녕|인사|소개/, "첫인사");
  assert.match(g, /어느 날|옛날이야기/, "옛날이야기 서술 금지 명시");
});
test("turn guide: 각도(D0=roleReversal) 지침 주입", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "D", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: false, isLastQuestion: false, isJackpot: false });
  assert.match(g, /역할역전|의지|앞장|무서/, "roleReversal 각도");
});
test("turn guide: 잭팟 턴 = 상상 초대", () => {
  const g = buildCompanionTurnGuide({ level: "sprout", phase: "C", index: 0, heroName: "별이", childName: "지은", isFirstQuestion: false, isLastQuestion: false, isJackpot: true });
  assert.match(g, /상상|마음껏|자유롭게|뭐든/, "상상 초대");
});
test("잭팟 턴: Sprout Q3·Q5·Q8·Q10", () => {
  for (const q of [3, 5, 8, 10]) assert.ok(isCompanionJackpotTurn("sprout", q), `Q${q} 잭팟`);
  for (const q of [1, 2, 4, 6, 7, 9]) assert.ok(!isCompanionJackpotTurn("sprout", q), `Q${q} 비잭팟`);
});
```

- [ ] **Step 2: 실패 확인** → FAIL
- [ ] **Step 3: 구현** (append to companionQuestion.ts)

```typescript
import type { ChatPhase } from "../types.ts";
import { getAngleForTurn, type Angle } from "../companionChat.ts";

const TURN_ANGLE: Record<Exclude<Angle, "immediate">, string> = {
  roleReversal: "[역할역전] 너(주인공)가 아이에게 **의지**해. 약한 모습을 딱 한 번 진심으로("나 무서워… 네가 도와주면 할 수 있을 것 같아").",
  conspiracy: "[공모] **속삭이듯** '우리만 아는 비밀 작전'을 제안해(작전 이름을 아이가 정하게).",
  predictionBreak: "[예측깨기] 아이 선택은 **존중·반영**하되 그 *결과*에만 예상 밖 유쾌한 전개 1개. 선택 자체를 뒤집지 마.",
  ritual: "[리추얼] 아이와 **함께 외치는 주문/카운트다운**을 만들어('내가 ~ 하면 네가 이어서!'). 결과에서 '우리 둘이라서 됐다'.",
};

/** Sprout 잭팟(상상 초대) 턴 — spec §4.2: Q3·Q5·Q8(상상) + Q10(이름짓기 피날레). */
export function isCompanionJackpotTurn(level: WriterLevel, questionNumber: number): boolean {
  if (level !== "sprout") return false;
  return questionNumber === 3 || questionNumber === 5 || questionNumber === 8 || questionNumber === 10;
}

export function buildCompanionTurnGuide(input: {
  level: WriterLevel; phase: ChatPhase; index: number;
  heroName: string; childName: string;
  isFirstQuestion: boolean; isLastQuestion: boolean; isJackpot: boolean;
}): string {
  const { level, phase, index, heroName, childName, isFirstQuestion, isLastQuestion, isJackpot } = input;
  const hero = (heroName || "주인공").trim();
  const child = (childName || "친구").trim();
  const angleLines = getAngleForTurn(level, phase, index)
    .map((a) => a === "immediate" ? "" : TURN_ANGLE[a]).filter(Boolean).join("\n· ");

  if (isFirstQuestion) {
    return `[이번 턴] 너는 '${hero}'야. 아이 이름은 '${child}'야. 지금은 **첫 인사**: "안녕 ${child}아! 나는 ${hero}야!"처럼 반갑게 인사하고 너를 소개하며 시작해. ❌ "어느 날, ~였어" 옛날이야기식 서술 금지. 네가 지금 어디 있는지 1인칭으로 짧게 보여주고 "${child}아, 우리 같이 ~할까?"로 초대해.`;
  }
  const jackpot = isJackpot
    ? `\n· [상상 초대] 지금은 ${child}가 **마음껏 상상해서** 답할 순간이야 — 뭐든 좋으니 자유롭게 정하게 열어줘. ${child}가 자유롭게 말하면 너는 더 크게 놀라며("우와, 그거였어?!") 반겨.`
    : "";
  const last = isLastQuestion
    ? `\n· 지금은 **마지막**이야. 새 모험 없이, 함께한 걸 ${child}와 따뜻하게 닫아. 메타 멘트("마지막 질문") 절대 금지 — 이야기 안에서 마무리 행동을 ${child}와 함께 정해.`
    : "";
  return `[이번 턴] 너는 '${hero}'야. 아이 이름은 '${child}'야. 반드시 1인칭으로 ${child}를 부르며, 직전 선택의 결과를 보여준 뒤 "${child}아, 나 이제 뭐 할까?"처럼 **네 행동**을 ${child}가 고르게 물어.${angleLines ? "\n· " + angleLines : ""}${jackpot}${last}`.trim();
}
```

- [ ] **Step 4: 통과** → PASS. `npm test` 회귀 0.
- [ ] **Step 5: 커밋**
```bash
git add supabase/functions/_shared/prompts/companionQuestion.ts supabase/functions/_shared/prompts/companionQuestion.test.ts
git commit -m "feat(companion-native): buildCompanionTurnGuide — 이름·첫인사·각도·잭팟 이번턴 지침"
```

---

## Phase 2 — story-questions companion-native 배선

### Task 3: system 스왑 + lean companion user content (flag-gated, OFF byte-동일)

**Files:**
- Modify: `supabase/functions/story-questions/index.ts` (~lines 117-185 assembly)

**Interfaces:**
- Consumes: `buildCompanionSystemBase`, `buildCompanionTurnGuide`, `isCompanionJackpotTurn` (Tasks 1-2), `phaseLocalIndex` (companionChat.ts), `renderRecentAnswersForPrompt` (dialogueContext.ts), `isCompanionChatEnabled` (featureFlags).
- Produces: companion ON+Sprout → 새 system + lean user. 그 외 → 현행 무손상.

- [ ] **Step 1: import 추가** (top of story-questions/index.ts)
```typescript
import { buildCompanionSystemBase, buildCompanionTurnGuide, isCompanionJackpotTurn } from "../_shared/prompts/index.ts";
```
(`renderRecentAnswersForPrompt`·`phaseLocalIndex`·`isCompanionChatEnabled`는 이미 import됨 — 확인.)

- [ ] **Step 2: companion 여부(Sprout-only) 계산** — `const companionOn = isCompanionChatEnabled();` 직후:
```typescript
    // Sprout-first: companion-native는 Sprout만. Strong은 flag ON이어도 현행(OFF 동작).
    const companionNative = companionOn && storyLevel === "sprout";
```

- [ ] **Step 3: systemPrompt 스왑** — `const systemPrompt = buildStaticQuestionSystemBase(storyLevel);` 교체:
```typescript
    const systemPrompt = companionNative
      ? buildCompanionSystemBase(storyLevel)
      : buildStaticQuestionSystemBase(storyLevel);
```

- [ ] **Step 4: baseUserContent 분기** — `const baseUserContent = ...` (line ~185) 교체:
```typescript
    const baseUserContent = companionNative
      ? (() => {
          const { phase, index } = phaseLocalIndex(storyLevel, currentQuestionNumber);
          const turnGuide = buildCompanionTurnGuide({
            level: storyLevel, phase, index,
            heroName: memChar.name ?? "주인공",
            childName: childName ?? "",
            isFirstQuestion, isLastQuestion,
            isJackpot: isCompanionJackpotTurn(storyLevel, currentQuestionNumber),
          });
          const recent = renderRecentAnswersForPrompt(previousAnswers, storyLevel);
          // lean: 옛 dynamicGuidance·enrichment 3인칭·creativeGuide·옛 formatPrompt **주입 안 함**(교체).
          return `${recent ? recent + "\n\n" : ""}${turnGuide}`;
        })()
      : `${storyMemoryBlock}\n\n${enrichmentBlock}${companionBlock}${creativeGuide}\n\n${dynamicGuidance}\n\n---\n\n${dynamicSuffix}`;
```

- [ ] **Step 5: OFF/Strong byte-동일 확인** — `companionNative=false`면 baseUserContent = 현행 exact, systemPrompt = 현행 exact. 리포트에 증명(문자열 대조). `npm run typecheck` 0.

- [ ] **Step 6: curl 실동작** — 로컬/스테이징 `COMPANION_CHAT=on`, Sprout Q1~Q3: 1인칭·이름호명·행동질문 육안. Strong: 현행 유지 확인.

- [ ] **Step 7: 커밋**
```bash
git add supabase/functions/story-questions/index.ts
git commit -m "feat(companion-native): story-questions system 스왑 + lean user content (Sprout-only, OFF byte-동일)"
```

---

## Phase 3 — companion 검증 룰셋

### Task 4: validateGeneratedStoryQuestion companion 분기 (3문장·3인칭금지·발견금지·메타금지)

**Files:**
- Modify: `supabase/functions/_shared/storyQuestionValidation.ts` (`ValidationInput` + body)
- Modify: `supabase/functions/story-questions/index.ts` (call site — `companionNative` 전달)
- Test: `supabase/functions/_shared/storyQuestionValidation.test.ts` (신규 or append)

**Interfaces:**
- Produces: `ValidationInput.companionNative?: boolean`. companion일 때: 문장수 3(±1) 허용 + **3인칭 주어("〈주인공이름〉는/가 ~했")·발견형("무엇이 있을까")·메타("이제 마지막 질문") 검출 시 실패**. 기존 룰(따옴표·서술체 강제 등)은 companion에서 스킵.

- [ ] **Step 1: 실패 테스트**
```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateGeneratedStoryQuestion } from "./storyQuestionValidation.ts";

const base = { keywords: [], isFirstQuestion: false, isLastQuestion: false, phase: "C" as const, level: "sprout" as const, companionNative: true, heroName: "별이" };
test("companion: 3인칭 주어면 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "별이는 문을 열었어. 지은아, 나 어떻게 할까?" } as never);
  assert.ok(!r.ok, "3인칭 '별이는' 검출");
});
test("companion: 발견형 질문이면 실패", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "나 지금 숲에 있어. 나무 사이에 무엇이 있을까?" } as never);
  assert.ok(!r.ok, "발견형 검출");
});
test("companion: 1인칭+행동질문이면 통과", () => {
  const r = validateGeneratedStoryQuestion({ ...base, text: "지은아, 네 덕분에 문이 열렸어! 나 앞에 어두운 길이 보여. 지은아 나 어떻게 갈까?" } as never);
  assert.ok(r.ok, `통과해야: ${r.reasons.join(",")}`);
});
```

- [ ] **Step 2: 실패 확인** → FAIL
- [ ] **Step 3: 구현** — `ValidationInput`에 `companionNative?: boolean; heroName?: string;` 추가. `validateGeneratedStoryQuestion` 시작부에 companion 분기:
```typescript
  if (v.companionNative) {
    // 3인칭 주어 금지 (주인공 이름 + 는/가/은/이 ~했/~었/~야 서술)
    if (v.heroName && new RegExp(`${v.heroName}(는|가|은|이)`).test(text)) {
      reasons.push(`3인칭 서술 금지 — '${v.heroName}는/가'로 자기를 서술하지 말고 1인칭('나 ~')으로`);
    }
    // 수동 발견형 질문 금지
    if (/(무엇이|뭐가|무슨)\s*[^?]*(있을까|나타났을까|일까|들렸을까|생겼을까)\s*[?？]/.test(text)) {
      reasons.push("수동 발견형 질문 금지 — 아이에게 '무엇이 있을까'가 아니라 네 *행동*을 물어라('나 어떻게 할까?')");
    }
    // 메타/시스템 언어 금지
    if (/(이제 마지막 질문|이야기 계속 이어갈게|천천히 마무리|다음 질문)/.test(text)) {
      reasons.push("메타/시스템 멘트 금지 — 이야기 안에서만");
    }
    // 문장 수: Sprout 3(±1) 허용, 물음표 1
    const sc = countOutputSentences(text);
    if (sc < 2 || sc > 4) reasons.push(`형식: 3문장 내외 필요 (현재 ${sc})`);
    if ((text.match(/[?？]/g) || []).length !== 1) reasons.push("물음표 딱 1번");
    return { ok: reasons.length === 0, reasons };
  }
  // (이하 기존 비-companion 검증 그대로)
```
(⚠️ `countOutputSentences`는 파일 내 존재 — 재사용. companion 분기는 **early return**이라 기존 룰과 격리.)

- [ ] **Step 4: call site** — story-questions/index.ts `validateGeneratedStoryQuestion({...})` 호출에 `companionNative, heroName: memChar.name ?? undefined,` 추가.

- [ ] **Step 5: 통과 + 타입** — `node --test .../storyQuestionValidation.test.ts` PASS, `npm test` 회귀 0, `npm run typecheck` 0.
- [ ] **Step 6: 커밋**
```bash
git add supabase/functions/_shared/storyQuestionValidation.ts supabase/functions/_shared/storyQuestionValidation.test.ts supabase/functions/story-questions/index.ts
git commit -m "feat(companion-native): 검증 companion 분기(3인칭·발견형·메타 금지, 3문장)"
```

---

## Phase 4 — story-hints companion-native + 캡

### Task 5: 힌트 화자·타입정합 + 캡 20/26 (P3·P4, 제약1-A)

**Files:**
- Modify: `supabase/functions/_shared/companionChat.ts` (`buildCompanionHintGuide` 강화 — 화자·타입정합)
- Modify: `supabase/functions/story-hints/index.ts` (companion일 때 캡 20/26)
- Modify: `supabase/functions/_shared/hintFormatting.ts` (`MAX_HINT_LEN` 상향은 **companion 캡 override**로 — 기존 상수 무변경 위해 override 전달)
- Test: `companionChat.test.ts` (append)

**Interfaces:**
- Produces: companion ON일 때 힌트 = "아이가 주인공에게 해주는 말"(화자 명확) + hint 타입=question 타입, 캡 Sprout 20 / Strong 26(단 Strong companion 미적용이므로 실질 Sprout 20).

- [ ] **Step 1: 실패 테스트** (companionChat.test.ts append)
```typescript
test("companion hint: 화자 명확(아이가 주인공에게) + 타입정합 명시", () => {
  const g = buildCompanionHintGuide("sprout", "C", 0);
  assert.match(g, /주인공에게|아이가.*해주는|~해봐/, "화자=아이→주인공");
  assert.match(g, /질문.*형식|타입.*맞|같은 종류/, "hint 타입=question 타입");
});
```

- [ ] **Step 2: 실패 확인** → FAIL (기존 buildCompanionHintGuide엔 화자/타입정합 문구 없음)
- [ ] **Step 3: `buildCompanionHintGuide` 강화** (companionChat.ts) — 반환 문자열에 추가:
```typescript
  return `[힌트 = 아이가 주인공에게 해주는 말]
- 힌트 2개 = 아이가 주인공에게 "~해봐"라고 건네는 **행동 제안**(1인칭 주인공이 할 행동). 서로 다른 방향, 정답 아님.
- **지금 질문과 같은 종류로**: 질문이 '어떤 주문 외울까?'면 힌트도 주문("반짝반짝!"), '어떻게 할까?'면 행동("문을 밀어봐"). 질문과 어긋난 힌트 금지.
- 완성 정답형("빛나는 나비야") 지양. 아이 말투의 짧은 제안.
${tone}`.trim();
```

- [ ] **Step 4: 캡 override** — story-hints/index.ts에서 companion일 때 hintCap을 20/26으로. `const hintCap = ...` 인근에:
```typescript
    const companionOn = isCompanionChatEnabled();
    const companionCap = companionOn ? (isSprout ? 20 : 26) : undefined;
    // 우선순위: companion 캡 > enrichment 캡 > 기본. finalizeHintList/clipHint에 override 전달.
```
그리고 힌트 clip 호출부에 `companionCap ?? hintCap` override 전달(`clipHint(s, isSprout, companionCap ?? hintCap)`). `hintFormatting.ts` `MAX_HINT_LEN` **무변경**(override로만).

- [ ] **Step 5: 통과 + curl** — `node --test .../companionChat.test.ts` PASS. story-questions·story-hints **동시 배포**(절대룰 #3). Sprout companion 힌트 육안: 화자·타입정합·20자 이내.

- [ ] **Step 6: 커밋**
```bash
git add supabase/functions/_shared/companionChat.ts supabase/functions/_shared/companionChat.test.ts supabase/functions/story-hints/index.ts
git commit -m "feat(companion-native): 힌트 화자·타입정합 + 캡 20 override (제약1-A)"
```

---

## Phase 5 — source 스키마(P8) + 메타 제거(P7)

### Task 6: `source` 플래그 (잭팟 학습 루프, source-A)

**Files:**
- Modify: `supabase/functions/_shared/validateRequestBody.ts:11-16` (`qaPairSchema`)
- Modify: `src/pages/StoryStudio.tsx` (`buildStoryQuestionPairsForApi` + hint click 태깅)
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` (자유입력 강화 리액션 지침)

- [ ] **Step 1: 스키마** — `qaPairSchema`에 optional 추가:
```typescript
export const qaPairSchema = z.object({
  question: zStr,
  answer: zStr,
  source: z.enum(["hint", "free"]).optional(),
});
```
- [ ] **Step 2: 프론트 태깅** — `handleSendMessage(message?, opts?: { source?: "hint" | "free" })`로 확장. 힌트 버튼 onClick → `handleSendMessage(branchHintOptions[0], { source: "hint" })`; 직접입력(폼 submit) → `{ source: "free" }`. `setAnswers`에 source 포함. `buildStoryQuestionPairsForApi`가 source를 pair에 실어 보냄.
- [ ] **Step 3: 프롬프트 사용 = 없음(YAGNI 결정).** 자유입력 축하는 이미 `buildCompanionTurnGuide`의 잭팟 문구("자유롭게 말하면 더 크게 놀라며 반겨")가 커버하므로, `source`는 이번엔 **스키마 저장·태깅까지만**(미래 분석/A/B 지표용). turn guide에 별도 `lastWasFree` 배선 추가 안 함(불필요한 결합 회피).
- [ ] **Step 4: 타입 + 커밋**
```bash
npm run typecheck
git add supabase/functions/_shared/validateRequestBody.ts src/pages/StoryStudio.tsx supabase/functions/_shared/prompts/companionQuestion.ts
git commit -m "feat(companion-native): source(hint|free) 스키마+태깅 — 자유입력 잭팟 루프"
```

### Task 7: 하드코딩 메타 멘트 제거/교체 (P7)

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (lines 804, 927, 1157-1158, 1321)

- [ ] **Step 1: companion일 때 메타 문구 제거** — 프론트 companion flag(`isCompanionChatEnabled` from `@/lib/companionFlag`)로 분기:
  - line 927·1321 `"이제 마지막 질문이야. 천천히 마무리해보자!\n\n"` prepend → companion이면 **prepend 안 함**(질문 자체가 in-world 마무리).
  - line 804 `"알겠어! 그럼 이야기 계속 이어갈게."` → companion이면 제거 or in-world("좋아! 계속 가보자!").
  - line 1157-1158 wrap-up → companion이면 in-world("우리 모험 최고였어! 이제 이걸 그림책으로 만들자!") — 하드코딩이라 프롬프트 아님, 프론트 문자열 교체.
- [ ] **Step 2: OFF 무손상** — companion OFF면 현행 문구 그대로.
- [ ] **Step 3: 타입 + 커밋**
```bash
npm run typecheck
git add src/pages/StoryStudio.tsx
git commit -m "feat(companion-native): 하드코딩 메타 멘트 companion시 in-world 교체 (P7)"
```

---

## Phase 6 — 검증

### Task 8: A/B probe + judge 재측정

**Files:** 기존 `scripts/probe_dialogue.mjs` 재사용 (childName·Sprout).

- [ ] **Step 1: probe** — `COMPANION_CHAT=on` 배포본에 Sprout 6테마 대화 생성, transcript 저장. 자유입력 케이스 포함.
- [ ] **Step 2: judge** — `dialogue-immersion-judge`에 OFF vs ON transcript → 채점. **수용 게이트(spec §9):** 1취조탈출·2in-world(1인칭)·4아이주도 3핵심이 이전(3.0/10) 대비 유의미 상승 + **6테마 일관성**(3인칭 회귀 0). 미달 시 프롬프트 재조정(이 브랜치).
- [ ] **Step 3: 커밋(있으면)**

---

## 배포 순서 (구현 후, 사용자 main 머지 후)

1. `npm test` + `npm run typecheck` 그린.
2. **flag OFF 배포**(byte-동일): `supabase functions deploy story-questions story-hints` (companion 함수 미호출 확인).
3. 내부 A/B(Task 8) → judge 게이트 통과.
4. reviewer + design-reviewer.
5. 프론트 `VITE_COMPANION_CHAT` + edge `COMPANION_CHAT` **동시 ON**(Sprout만 companion-native, Strong 현행).

## 검증 게이트 (DoD)
- [ ] 순수 helper node:test PASS(system base·turn guide·잭팟·검증·힌트).
- [ ] `npm run typecheck` 0, `npm test` 0 fail.
- [ ] companionNative=false(OFF/Strong) = 현행 byte-동일(문자열 대조).
- [ ] judge: 3핵심 유의미 상승 + 6테마 일관성(3인칭·발견·메타 0).
- [ ] 절대룰 #2(정적 base 무수정·companion 별도 캐시)·#3(양 edge 배포)·#5(Strong 무손상)·#8(책 파이프라인 무손상).

## Self-review 반영 (스펙 커버리지)
- §3.1 system 스왑 → Task 1·3. §3.3 3자관계·하드룰 → Task 1. §4.1 3문장 → Task 1·4. §4.2 각도·잭팟 → Task 2. §5 힌트 → Task 5. §6 메타·source → Task 6·7. §7 안전(flag·OFF·Sprout-first·단계배포) → Global Constraints·전 Task·배포순서. §9 수용 → Task 8·DoD.
- **plan 확정 항목(spec §11):** beat 테이블=각도 deck(기존)+잭팟(Task 2 isCompanionJackpotTurn); Strong=OFF(Global); P7 메타 소스=StoryStudio 804/927/1157/1321(Task 7 확정); 힌트 20자 버튼 래핑=Task 5 curl 육안; 검증 룰셋=Task 4.
