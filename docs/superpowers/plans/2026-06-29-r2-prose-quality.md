# R2 본편 산문 품질 개선 — 구현 플랜

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development 또는 executing-plans로 task별 구현. 체크박스(`- [ ]`)로 추적.

**Goal:** 본편 20p 산문의 telling-필러·튼튼 빈약·절정 미절제를 detect(validator)+prevent(few-shot)+fix(repair) 삼중 방어로 교정.

**Architecture:** 접근1(휴리스틱). lessonValidator 검출을 정규식으로 확대, pageWriter에 pageNumber 기반 휴리스틱 2검증 추가(시그니처 무변경), repair 프롬프트 강화, writingRulesBlock에 절제·anti-telling 가이드 추가. 모두 `generate-story-pages`가 import.

**Tech Stack:** Deno edge(TS), node:test(순수로직), gpt-4o(무변경), `gen_book.py` curl 하네스(A/B 실측).

## Global Constraints
- 모델 무변경: gpt-4o lock (절대룰 #2, prompt caching). 검출/프롬프트 텍스트만 변경.
- 보호디렉토리(`pipeline/`, `storybook/`) 변경 — 진단·영향분석 완료(spec) 하에만(#7).
- Sprout/Strong 양쪽 영향 검증(#5). 본편은 유료 구간(무료 미리보기 generate-preview-pages는 별개 함수 — 무영향).
- `checkAbstractEmotion` 반환 인터페이스 `{hasAbstractEmotion: boolean; detected: string[]; suggestion: string}` 유지(호출부 pageWriter `abstract.detected.length`).
- 테스트: `export PATH="/opt/homebrew/bin:$HOME/.nvm/versions/node/v24.14.1/bin:$PATH"; node --test` (vitest는 이 환경 hang).
- 배포 대상: `generate-story-pages` 1개(머지 후 사용자가).

## File Structure
- `_shared/pipeline/postProcessors/lessonValidator.ts` — telling 검출(정규식). 단일 책임 유지.
- `_shared/pipeline/postProcessors/lessonValidator.test.ts` — **신규** node:test.
- `_shared/pipeline/pageWriter.ts` — `countSentences` 헬퍼 export + `validateSinglePage` 휴리스틱 감점.
- `_shared/pipeline/pageWriter.test.ts` — **신규** node:test(countSentences + validatePages 채점).
- `generate-story-pages/index.ts` — repairSystem 강화(L233-237).
- `_shared/prompts/storybook/writingRulesBlock.ts` — 절제·anti-telling 가이드 추가(additive, 기존 few-shot 무삭제).

---

### Task 1: lessonValidator telling 검출 정규식화

**Files:**
- Modify: `supabase/functions/_shared/pipeline/postProcessors/lessonValidator.ts`
- Test: `supabase/functions/_shared/pipeline/postProcessors/lessonValidator.test.ts` (신규)

**Interfaces:**
- Produces: `checkAbstractEmotion(storyText: string): { hasAbstractEmotion: boolean; detected: string[]; suggestion: string }` (인터페이스 불변 — pageWriter 호출부 무수정).

- [ ] **Step 1: 실패 테스트 작성** (`lessonValidator.test.ts`)

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAbstractEmotion } from "./lessonValidator.ts";

test("검출: 감정명사+정도강조 (실측 필러)", () => {
  for (const s of ["희망이 가득했어요","기쁨이 넘쳤어요","긴장감이 감돌았어요",
                   "희망으로 가득 찼어요","설렘이 가득했어요","평온함이 가득했어요",
                   "두려움이 사라지고 즐거움이 넘쳤어요"]) {
    assert.ok(checkAbstractEmotion(s).detected.length > 0, `못 잡음: ${s}`);
  }
});

test("검출: 직접 감정 종결", () => {
  for (const s of ["루비는 행복했어요","마루는 슬펐어요","감동했어요"]) {
    assert.ok(checkAbstractEmotion(s).detected.length > 0, `못 잡음: ${s}`);
  }
});

test("비검출: 행동/감각 묘사(show)", () => {
  for (const s of ["발끝이 한 발 앞으로 나아갔어요","두 볼이 발그레 물들었어요",
                   "조약돌이 노래를 불렀어요","손바닥이 따뜻했어요"]) {
    assert.equal(checkAbstractEmotion(s).hasAbstractEmotion, false, `오검출: ${s}`);
  }
});

test("dedup + 인터페이스", () => {
  const r = checkAbstractEmotion("희망이 가득했어요. 또 희망이 가득했어요.");
  assert.ok(r.detected.length >= 1);
  assert.equal(typeof r.suggestion, "string");
  assert.equal(typeof r.hasAbstractEmotion, "boolean");
});
```

- [ ] **Step 2: 실패 확인**
Run: `node --test supabase/functions/_shared/pipeline/postProcessors/lessonValidator.test.ts`
Expected: FAIL (현 고정배열은 "긴장감이 감돌/희망으로 가득" 등 못 잡음).

- [ ] **Step 3: 정규식 구현** (`lessonValidator.ts` L9-38 교체)

```ts
// 추상 감정 telling 검출 — 정규식 family (Sprint 2.3 → R2 확대)
// 패턴1: 감정명사(+조사/접미) + 정도강조  예) "희망이 가득", "긴장감이 감돌"
// 패턴2: 직접 감정 종결          예) "행복했어요", "슬펐어요"
// 패턴3: 추상 마음 명사구         예) "따뜻한 마음", "평화로움"
const ABSTRACT_EMOTION_REGEXES: RegExp[] = [
  /(행복|사랑|기쁨|슬픔|감동|감격|희망|평온|평화|설렘|안도|즐거움|두려움|긴장|용기|벅참|그리움|외로움|어둠)(?:감|함)?(?:이|가|은|는|을|를|으로|로)?\s*(?:가득|넘쳤|넘실|감돌|솟아|우러|북받|피어났|차올랐|벅차|사라)/g,
  /(행복했|슬펐|기뻤|감동했|벅찼|설레었|뿌듯했|행복하|슬프)/g,
  /(따뜻한\s*마음|평화로움|행복감|충만함|감사함)/g,
];

export interface LessonCheckResult {
  hasAbstractEmotion: boolean;
  detected: string[];
  suggestion: string;
}

export function checkAbstractEmotion(storyText: string): LessonCheckResult {
  const found: string[] = [];
  for (const re of ABSTRACT_EMOTION_REGEXES) {
    const m = storyText.match(re);
    if (m) found.push(...m.map((s) => s.trim()));
  }
  const detected = [...new Set(found)];
  return {
    hasAbstractEmotion: detected.length > 0,
    detected,
    suggestion: detected.length > 0
      ? `추상 감정 표현 ${detected.length}개 검출: ${detected.join(", ")}. 행동/감각/신체로 변환 권장 (예: "희망이 가득했어요" → "발끝이 한 발 앞으로 나아갔어요").`
      : "",
  };
}
```

- [ ] **Step 4: 통과 확인**
Run: `node --test supabase/functions/_shared/pipeline/postProcessors/lessonValidator.test.ts`
Expected: PASS. (오검출 0 — "조약돌이 노래를 불렀어요"에 감정명사 없음.)
> 주의: 비검출 케이스가 깨지면 정규식이 과탐. 감정명사 리스트만 매칭하므로 "노래/보물" 등 일반명사는 안전.

- [ ] **Step 5: 커밋**
```bash
git add supabase/functions/_shared/pipeline/postProcessors/lessonValidator.ts supabase/functions/_shared/pipeline/postProcessors/lessonValidator.test.ts
git commit -m "feat(R2): lessonValidator telling 검출 정규식화+확대 (component 1)"
```

---

### Task 2: pageWriter 문장수 헬퍼 + 휴리스틱 감점

**Files:**
- Modify: `supabase/functions/_shared/pipeline/pageWriter.ts` (L86-125 validateSinglePage + export countSentences)
- Test: `supabase/functions/_shared/pipeline/pageWriter.test.ts` (신규)

**Interfaces:**
- Consumes: `checkAbstractEmotion`(Task 1).
- Produces: `countSentences(text: string): number` (export); `validatePages(pages, level)` 채점에 빈약/절제/telling-가중 반영.

- [ ] **Step 1: 실패 테스트 작성** (`pageWriter.test.ts`)

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { countSentences, validatePages } from "./pageWriter.ts";

test("countSentences: 종결부호 그룹 카운트", () => {
  assert.equal(countSentences("가요. 와요."), 2);
  assert.equal(countSentences("안녕!!"), 1);
  assert.equal(countSentences("한 문장이에요"), 1); // 종결부호 없어도 비면 1
  assert.equal(countSentences("   "), 0);
});

test("튼튼 빈약: 상승·시련(p5-14) 2문장 → 감점", () => {
  const r = validatePages([{ pageNumber: 9, storyText: "루비가 걸었어요. 빛이 났어요." }], "strong");
  const p = r.pages[0];
  assert.ok(p.issues.some((i) => i.includes("빈약")), `issues=${p.issues}`);
});

test("절정 절제: p16 과길이(7문장)+telling → 감점", () => {
  const long = "별이가 섰어요. 빛이 났어요. 바람이 불었어요. 새가 울었어요. 길이 보였어요. 발을 뗐어요. 희망이 가득했어요.";
  const r = validatePages([{ pageNumber: 16, storyText: long }], "strong");
  const p = r.pages[0];
  assert.ok(p.issues.some((i) => i.includes("절정")), `issues=${p.issues}`);
  assert.ok(p.qualityScore < 70, `score=${p.qualityScore}`);
});

test("telling 가중 -10: 추상감정 1개면 최소 10점 감점", () => {
  // quote/sound 등 다른 감점 배제 위해 strong + 충분 문장 + 대사 포함
  const txt = '"가자!" 루비가 외쳤어요. 둘은 손을 잡았어요. 함께 걸었어요. 희망이 가득했어요.';
  const r = validatePages([{ pageNumber: 6, storyText: txt }], "strong");
  // 추상감정 검출되면 issues에 표기
  assert.ok(r.pages[0].issues.some((i) => i.includes("추상 감정")));
});
```

- [ ] **Step 2: 실패 확인**
Run: `node --test supabase/functions/_shared/pipeline/pageWriter.test.ts`
Expected: FAIL (`countSentences` 미export, 빈약/절제 issues 없음).

- [ ] **Step 3: 구현** — `pageWriter.ts`

(3a) 파일 상단 import 아래에 헬퍼 추가:
```ts
/** 한국어 문장수 근사 — 종결부호 그룹 카운트(요./어./다.·!·?·…). 비어있지 않으면 최소 1. */
export function countSentences(text: string): number {
  const t = text.trim();
  if (!t) return 0;
  const m = t.match(/[.!?…]+/g);
  return m ? m.length : 1;
}
```

(3b) `validateSinglePage` 점수 블록(L100-105) 교체:
```ts
  const sentenceCount = countSentences(storyText);

  let score = 100;
  if (!quotes.hasQuote) score -= 15;
  if (soundCheck.count === 0 && level === 'sprout') score -= 20;
  if (sensory.isOnlyVisual) score -= 15;
  if (hookNeeded && !hookCheck.hasHook) score -= 10;
  if (abstract.detected.length > 0) score -= abstract.detected.length * 10; // -5→-10 (R2)

  // R2 휴리스틱(페이지번호 기반, STORY_ACT: 상승·시련 p5-14 / 절정 p15-17)
  if (level === 'strong' && pageNumber >= 5 && pageNumber <= 14 && sentenceCount < 3) {
    score -= 15; // 튼튼 깊은 장면 빈약
  }
  if (pageNumber >= 15 && pageNumber <= 17) {
    if (sentenceCount > 6) score -= 12;            // 절정 과길이
    if (abstract.detected.length > 0) score -= 10; // 절정 telling은 더 무겁게
  }
```

(3c) issues 블록(L107-112) 끝에 추가:
```ts
  if (level === 'strong' && pageNumber >= 5 && pageNumber <= 14 && sentenceCount < 3) {
    issues.push('튼튼 깊은 장면 빈약(문장<3)');
  }
  if (pageNumber >= 15 && pageNumber <= 17 && sentenceCount > 6) {
    issues.push('절정 과길이(문장>6)');
  }
  if (pageNumber >= 15 && pageNumber <= 17 && abstract.detected.length > 0) {
    issues.push('절정 추상감정(절제 필요)');
  }
```

- [ ] **Step 4: 통과 확인**
Run: `node --test supabase/functions/_shared/pipeline/pageWriter.test.ts` → PASS
Run: `node --test` (전체) → 기존 회귀 0.

- [ ] **Step 5: 커밋**
```bash
git add supabase/functions/_shared/pipeline/pageWriter.ts supabase/functions/_shared/pipeline/pageWriter.test.ts
git commit -m "feat(R2): pageWriter 문장수 헬퍼+빈약/절제 휴리스틱+telling 가중 (component 2)"
```

---

### Task 3: repair 프롬프트 강화

**Files:**
- Modify: `supabase/functions/generate-story-pages/index.ts` (L230-237 repairSystem)

**Interfaces:**
- Consumes: `targets` 배열(각 `{pageNumber, storyText}`)은 L228에서 이미 생성됨.

- [ ] **Step 1: 구현** — `if (targets.length > 0) {` 블록 안, repairSystem 정의(L233-237)를 교체:

```ts
        const climaxTargets = targets.filter((t) => t.pageNumber >= 15 && t.pageNumber <= 17);
        const repairSystem =
          `당신은 한국 그림책 편집자입니다. 아래 페이지들만 각 "문제"를 해결하도록 다시 써주세요. ` +
          `다른 페이지·캐릭터·줄거리·연속성은 그대로 두고, 해당 페이지의 storyText만 ${storyLevel} 규칙에 맞춰 명작 수준으로 고쳐주세요. ` +
          `아이 답변을 그대로 복사하지 말고, 의성어/감각/대사/페이지 끝 hook을 자연스럽게 살리세요. ` +
          `\n중요 규칙:\n` +
          `- 추상 감정 서술 금지: "희망이 가득했어요/기쁨이 넘쳤어요/평온함이 가득" 같은 표현 대신 행동·신체·감각으로 (예: "발끝이 한 발 앞으로 나아갔어요").\n` +
          (storyLevel === "strong"
            ? `- 깊은 장면(상승·시련)은 빈약하지 않게 최소 4문장 이상, 풍부하게.\n`
            : "") +
          (climaxTargets.length > 0
            ? `- 절정 페이지(${climaxTargets.map((t) => t.pageNumber).join(", ")})는 짧고 강렬하게(6문장 이내). 감정을 말로 설명하지 말고 행동·이미지로 — 그림이 끌게.\n`
            : "") +
          `JSON만 출력: {"pages":[{"pageNumber":N,"storyText":"..."}]}`;
```

- [ ] **Step 2: 타입체크(가능 시) + 빌드 영향 확인**
Run: `node --test` (전체 통과 — 이 변경은 순수로직 테스트엔 무영향, 회귀 0 확인용)
> deno 타입체크는 배포 시. 문자열 변경이라 리스크 낮음.

- [ ] **Step 3: 커밋**
```bash
git add supabase/functions/generate-story-pages/index.ts
git commit -m "feat(R2): repair 프롬프트 강화 — 추상감정 금지+절정 절제+튼튼 분량 (component 3)"
```

---

### Task 4: writingRulesBlock 절제·anti-telling 가이드 (additive)

**Files:**
- Modify: `supabase/functions/_shared/prompts/storybook/writingRulesBlock.ts`

**근거:** 기존 few-shot/길이 규칙(5-7문장)은 보존(byte 회귀 방지). **삭제 없이 가이드 라인만 추가** — 절정 절제 지시가 현재 *전무*하고, telling 금지가 "절대 금지"에 약하게만 있음.

- [ ] **Step 1: 구현** — Sprout 블록 "절대 금지"(L143-150)의 `- 교훈 직접 ...` 다음 줄에 추가:

```ts
- 추상 감정 요약 문장 금지 ("희망이 가득했어요", "기쁨이 넘쳤어요" 류 → 행동·신체·감각으로 보여주기)
- 절정·결정 장면은 길게 늘이지 말 것 — 짧고 강렬하게, 감정은 그림이 끌게(글 절제)
```

- [ ] **Step 2: 구현** — Strong 블록 "도덕적/철학적 깊이"(L188-190) 다음에 동일 취지 추가. `### 도덕적/철학적 깊이` 블록 끝(`- 직접 교훈 X, 자연스러운 깨달음 OK` 줄) 다음에:

```ts

### 절제 & show-don't-tell (R2)
- 추상 감정 요약 금지: "희망이 가득했어요/기쁨이 넘쳤어요/평온함이 가득" → 행동·신체·풍경으로 보여주기.
- 절정(클라이맥스) 페이지는 분량을 늘이지 말 것 — 짧고 강렬하게(과한 설명 X). 감정의 정점은 글이 아니라 그림·여백이 끌게.
- 단, 상승·시련의 깊은 장면은 빈약하지 않게 풍부히(최소 4문장 이상).
```

- [ ] **Step 3: 확인** — `node --test` 전체 PASS(회귀 0). 텍스트 추가라 로직 무영향.

- [ ] **Step 4: 커밋**
```bash
git add supabase/functions/_shared/prompts/storybook/writingRulesBlock.ts
git commit -m "feat(R2): writingRulesBlock 절제·anti-telling 가이드 추가 (component 4)"
```

---

### Task 5: A/B 실측 검증 (배포 후)

**Files:** 없음(검증). 배포는 사용자.

- [ ] **Step 1: reviewer 게이트** — 전체 브랜치 검수(근본원인·호출부·Sprout/Strong·절대룰·테스트).
- [ ] **Step 2: 사용자에게 배포 안내**
```bash
git checkout main && git merge feat/r2-prose-quality
supabase functions deploy generate-story-pages
```
- [ ] **Step 3: A/B 실측** (`scratchpad/gen_book.py`)
```bash
python3 .../scratchpad/gen_book.py sprout adventure
python3 .../scratchpad/gen_book.py strong magic
```
- [ ] **Step 4: 성공 기준 판정**
  - telling-필러 구문/책: 목표 **0-2개**(현 ~10).
  - 튼튼 평균 문장수/페이지: **≥4**(현 ~2).
  - 절정 p15-17: 중반(p5-14)보다 짧거나 비슷.
  - 미달 시 → 단일변수 후속(감점 수치/few-shot 강도 조정) 후 재측정.

---

## Self-Review

**Spec 커버리지:** (a)telling=Task1+2(가중)+3+4 / (c)튼튼빈약=Task2(빈약감점)+3+4 / (b)절정절제=Task2(절제감점)+3+4. (d)하드바닥·(e)발명통제=범위 밖(spec 명시). ✓
**Placeholder:** 없음(모든 step에 실제 코드/명령). ✓
**타입 일관성:** `checkAbstractEmotion` 반환 인터페이스 불변, `countSentences` Task2 정의·사용 일치, `validatePages` 시그니처 불변. ✓
**리스크:** 감점 강화로 repair 대상↑(비용 bounded). 정규식 과탐 → Task1 비검출 테스트로 가드. 보호디렉토리 additive only.
