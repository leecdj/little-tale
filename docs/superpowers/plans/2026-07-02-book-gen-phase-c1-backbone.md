# Phase C-1 (뼈대 배선) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 생성되지만 작가 프롬프트에 안 닿던 `storySpine`(기승전결 등뼈) + `childElements`(씨앗) + `protagonistPersonality`를 page-writer 프롬프트에 flag 뒤로 주입해 orphan을 해소한다.

**Architecture:** `buildFactPackSection`(outlineBlock.ts)에 v2 파라미터를 더해, ON일 때만 "STORY BACKBONE" 블록(spine 슬롯을 결정론 페이지 앵커 p4/p12/p15/p19에 매핑) + "STORY SEEDS" + 성격을 append. OFF는 기존 문자열 그대로(byte-동일). `storybook.ts`가 `storyGenV2`를 이 함수에 전달. 데이터는 이미 `factPack`으로 작가 함수에 도착해 있어 **새 배관 없이 같은 객체를 읽기만** 하면 된다.

**Tech Stack:** Deno edge function(TS), OpenAI gpt-4o tool-call, `node --test` 유닛.

## Global Constraints

- 모든 v2 렌더는 `STORY_GEN_V2` flag 뒤. **OFF = 기존과 byte-동일** (테스트로 강제).
- 테스트는 `node --test` (vitest는 이 환경에서 hang). 타입 게이트는 `npm run typecheck` (= `tsc -p tsconfig.app.json`, CI 동일).
- gpt-4o 모델/요청 본문/캐싱 **무변경** (절대룰#2). `generate-story-pages`엔 정적 캐싱 base 없음(설계검토 확인) — 이 변경은 캐싱과 무관.
- 배포 대상: **`generate-story-pages`만** (storySpine 등은 `chat-summary-titles`가 이미 생성·배포). 배포는 사용자가 실행.
- 이 변경은 **계약형 위임**(뼈대를 주되 문장은 작가가 창작) — 프록시 아님.
- spine 슬롯 ↔ 페이지 앵커는 `storyStructure.ts`의 `INCITING_PAGE=4`·`DARKEST_PAGE=12`·`CLIMAX_PAGE=15`·`CIRCLE_BACK_PAGE=19` **단일 소스 재사용**(새 상수 발명 X).

---

## File Structure

- `supabase/functions/_shared/prompts/storybook/outlineBlock.ts` — `buildFactPackSection` 확장(v2 파라미터 + `buildBackboneBlock` 헬퍼). storyStructure 앵커 import.
- `supabase/functions/_shared/prompts/storybook/outlineBlock.test.ts` — 유닛(기존 파일에 append).
- `supabase/functions/_shared/prompts/storybook.ts` — `buildFactPackSection` 호출에 `v2: storyGenV2` 전달(1줄).

---

## Task 1: buildFactPackSection v2 등뼈 렌더

**Files:**
- Modify: `supabase/functions/_shared/prompts/storybook/outlineBlock.ts` (`buildFactPackSection` + 신규 `buildBackboneBlock`)
- Test: `supabase/functions/_shared/prompts/storybook/outlineBlock.test.ts`

**Interfaces:**
- Consumes: `FactPack`(types.ts — `storySpine?`, `childElements?`, `protagonistPersonality?`), `INCITING_PAGE/DARKEST_PAGE/CLIMAX_PAGE/CIRCLE_BACK_PAGE`(storyStructure.ts).
- Produces: `buildFactPackSection(input: { factPack?: FactPack; v2?: boolean }): string` — v2=true면 FACT PACK 뒤에 STORY BACKBONE/SEEDS/성격 append, 아니면 기존과 동일 문자열.

- [ ] **Step 1: 실패 테스트 작성** — `outlineBlock.test.ts` 맨 아래에 append:

```ts
import {
  buildFactPackSection,
} from "./outlineBlock.ts";

const FP = {
  protagonistGoal: "a", dream: "b", keyLocations: [], keyCharacters: [],
  conflictSeed: "c", childPreferences: { likes: [], dislikes: [] }, mustInclude: [],
  storySpine: {
    goal: "엄마를 웃게", setup: "작은 집", incitingIncident: "노래하는 포도 발견",
    conflict: "가족과의 거리감", attempts: ["노래", "용기"], climax: "가족을 다시 모음",
    payoff: "함께 웃음", coda: "포근한 밤",
  },
  childElements: ["포도", "요정"], protagonistPersonality: "용감하고 다정함",
} as never;

test("buildFactPackSection v2: 등뼈+씨앗+성격 + climax가 p15 앵커", () => {
  const out = buildFactPackSection({ factPack: FP, v2: true });
  assert.match(out, /STORY BACKBONE/);
  assert.match(out, /p15[^\n]*가족을 다시 모음/); // climax ↔ p15 매핑
  assert.match(out, /p4[^\n]*노래하는 포도 발견/);  // inciting ↔ p4
  assert.match(out, /STORY SEEDS/);
  assert.match(out, /포도, 요정/);
  assert.match(out, /용감하고 다정함/);
});

test("buildFactPackSection OFF: 등뼈 미렌더 = byte-동일", () => {
  const off = buildFactPackSection({ factPack: FP });
  assert.doesNotMatch(off, /STORY BACKBONE|STORY SEEDS/);
  assert.equal(off, buildFactPackSection({ factPack: FP, v2: false }));
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/storybook/outlineBlock.test.ts`
Expected: FAIL (`buildFactPackSection`이 v2 파라미터·STORY BACKBONE을 아직 렌더 안 함)

- [ ] **Step 3: 구현** — `outlineBlock.ts` 상단 import에 앵커 추가:

```ts
import { INCITING_PAGE, DARKEST_PAGE, CLIMAX_PAGE, CIRCLE_BACK_PAGE } from "../../pipeline/storyStructure.ts";
```

그리고 `buildFactPackSection`을 아래로 교체 (기존 본문은 `base`로 보존 → OFF byte-동일):

```ts
export function buildFactPackSection(input: { factPack?: FactPack; v2?: boolean }): string {
  const { factPack, v2 } = input;
  if (!factPack) return '';
  const sideChars = (factPack.keyCharacters ?? [])
    .map((c) => {
      const a = c.appearance;
      const look = a
        ? [a.hair, a.eyes, a.outfit, a.accessories, a.signature].filter(Boolean).join(', ')
        : '';
      const rel = c.relationship ? `, ${c.relationship}` : '';
      return `  - ${c.name} (${c.role}${rel})${look ? ` — KEEP IDENTICAL: ${look}` : ''}`;
    })
    .join('\n');
  const base = `
## 📦 FACT PACK [Story Context]

- Goal: ${factPack.protagonistGoal}
- Dream: ${factPack.dream}
- Key Locations: ${factPack.keyLocations?.join(', ') || 'N/A'}
- Conflict: ${factPack.conflictSeed}
${factPack.magicalRule ? `- Magic Rule: ${factPack.magicalRule}` : ''}
${sideChars ? `- Side Characters (use the SAME look every page they appear):\n${sideChars}` : ''}
`;
  return v2 ? base + buildBackboneBlock(factPack) : base;
}

/** STORY_GEN_V2 — 이야기 등뼈(기승전결) + 아이 씨앗 + 성격을 작가에게 전달(orphan 해소).
 *  spine 슬롯을 결정론 페이지 앵커에 묶어 절정 위치가 pageRole(p15)과 어긋나지 않게 한다. */
function buildBackboneBlock(factPack: FactPack): string {
  const spine = factPack.storySpine;
  const seeds = factPack.childElements ?? [];
  const personality = factPack.protagonistPersonality;
  if (!spine && seeds.length === 0 && !personality) return '';
  const spineBlock = spine ? `
## 🦴 STORY BACKBONE (등뼈 — 이 기승전결 순서대로 쓰되, 문장은 네가 창작)
- 기(목표, p1-3): ${spine.goal} · 배경: ${spine.setup}
- 발단(p${INCITING_PAGE}): ${spine.incitingIncident}
- 승(갈등): ${spine.conflict}
- 시련(시도): ${(spine.attempts ?? []).join(' → ')}
- 가장 어두운 순간(p${DARKEST_PAGE}): 절정 직전 최대 위기
- 전(절정, p${CLIMAX_PAGE}에서 일어남): ${spine.climax}
- 결(해소): ${spine.payoff}
- 여운(p${CIRCLE_BACK_PAGE}, 첫 장면 되울림): ${spine.coda}` : '';
  const seedsBlock = seeds.length ? `
## 🌱 STORY SEEDS (아이가 만든 재료 — 반드시 플롯을 끌 것. 장식·나열 금지)
${seeds.join(', ')}` : '';
  const personaBlock = personality ? `
주인공 성격(매 페이지 행동·선택으로 드러낼 것): ${personality}` : '';
  return `${spineBlock}${seedsBlock}${personaBlock}\n`;
}
```

- [ ] **Step 4: 통과 확인**

Run: `node --test supabase/functions/_shared/prompts/storybook/outlineBlock.test.ts`
Expected: PASS (신규 2 테스트 + 기존 테스트 유지)

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/prompts/storybook/outlineBlock.ts supabase/functions/_shared/prompts/storybook/outlineBlock.test.ts
git commit -m "feat(book-gen): buildFactPackSection v2 등뼈 렌더 (storySpine+씨앗+성격, 앵커 p15, OFF byte-동일) (C1-1)"
```

---

## Task 2: storybook.ts 배선 + orphan 해소 검증

**Files:**
- Modify: `supabase/functions/_shared/prompts/storybook.ts:168` (`buildFactPackSection` 호출)

**Interfaces:**
- Consumes: `buildFactPackSection({ factPack, v2 })` (Task 1), `storyGenV2`(이미 `buildStorybookSystemPrompt` 스코프에 있음, storybook.ts:89).
- Produces: 없음 (배선 완료 — storySpine이 이제 작가 프롬프트에 도달).

- [ ] **Step 1: 배선 변경** — `storybook.ts:168` 한 줄:

```ts
    buildFactPackSection({ factPack, v2: storyGenV2 }),
```

- [ ] **Step 2: orphan 해소 확인 (end-to-end 배선, reviewer 루브릭 #2)**

Run: `grep -rn "storySpine" supabase/functions/_shared/prompts/ supabase/functions/generate-story-pages/`
Expected: `outlineBlock.ts`(buildBackboneBlock)가 이제 `factPack.storySpine`을 **읽음** → producer(summary)만 있고 consumer 0건이던 orphan 해소. (변경 전엔 소비부 0건)

- [ ] **Step 3: 타입 게이트 + 전체 테스트**

Run: `npm run typecheck && npm test`
Expected: typecheck 클린, 전체 `node --test` pass (기존 + 신규).

- [ ] **Step 4: OFF byte-동일 재확인 (Task1 테스트가 커버하나 통합 레벨도)**

Run: `node --test supabase/functions/_shared/prompts/storybook/outlineBlock.test.ts`
Expected: "OFF: byte-동일" 테스트 PASS.

- [ ] **Step 5: 커밋**

```bash
git add supabase/functions/_shared/prompts/storybook.ts
git commit -m "feat(book-gen): storybook.ts가 factPack v2 등뼈를 작가에 전달 (orphan 해소) (C1-2)"
```

---

## Task 3: 배포 + judge 측정 (검증·핸드오프)

**Files:** 없음 (배포·측정만)

- [ ] **Step 1: push + PR 링크 제공** (사용자가 머지)

```bash
git push origin <branch>
# PR: https://github.com/leecdj/wonder-words-ai/pull/new/<branch>
```

- [ ] **Step 2: 사용자에게 배포 안내** (본인 실행 금지)

```
supabase functions deploy generate-story-pages
```
(storySpine 등은 chat-summary-titles가 이미 생성 → 이 함수만 재배포)

- [ ] **Step 3: judge로 before/after 측정**

배포 후 `book-gen-judge` 에이전트 실행 (별이/가족 2회 생성 + 9차원 채점). **baseline = 4.2/10**(Book A 3.6 / B 4.9). 특히:
- **8번 아크·감동** 차원이 오르나 (절정이 채워졌나 — orphan의 핵심 증상)
- **안정성**(2권 편차)이 줄었나 (작가가 매번 다른 갈등 발명 → 뼈대 고정)
Expected: 아크·감동 + 안정성 상승. 안 오르면 렌더 문안(등뼈 강조도) 조정 후 재측정.

- [ ] **Step 4: 결과 보고 + C2 계획 착수 판단**

judge 델타를 사용자에게 보고. 아크·감동이 올랐으면 C2(씨앗발명) 계획 작성으로. 안 올랐으면 원인(등뼈가 프롬프트에서 묻히나 등) 진단 먼저.

---

## Self-Review

**1. Spec coverage (§C1):** storySpine+childElements+personality 렌더(Task1) ✓ / spine↔앵커 매핑 p15(Task1 render+test) ✓ / flag ON만·OFF byte-동일(Task1 base 분리+test) ✓ / orphan 해소 grep(Task2) ✓ / node:test(Task1) ✓ / 배포 generate-story-pages + judge 측정(Task3) ✓.
**2. Placeholder scan:** 모든 step에 실제 코드/명령. TBD 없음.
**3. Type consistency:** `buildFactPackSection({ factPack, v2 })` 시그니처가 Task1 정의 ↔ Task2 호출 일치. 앵커 상수명(`INCITING_PAGE` 등)은 storyStructure.ts 실제 export와 일치(확인됨).
