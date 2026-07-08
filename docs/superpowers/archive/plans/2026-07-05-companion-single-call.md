# Companion 단일 structured 콜 (Alt 3 / 커밋 B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`).

**Goal:** companion 대화(Sprout)를 단일 structured 콜(`{say, hints, hintType}`)로 — 질문 몰입/열림, 선택은 힌트 버튼, dream 구동 will, THEME_BACKGROUNDS 세계앵커. judge 3.6 → ~5+.

**Architecture:** companionNative(Sprout) 턴에서 story-questions가 gpt-4o JSON 콜로 say+hints 함께 저작. story-hints는 우회(인라인 hints 있으면 프론트가 사용). ADR-0001, spec 2026-07-05-companion-single-call-design.md.

**Tech Stack:** Deno/TS edge, gpt-4o JSON mode, React, node:test.

## Global Constraints (design-reviewer 7 리스크 — 모든 태스크 준수)

- **Sprout only**, `companionNative = COMPANION_CHAT && level==='sprout'`. **OFF/Strong byte-동일**(SR-3): `response_format`·say/hints 프롬프트·검증 변경은 **companionNative 조건/early-return 블록 안에만**.
- **[SR-1] 프론트 인라인 분기 = `Array.isArray(data.hints) && data.hints.length===2` 엄격 가드** (프론트 flag `VITE_COMPANION_CHAT` 아님 — backend `COMPANION_CHAT`와 별개).
- **[SR-2] `prefetchBranchHints(text, ctx, inlineHints?)` 한 파라미터로 통합** — 4 호출부는 데이터만, 분기 1곳.
- **[SR-4] JSON 스키마 지시문은 static `buildCompanionSystemBase` 안에**(캐시), dream·이름·answers·배경선택은 dynamic turnGuide.
- **[SR-5] 인라인 hints 프론트에서 `isBadHintChoiceString` + 2개 미달 시 `DEFAULT_BRANCH_CHOICES` 폴백**. 엣지 검증기는 **"정확히 2개"(계약)만** — 구어체·반스포일러는 프롬프트/judge(프록시 Goodhart 회피).
- **[SR-6] `hintType` 세팅, 없으면 "direction" 폴백.**
- 게이트: `npm test` + `npm run typecheck`. 배포: `supabase functions deploy story-questions`(story-hints 무변경).

---

### Task 1: THEME_BACKGROUNDS 배경 팔레트 (순수 const)

**Files:** Modify `supabase/functions/_shared/prompts/companionQuestion.ts` (export 추가). Test: `companionQuestion.test.ts`.
**Interfaces:** Produces `THEME_BACKGROUNDS: Record<string, string[]>`; `themeBackgrounds(theme: string): string[]`.

- [ ] **Step 1: 실패 테스트**
```ts
import { themeBackgrounds } from "./companionQuestion.ts";
test("themeBackgrounds: 6테마 각 6개 + 폴백", () => {
  for (const t of ["adventure","magic","family","friendship","growth","nature"]) {
    assert.equal(themeBackgrounds(t).length, 6, t);
  }
  assert.deepEqual(themeBackgrounds("존재안함"), themeBackgrounds("adventure")); // 폴백
  assert.ok(themeBackgrounds("family").some((b) => b.includes("거실") || b.includes("부엌")));
  assert.notDeepEqual(themeBackgrounds("family"), themeBackgrounds("adventure"));
});
```
- [ ] **Step 2: Run → fail**
- [ ] **Step 3: Implement** — spec의 6×6 배경(각 테마 6개)을 `THEME_BACKGROUNDS` const로. `themeBackgrounds(t) = THEME_BACKGROUNDS[t] ?? THEME_BACKGROUNDS.adventure`.
- [ ] **Step 4: Run → pass** + `npm run typecheck`
- [ ] **Step 5: Commit** `feat(companion): THEME_BACKGROUNDS 6x6 배경 팔레트`

---

### Task 2: 단일콜 프롬프트 재작성 (buildCompanionSystemBase + TurnGuide)

**Files:** Modify `companionQuestion.ts` (`buildCompanionSystemBase`, `buildCompanionTurnGuide`). Test: `companionQuestion.test.ts`.
**Interfaces:**
- Consumes: Task1 `themeBackgrounds`.
- Produces: `buildCompanionSystemBase(level)` — static, **JSON 출력 계약(say/hints/hintType) 지시문 포함**(SR-4 캐시). `buildCompanionTurnGuide(input: {level; index; heroName; childName; theme; dream; isFirstQuestion; isLastQuestion})` — dream·배경팔레트·직전답 주입. **angle/stateLine 파라미터 제거.**

- [ ] **Step 1: 테스트** — 기존 companionQuestion 테스트에서 angle/70/30-갈림길 의존 제거·갱신. 추가:
```ts
test("system base: JSON 계약(say/hints/hintType) 지시 + 선택지 나열 금지", () => {
  const s = buildCompanionSystemBase("sprout");
  assert.ok(/say|hints|hintType|JSON/.test(s), "출력 계약");
  assert.ok(/선택지 나열 금지|A할까.*금지|버튼|힌트/.test(s));
  assert.ok(/consequence|직전.*결과|choice/.test(s) || /결과/.test(s));
});
test("turn guide: dream 구동 + 배경 팔레트 주입 + angle 없음", () => {
  const g = buildCompanionTurnGuide({ level:"sprout", index:2, heroName:"루비", childName:"지은", theme:"family", dream:"친구를 많이 만들기", isFirstQuestion:false, isLastQuestion:false });
  assert.ok(g.includes("친구를 많이 만들기"), "dream");
  assert.ok(g.includes("거실") || g.includes("부엌") || g.includes("다락방"), "family 배경 팔레트");
});
test("length budget: base<1800, turn<800", () => {
  assert.ok(buildCompanionSystemBase("sprout").length < 1800);
  assert.ok(buildCompanionTurnGuide({level:"sprout",index:1,heroName:"루비",childName:"지은",theme:"adventure",dream:"",isFirstQuestion:false,isLastQuestion:false}).length < 800);
});
```
- [ ] **Step 2: Run → fail**
- [ ] **Step 3: Implement** — spec 계약대로:
  - `buildCompanionSystemBase`(static): 1인칭·아이이름·**say = consequence(직전 고른 것의 감각결과 1문장) + will(dream 향한 반응/욕구 1문장) + grounded-open(선택지 나열 금지·빈위임 금지 열린질문 1문장)** + **hints = 구체행동 2개(구어체·현재형·반스포일러)** + **출력은 `{say, hints, hintType}` JSON**. 설렘긴장(공포0)·메타금지 유지. **angle 관련 전부 제거.**
  - `buildCompanionTurnGuide`(dynamic): heroName·childName·**dream 주입**·**themeBackgrounds(theme) 팔레트 주입("이 장소들 안에서, 순간이동 금지")**·직전답 1개 강조(consequence용). isFirstQuestion=인사(옛날이야기 금지). stateLine/angle 파라미터 삭제.
- [ ] **Step 4: Run → pass** + typecheck
- [ ] **Step 5: Commit** `feat(companion): 단일콜 프롬프트 재작성 (say/hints 계약·dream·배경앵커·angle제거)`

---

### Task 3: story-questions 단일 structured 콜 + companionState 제거

**Files:** Modify `supabase/functions/story-questions/index.ts`.
**Interfaces:** Consumes Task2 프롬프트. 응답 companionNative면 `{question: say, hints: string[2], hintType}`.

- [ ] **Step 1: 배선** — companionNative 분기에서:
  - `deriveCompanionState`/`renderCompanionState` **import·호출(:28,:204) 제거**(companionState.ts 삭제는 Task5).
  - `buildCompanionTurnGuide` 호출을 신규 시그니처(dream: `memChar.dream ?? ""`, theme, angle/stateLine 없음)로.
  - **[SR-4] companionNative일 때만** OpenAI 요청에 `response_format: { type: "json_object" }` 추가.
  - 응답 파싱: `JSON.parse(content)` → `{say, hints, hintType}`. 검증 후 `question=say`. 응답 객체에 `hints`(2개), `hintType` 포함.
  - best-of 루프 유지하되 companionNative는 2 attempt(JSON 자기순응). 비-companion 경로 **무변경**.
- [ ] **Step 2: 방어** — JSON.parse 실패·hints≠2 시 재시도, 최종 실패면 hints 생략(프론트가 story-hints 폴백). say는 best-of.
- [ ] **Step 3: typecheck + npm test** — companionNative=false 경로 응답 `{question}` byte-동일 확인(walkthrough 보고서).
- [ ] **Step 4: Commit** `feat(companion): story-questions 단일 structured 콜 (say/hints 인라인) + companionState 배선 제거`

---

### Task 4: 검증기 say-형식 + hints 계약 (companion 분기)

**Files:** Modify `storyQuestionValidation.ts:304-326` (companion early-return **블록 안만**). Test: `storyQuestionValidation.test.ts`.

- [ ] **Step 1: 테스트** — 기존 companion 테스트 갱신(70/30 갈림길 제거) + 추가:
```ts
test("companion say: 열린질문 통과, '선택지 나열' 실패", () => {
  const ok = validateGeneratedStoryQuestion({ text:"지은아, 네가 문을 열어줘서 방이 환해졌어! 나 저 반짝이는 상자에 다가가고 싶어. 지은아, 우리 저 상자를 어떻게 열어볼까?", keywords:[], isFirstQuestion:false, isLastQuestion:false, phase:"C", companionNative:true, heroName:"루비" });
  assert.ok(ok.ok, ok.reasons.join());
  const menu = validateGeneratedStoryQuestion({ text:"지은아, 왼쪽으로 갈까 아니면 오른쪽으로 갈까?", keywords:[], isFirstQuestion:false, isLastQuestion:false, phase:"C", companionNative:true, heroName:"루비" });
  assert.ok(!menu.ok, "A할까 B할까 메뉴는 실패해야");
});
```
- [ ] **Step 2: Run → fail**
- [ ] **Step 3: Implement** — companion 분기: say = 1인칭·물음표1·"A할까 (아니면) B할까?" 이진 나열 검출 시 실패(`/(할까|갈까)[^?]*아니면[^?]*(할까|갈까)/` 등). 3인칭·발견형·메타 유지. **[SR-5] hints 검증은 story-questions 응답 파싱단계에서 "정확히 2개"만**(검증기 아님) — 검증기는 say만.
- [ ] **Step 4: pass + typecheck** (비-companion 블록 무변경 확인)
- [ ] **Step 5: Commit** `fix(companion): 검증기 say 열린질문 + 이진메뉴 거부`

---

### Task 5: companionState.ts 제거 + 정리

**Files:** Delete `supabase/functions/_shared/companionState.ts` + `.test.ts`. Verify no remaining imports.

- [ ] **Step 1:** `grep -rn "companionState\|deriveCompanionState\|renderCompanionState" supabase/functions/` → story-questions 외 소비처 0 확인(Task3에서 제거됨).
- [ ] **Step 2:** 파일 삭제 + `npm test`(삭제된 test 제외 통과) + `npm run typecheck`(orphan import 0).
- [ ] **Step 3: Commit** `chore(companion): deriveCompanionState 제거 (judge=순net 해로움)`

---

### Task 6: 프론트 인라인 hints 소비 (StoryStudio)

**Files:** Modify `src/pages/StoryStudio.tsx`.
**Interfaces:** Consumes story-questions 응답 `{question, hints?, hintType?}`.

- [ ] **Step 1: `prefetchBranchHints`에 `inlineHints?` 파라미터 추가** — `[SR-1]` 시작에 `if (Array.isArray(inlineHints) && inlineHints.length===2) { /* isBadHintChoiceString 필터 + hintType 세팅, fetch skip */ return; }` `[SR-5]` 필터 후 2개 미달이면 `DEFAULT_BRANCH_CHOICES` 폴백. `[SR-6]` hintType 없으면 "direction".
- [ ] **Step 2: 4 호출부(703·902·1017·1267)** 각각 `prefetchBranchHints(displayText, ctx)` → `prefetchBranchHints(displayText, ctx, data.hints)`(+hintType). 4곳 동일 패턴.
- [ ] **Step 3: dream 전달 확인** — `toEdgeCharacterPayload`가 dream 포함(bookTypes.ts) → story-questions가 `character.dream` 받음. 누락 시 payload에 추가.
- [ ] **Step 4: typecheck + npm test** — OFF(응답 hints 없음)면 인라인 미발동 → 기존 story-hints 경로 byte-동일 확인.
- [ ] **Step 5: Commit** `feat(companion): 프론트 인라인 hints 소비 (prefetchBranchHints inlineHints, 엄격가드+폴백)`

---

### Task 7: HomePage warmup 확인 (SR-7)

**Files:** Inspect `src/pages/HomePage.tsx:43`.

- [ ] **Step 1:** warmup 호출이 companion base를 warm하는지/childName 유무 확인. companion Q1 cold가 허용인지 or warmup에 companion 조건 추가할지 판단(비개발자 확인 or 허용 문서화).
- [ ] **Step 2:** 변경 필요시 최소 수정 + 테스트, 아니면 spec에 "Q1 cold 허용" 기록. Commit(변경 시).

---

### Task 8: A/B 재judge (post-deploy, 코드 아님)
배포 후 companion 프로브(on-fork: 매 턴 hints 1개 클릭 모사) N≥3 → dialogue-immersion-judge. **~5 넘어야 flag ON 후보.** 못 넘으면 v2(테마 beat 아크) 또는 프레이밍 재검토(ADR supersede).

## Self-Review
- 스펙 커버: 단일콜(T3)·프롬프트계약+dream+배경(T2)·배경const(T1)·검증(T4)·state제거(T5)·프론트(T6)·warmup(T7)·judge(T8). ✅
- design-reviewer 7 리스크 = Global Constraints + 각 태스크 [SR-n] 태그. ✅
- OFF/Strong byte-동일: T3·T4·T6 각 명시. 배경만(경험·인물 생성 유지=공동저자). ✅
