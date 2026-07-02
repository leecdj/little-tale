# Phase C-2 (씨앗발명 — 구체 storySpine 생성) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (inline) to implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** `chat-summary-titles`가 storySpine·outline20을 **추상 slot-tag가 아니라 구체 드라마 사건**으로 생성하게 한다 (judge 확진: conflict가 "가족과의 거리감" 추상어라 작가가 "작은 오해" placeholder 발명). 아이 답=씨앗, LLM=구체 이야기 작가.

**Architecture:** `summary.ts`의 v2 프롬프트 블록 + storySpine 스키마 설명을 재작성 — goal(능동적 추구)·conflict(구체 사건)·climax(주인공이 직접 해결, 씨앗이 복선 열쇠)·테마별 드라마 엔진·generic 필러 금지. 작가(storybook)는 C1에서 이미 storySpine을 렌더하므로 **구체 스파인이 그대로 작가에 흘러감** → C2는 생성 단계만.

**Tech Stack:** Deno edge(TS), OpenAI gpt-4o tool-call, `node --test`.

## Global Constraints

- 변경은 `${storyGenV2 ? ... : ''}` 블록·`if(v2)` 스키마 분기 **안에서만** → OFF = byte-동일(테스트 강제).
- 테스트 `node --test`. 타입 `npm run typecheck`.
- gpt-4o/캐싱 무변경 (chat-summary-titles엔 정적 캐싱 base 없음 — 설계검토 확인).
- 배포 대상: **`chat-summary-titles`만** (작가 렌더는 C1에서 배포됨).
- 이 변경은 **프롬프트 품질 위임**(구체 발명을 LLM에 지시) — 새 결정론 검증기 추가 없음.
- 실제 효과는 **book-gen-judge(12차원)** 로 측정. C1 baseline 3.7 대비 아크·능동성·복선·인과 상승이 목표.

---

## File Structure

- `supabase/functions/_shared/prompts/summary.ts` — (a) `buildSummarySystemPrompt`의 v2 블록(:306-311) 재작성, (b) `getSummaryToolDefinition`의 storySpine 스키마 설명(:460-473) 구체화.
- `supabase/functions/_shared/prompts/summary.schemabranch.test.ts` — v2 프롬프트/스키마가 구체 지시를 담는지 + OFF byte-동일 테스트(기존 파일 확장).

---

## Task 1: summary.ts v2 프롬프트 + 스키마를 "구체 발명"으로 재작성

**Files:**
- Modify: `supabase/functions/_shared/prompts/summary.ts` (v2 프롬프트 블록 + storySpine 스키마 설명)
- Test: `supabase/functions/_shared/prompts/summary.schemabranch.test.ts`

**Interfaces:**
- Consumes: `theme`(프롬프트 스코프 변수), `storyGenV2`(flag).
- Produces: 시그니처 변경 없음. v2 ON일 때 프롬프트/스키마 텍스트만 바뀜.

- [ ] **Step 1: 실패 테스트 작성** — `summary.schemabranch.test.ts` 맨 아래 append:

```ts
test("v2 프롬프트: 구체 발명 지시 (씨앗·구체사건·복선·테마엔진)", () => {
  const p = buildSummarySystemPrompt(ctx(true));
  assert.match(p, /씨앗/);            // 아이 답 = 씨앗 프레이밍
  assert.match(p, /구체적 사건/);      // conflict 구체화
  assert.match(p, /복선|열쇠/);        // 씨앗이 해결 열쇠
  assert.match(p, /능동/);            // 주인공 능동성
  assert.match(p, /generic|접착제/);   // 필러 금지
});
test("v2 스키마: conflict/climax 설명이 '구체' 요구", () => {
  const on = JSON.stringify(getSummaryToolDefinition("ko", true));
  assert.match(on, /구체적 사건/);      // conflict description
  assert.match(on, /능동/);            // goal/climax description
});
test("OFF byte-동일 유지 (v2 재작성 후에도)", () => {
  assert.equal(
    JSON.stringify(getSummaryToolDefinition("ko")),
    JSON.stringify(getSummaryToolDefinition("ko", false)),
  );
  assert.doesNotMatch(buildSummarySystemPrompt(ctx(false)), /씨앗|구체적 사건/);
});
```

- [ ] **Step 2: 실패 확인**

Run: `node --test supabase/functions/_shared/prompts/summary.schemabranch.test.ts`
Expected: FAIL (현재 프롬프트는 "아이 답 배정·원어 보존"이라 "구체적 사건"·"씨앗"·"복선" 없음)

- [ ] **Step 3: 구현 (a) — v2 프롬프트 블록.** `summary.ts:306-311`을 아래로 교체:

```ts
## STORY_GEN_V2 — 아이입력=씨앗, 너=이야기 작가 (반드시)
아이 답은 이야기의 **씨앗(재료)**이다. 너는 이 씨앗으로 **구체적인 이야기를 지어내는 작가**다 — 답을 순서대로 나열/배열하지 마라.
- **먼저 factPack.storySpine을 구체 사건으로 발명하라(outline20보다 먼저)**:
  - goal: 주인공이 **능동적으로 원하고 쫓는** 것 (받는 게 아니라 추구). 예: "엄마를 다시 웃게 하고 싶다".
  - conflict: **구체적 사건**이어야 한다 — 누가/무엇 때문에/왜 문제가 됐는지. 추상어("거리감"·"오해") 금지. 예: "포도 노래를 들으러 나갔다 늦게 와서 엄마가 걱정했고, 별이는 이유를 말하지 못했다".
  - climax: 주인공이 **직접·능동적으로** 해결하는 구체 장면. 씨앗 중 하나가 **해결의 열쇠(복선 회수)**가 되게 하라 (예: 노래하는 포도가 마지막에 가족을 잇는 열쇠).
  - attempts: 주인공이 시도→실패→다시 시도 (수동적으로 받기만 X).
- **테마별 드라마 엔진(${theme})**: family=구체적 오해·거리감이 사건으로 생기고 재연결 / friendship=갈등→화해 / adventure=미지→시련→용기 / growth=실패→재도전 / magic=규칙·대가 / nature=발견→돌봄. 이 테마에 맞는 **구체 갈등**을 발명하라.
- **childElements**에 아이 요소 전부(장소/사물/인물/행동) — 씨앗 registry.
- **outline20**: 위 구체 스파인을 20페이지로 펼쳐라. 각 페이지 pageRole·causalLink("앞 페이지의 결과로")·thematicElement. **generic 접착제("모험을 떠났어요"·"어려움을 만났어요"·"소중함을 깨달았어요") 금지 — 구체 사건·행동으로.**
- 아크 앵커: 클라이맥스=p15, 가장 어두운 순간=p12, 인사이팅=p3-4, circle-back 결말=p19. 사건은 우연이 아니라 **인과(because-of-that)**로.
```

(교체 범위: `## STORY_GEN_V2 — 아이입력=뼈대 (반드시)`부터 `...배경으로만 두지 마라).`까지. 앞뒤 `${storyGenV2 ? \`` 와 `\` : ''}` 구조는 유지.)

- [ ] **Step 4: 구현 (b) — storySpine 스키마 설명.** `summary.ts:460-473`의 description들을 구체화:

```ts
    fp.storySpine = {
      type: "object",
      description: "아이 답(씨앗)으로 발명한 구체 이야기 뼈대. outline20보다 먼저 채워라. 추상어 금지, 구체 사건으로.",
      properties: {
        goal: { type: "string", description: "주인공이 능동적으로 원하고 쫓는 것 (받는 게 아니라 추구)" },
        setup: { type: "string" },
        incitingIncident: { type: "string" },
        conflict: { type: "string", description: "구체적 사건 — 누가/무엇 때문에/왜 문제가 됐나. 추상어('거리감'·'오해') 금지" },
        attempts: { type: "array", items: { type: "string" }, description: "시도→실패→재시도 (Rule of Three 튼튼3/새싹2)" },
        climax: { type: "string", description: "주인공이 직접·능동적으로 해결하는 구체 장면. 씨앗 하나가 해결 열쇠(복선 회수)" },
        payoff: { type: "string", description: "goal 회수" },
        coda: { type: "string" },
      },
      required: ["goal", "conflict", "climax", "payoff"],
    };
```

- [ ] **Step 5: 통과 확인 + 전체 게이트**

Run: `node --test supabase/functions/_shared/prompts/summary.schemabranch.test.ts && npm test && npm run typecheck`
Expected: 신규 3 테스트 PASS, 전체 pass, typecheck 클린.

- [ ] **Step 6: 커밋**

```bash
git add supabase/functions/_shared/prompts/summary.ts supabase/functions/_shared/prompts/summary.schemabranch.test.ts
git commit -m "feat(book-gen): storySpine을 구체 사건으로 발명 (씨앗발명, 능동성·복선·테마엔진) (C2)"
```

---

## Task 2: reviewer 검수 + 배포 + judge 측정

**Files:** 없음 (검수·배포·측정)

- [ ] **Step 1: push + PR + reviewer 검수**

```bash
git push origin <branch>
```
reviewer 에이전트 호출 — 강화 루브릭(계약/프록시: 이 변경은 프롬프트 위임이라 프록시 아님 / OFF byte-동일 / 배포 대상 chat-summary-titles). PASS 후 진행.

- [ ] **Step 2: 사용자 배포 안내** (본인 실행 금지)

```
supabase functions deploy chat-summary-titles
```

- [ ] **Step 3: book-gen-judge(12차원) 측정**

배포 후 judge 실행 (별이/가족 2회). **C1 baseline 3.7 대비 델타**. 특히:
- 8 아크·감동 (절정이 구체로 채워졌나 — C2 핵심)
- 10 주인공 능동성 · 12 복선 회수 (당신 PM 리뷰 반영 — 씨앗이 열쇠 됐나)
- 5 인과 · 1 장면성 (구체 사건이 나열 대신 인과 만드나)
- padding 감소(뒷 절반 반복이 구체 스파인으로 줄었나)
Expected: 아크·능동성·복선·인과 상승. "작은 오해" placeholder 사라짐.

- [ ] **Step 4: 결과 보고 + C3 판단**

judge 델타 보고. 스파인은 구체인데 작가가 여전히 요약/얇으면 → C3(장면 레이어 + few-shot)로. 스파인도 여전히 추상이면 → 프롬프트 강도 조정 후 재측정(한 변수씩).

---

## Self-Review

**1. Spec coverage (§C2):** 생성 과제 재프레이밍(씨앗→발명, Task1 프롬프트) ✓ / 테마 story-engine(Task1 테마별 엔진) ✓ / 입력 재배치(씨앗 프레이밍) ✓ / 구체 conflict·climax(Task1 스키마+프롬프트) ✓ / 능동성·복선(당신 PM 리뷰, Task1) ✓ / generic 필러 금지 ✓ / OFF byte-동일(Task1 test) ✓ / judge 측정(Task2) ✓. **causality retire는 이 계획에 미포함** — C2 스펙의 "causality retire"는 별도 태스크로, 먼저 구체 스파인 효과를 측정 후 판단(retire가 필요한지 judge가 알려줌). 
**2. Placeholder scan:** 모든 step 실제 코드/명령. TBD 없음.
**3. Type consistency:** 시그니처 무변경(프롬프트/스키마 텍스트만). `ctx(true/false)`·`getSummaryToolDefinition`·`buildSummarySystemPrompt`는 기존 test 파일에 이미 정의됨(재사용).
