# 힌트 엔진 + 테마 정합 + 질문 형식 로테이션 (hint-theme-v2) 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`).

**Goal:** 힌트만 눌러도 테마 유지·질문↔힌트 형식 일치·완결 문장·형식 다양·책 생성 정상인 대화 엔진.

**Architecture:** 공유 순수 taxonomy(`questionForms.ts`)가 힌트 형식 가이드·질문 형식 로테이션·형식별 답/폴백을 구동. `themePalette.ts`가 6테마 소재로 드리프트 차단. 전부 `DIALOGUE_ENRICHMENT` flag 뒤(OFF byte-동일). 기존 binary hintType·폴백은 유지(대체 X).

**Tech Stack:** Deno edge, OpenAI gpt-4o, node:test(순수 로직), React(힌트 버튼).

**Spec:** [`../specs/2026-07-02-hint-theme-questionform-redesign-design.md`](../specs/2026-07-02-hint-theme-questionform-redesign-design.md)

## Global Constraints
- **실제 6테마**: `adventure, family, friendship, growth, magic, nature` (mystery 없음).
- **flag OFF = v1 byte-동일**: 신규 주입 enrichmentBlock 패턴, clip cap은 인자로(OFF=9/13).
- **binary hintType 유지**: `guessHintTypeFromTarget`/`fallbackPair`/프론트 `branchHintType` 안 깸. `classifyQuestionForm`은 **추가**(프롬프트 형식 가이드).
- **캐싱(#2)**: 주입 user role, 정적 base 무수정. **양 레벨(#5)·양쪽 배포(#3)**.
- **공동저자**: 테마 가드는 생성에만 — 아이 직접입력 판타지는 수용.
- **C4 무회귀**: form 로테이션이 도입어 로테이션 흡수 시 표면질문 0 유지(프로브 게이트).
- 브랜치 `feat/hint-theme-v2`. main 직접 커밋/머지/배포 금지. `npm test`+`npm run typecheck` 그린.

---

### Task 1: stripCharacterName 단어경계 수정 ("꿈꾸는 야" 버그)

**Files:** Modify `supabase/functions/_shared/hintSanitizer.ts`; Test `supabase/functions/_shared/hintSanitizer.test.ts`(기존)

**Interfaces:** Produces: `stripCharacterName(hint, name)` — 이름이 **단어 내부**면 제거 안 함.

- [ ] **Step 1: 실패 테스트 추가** (기존 hintSanitizer.test.ts에)
```ts
test("stripCharacterName: 이름이 단어 내부면 제거 안 함 (별이야→별이야)", () => {
  assert.equal(stripCharacterName("꿈꾸는 별이야", "별이"), "꿈꾸는 별이야");
  assert.equal(stripCharacterName("반짝이는 별이야", "별이"), "반짝이는 별이야");
});
test("stripCharacterName: 이름+조사/경계는 여전히 제거", () => {
  assert.equal(stripCharacterName("별이가 갔어", "별이"), "갔어");
  assert.equal(stripCharacterName("별이는 웃었어", "별이"), "웃었어");
});
```
- [ ] **Step 2: 실패 확인** `node --test supabase/functions/_shared/hintSanitizer.test.ts` → "별이야" 케이스 FAIL("꿈꾸는 야").
- [ ] **Step 3: 정규식에 Hangul 미행 lookahead 추가**
`hintSanitizer.ts:16` 교체:
```ts
  const pattern = new RegExp(`${escapeRegExp(n)}(${JOSA})?(?![가-힣])`, "g");
```
(이름+선택 조사 뒤에 한글 음절이 **오지 않을 때만** 제거 → "별이야"의 "별이"는 뒤가 "야"(한글)라 미제거.)
- [ ] **Step 4: 통과 확인** `node --test .../hintSanitizer.test.ts` → PASS (기존 + 신규).
- [ ] **Step 5: Commit** `git commit -m "fix(hints): stripCharacterName 단어경계 — 단어 내부 이름 미제거 (꿈꾸는 야 버그)"`

---

### Task 2: clipHint cap 인자화 (완결 문장 허용 + OFF byte-동일)

**Files:** Modify `supabase/functions/_shared/hintFormatting.ts`; Test `hintFormatting.test.ts`(기존)

**Interfaces:** Produces: `clipHint(s, isSprout, capOverride?)` — capOverride 있으면 그 값, 없으면 기존 `MAX_HINT_LEN`(9/13). 하위호환.

- [ ] **Step 1: 실패 테스트 추가**
```ts
test("clipHint: capOverride로 상한 완화(완결 문장 보존)", () => {
  // "반짝이는 열쇠를 발견했어" 가시 11자: 기본(9)은 자름, cap 22면 보존
  assert.equal(clipHint("반짝이는 열쇠를 발견했어", true, 22), "반짝이는 열쇠를 발견했어");
});
test("clipHint: capOverride 없으면 기존 동작(9/13)", () => {
  assert.equal(clipHint("반짝이는 열쇠를 발견했어", true), "반짝이는 열쇠를"); // 기존 어절경계
});
```
- [ ] **Step 2: 실패 확인** → capOverride 인자 미지원 FAIL.
- [ ] **Step 3: 시그니처에 capOverride 추가** `hintFormatting.ts:21-22`:
```ts
export function clipHint(s: string, isSprout: boolean, capOverride?: number): string {
  const max = capOverride ?? (isSprout ? MAX_HINT_LEN.sprout : MAX_HINT_LEN.strong);
```
(나머지 로직 동일.)
- [ ] **Step 4: 통과 확인** `node --test .../hintFormatting.test.ts` → PASS(기존 전부 + 신규, 기존은 capOverride 없이 호출하므로 무변경).
- [ ] **Step 5: Commit** `git commit -m "feat(hints): clipHint cap 인자화 (완결 문장 허용, 기본값 하위호환)"`

---

### Task 3: `themePalette.ts` — 6테마 소재 + 앵커 가이드

**Files:** Create `supabase/functions/_shared/themePalette.ts`; Test `supabase/functions/_shared/themePalette.test.ts`

**Interfaces:** Produces:
- `THEME_PALETTE: Record<string, {소재: string[]; fantasy: 'none'|'light'|'full'}>`
- `buildThemeAnchorGuide(theme: string, level: 'sprout'|'strong'): string`

- [ ] **Step 1: 실패 테스트**
```ts
import { test } from "node:test"; import assert from "node:assert/strict";
import { THEME_PALETTE, buildThemeAnchorGuide } from "./themePalette.ts";

test("6 실제 테마 존재, mystery 없음", () => {
  for (const t of ["adventure","family","friendship","growth","magic","nature"]) assert.ok(THEME_PALETTE[t], t);
  assert.equal(THEME_PALETTE["mystery"], undefined);
});
test("none 테마는 판타지 도입 금지 문구", () => {
  const g = buildThemeAnchorGuide("family", "sprout");
  assert.match(g, /가족/); assert.match(g, /도입하지 마|판타지/);
});
test("full 테마(magic)는 판타지 허용", () => {
  assert.equal(THEME_PALETTE["magic"].fantasy, "full");
});
test("알 수 없는 테마는 안전 폴백(빈 가이드 아님/throw 안 함)", () => {
  assert.equal(typeof buildThemeAnchorGuide("unknown", "sprout"), "string");
});
```
- [ ] **Step 2: 실패 확인** → 모듈 없음 FAIL.
- [ ] **Step 3: 구현**
```ts
export type FantasyPolicy = "none" | "light" | "full";
export const THEME_PALETTE: Record<string, { 소재: string[]; fantasy: FantasyPolicy; 한글: string }> = {
  family:     { 한글: "가족", fantasy: "none",  소재: ["도시락·소풍","연날리기","숨바꼭질","가족사진","할머니 요리","잃어버린 강아지 찾기","생일"] },
  friendship: { 한글: "우정", fantasy: "none",  소재: ["새 친구 사귀기","다툼과 화해","나눠먹기","비밀 지키기","함께 놀기","오해 풀기"] },
  growth:     { 한글: "성장", fantasy: "light", 소재: ["첫 심부름","무서움 극복","새것 배우기","실수 후 다시 도전","혼자 해내기","용기"] },
  adventure:  { 한글: "모험", fantasy: "light", 소재: ["보물찾기","미지의 장소 탐험","길 떠나기","지도 따라가기","도전"] },
  magic:      { 한글: "마법", fantasy: "full",  소재: ["마법","요정","마법학교","주문","변신","마법생물"] },
  nature:     { 한글: "자연", fantasy: "light", 소재: ["동물 친구","숲·바다·계절","식물 기르기","날씨","곤충","자연 탐험"] },
};

export function buildThemeAnchorGuide(theme: string, _level: "sprout" | "strong"): string {
  const p = THEME_PALETTE[theme] ?? THEME_PALETTE["adventure"];
  const fantasyRule =
    p.fantasy === "none"
      ? "❗마법·요정·인어·주문 같은 판타지 요소를 **새로 도입하지 마라**. 신기함은 현실 속 상상(강아지가 웃는 것 같았어)으로만."
      : p.fantasy === "light"
        ? "판타지 요소는 살짝 양념만 — 이야기를 **장악하면 실패**. 테마 소재가 주인공."
        : "판타지 요소를 자유롭게 써도 좋아.";
  return `[이야기 세계 = ${p.한글}]
- 사건·소재는 다음에서 나온다: ${p.소재.join(" / ")}
- **${p.한글}가 이야기의 주인공** — 배경으로만 쓰고 딴 세계로 넘어가지 마라.
- ${fantasyRule}
- (단, **아이가 직접 낸 답**은 판타지여도 존중해 이어간다 — 새로 지어내지만 마라.)`;
}
```
- [ ] **Step 4: 통과 확인** `node --test .../themePalette.test.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(dialogue): themePalette 6테마 소재+판타지정책 앵커 가이드"`

---

### Task 4: `questionForms.ts` — taxonomy + classify + formToBinary

**Files:** Create `supabase/functions/_shared/questionForms.ts`; Test `supabase/functions/_shared/questionForms.test.ts`

**Interfaces:** Produces:
- `QUESTION_FORMS` (11 형식), `type FormId`
- `classifyQuestionForm(questionText: string): FormId`
- `formToBinaryHintType(id: FormId): 'direction'|'answer'`

- [ ] **Step 1: 실패 테스트**
```ts
import { test } from "node:test"; import assert from "node:assert/strict";
import { classifyQuestionForm, formToBinaryHintType, QUESTION_FORMS } from "./questionForms.ts";

test("사건형 분류", () => assert.equal(classifyQuestionForm("무슨 일이 벌어졌을까?"), "event"));
test("장소형 분류", () => assert.equal(classifyQuestionForm("그곳은 어디였을까?"), "place"));
test("발견형 분류", () => assert.equal(classifyQuestionForm("무엇을 발견했을까?"), "thing"));
test("말형 분류", () => assert.equal(classifyQuestionForm("뭐라고 말했을까?"), "speech"));
test("선택형(어디로 갈까)은 choice(=direction)", () => {
  assert.equal(classifyQuestionForm("어디로 갈까?"), "choice");
  assert.equal(formToBinaryHintType("choice"), "direction");
});
test("발견형은 binary answer", () => assert.equal(formToBinaryHintType("thing"), "answer"));
test("미매칭은 event 폴백", () => assert.equal(classifyQuestionForm("음..."), "event"));
test("모든 form에 폴백문장·템플릿 존재", () => {
  for (const f of QUESTION_FORMS) { assert.ok(f.hintTemplate); assert.ok(f.fallback); }
});
```
- [ ] **Step 2: 실패 확인** → 모듈 없음 FAIL.
- [ ] **Step 3: 구현** (분류는 **우선순위 순서**로 첫 매칭; choice가 reason보다 먼저)
```ts
export type FormId = "place"|"person"|"thing"|"event"|"sense"|"speech"|"action"|"choice"|"thought"|"reason"|"imagine";
type Level = "sprout" | "strong";
interface QForm { id: FormId; label: string; classify: RegExp; levels: Level[]; binary: "direction"|"answer"; hintTemplate: string; fallback: Partial<Record<Level, [string,string]>>; }

// 우선순위 순서 (앞이 먼저 매칭)
export const QUESTION_FORMS: QForm[] = [
  { id:"choice",  label:"선택·갈림", classify:/어디로\s*갈|뭘\s*할|무엇을\s*할|어떻게\s*할까|할까|할래|갈까/, levels:["sprout","strong"], binary:"direction",
    hintTemplate:'"~해봐" / "~로 가봐" (다음 행동 제안)', fallback:{sprout:["숲 쪽으로 가봐","친구를 불러봐"], strong:["먼저 주변을 살펴봐","도움을 요청해봐"]} },
  { id:"imagine", label:"상상·가정", classify:/만약|라면/, levels:["strong"], binary:"direction",
    hintTemplate:'"~했을 거야" (가정)', fallback:{strong:["다른 길로 갔을 거야","도움을 청했을 거야"]} },
  { id:"speech",  label:"말·대사", classify:/무슨\s*말|뭐라고|어떤\s*말/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"\'~\'라고 말했어" (한 말을 따옴표로)', fallback:{sprout:["'같이 가자'라고 말했어","'고마워'라고 말했어"], strong:["'내가 도와줄게'라고 말했어","'미안해'라고 말했어"]} },
  { id:"thought", label:"마음·생각", classify:/무슨\s*생각|어떤\s*마음|어떤\s*생각/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"~라고 생각했어" (아껴 씀)', fallback:{sprout:["엄마가 보고 싶다고 생각했어","참 신기하다고 생각했어"], strong:["꼭 해내고 싶다고 생각했어","친구가 걱정된다고 생각했어"]} },
  { id:"sense",   label:"감각", classify:/어떤\s*(소리|냄새|느낌|맛)|무슨\s*소리/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"~가 들렸어/났어" (감각)', fallback:{sprout:["졸졸 물소리가 들렸어","달콤한 냄새가 났어"], strong:["멀리서 종소리가 울렸어","풀잎 냄새가 퍼졌어"]} },
  { id:"place",   label:"장소", classify:/어디(였|로|에서|야|일)|어느\s*곳/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"~였어" / "~로 갔어" (장소)', fallback:{sprout:["깊은 숲속이었어","작은 오두막이었어"], strong:["안개 낀 골짜기였어","반짝이는 호숫가였어"]} },
  { id:"person",  label:"인물", classify:/누구|누가/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"~였어" (누구인지)', fallback:{sprout:["작은 토끼였어","마음씨 착한 친구였어"], strong:["길 잃은 여행자였어","오래된 친구였어"]} },
  { id:"thing",   label:"사물·발견", classify:/무엇을?\s*(발견|찾|봤|주웠|들|가졌)|뭐가\s*(있|숨)|무엇이\s*있/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"~를 발견했어" (발견한 것)', fallback:{sprout:["반짝이는 조약돌을 발견했어","작은 열쇠를 발견했어"], strong:["낡은 지도를 발견했어","빛나는 유리병을 발견했어"]} },
  { id:"action",  label:"행동", classify:/어떻게\s*했|무엇을\s*했|어떤\s*행동|어떻게\s*반응/, levels:["sprout","strong"], binary:"answer",
    hintTemplate:'"~했어" (한 행동)', fallback:{sprout:["살금살금 다가갔어","꼭 안아줬어"], strong:["용기 내어 손을 내밀었어","조용히 뒤를 따라갔어"]} },
  { id:"reason",  label:"이유·방법", classify:/왜|어떻게/, levels:["strong"], binary:"answer",
    hintTemplate:'"~때문이야" / "~하면 돼"', fallback:{strong:["친구가 슬퍼 보였기 때문이야","조심조심 다가가면 돼"]} },
  { id:"event",   label:"사건", classify:/.*/, levels:["sprout","strong"], binary:"answer", // 최후 폴백(항상 매칭)
    hintTemplate:'"~한 일이 생겼어/일어났어" (벌어진 사건)', fallback:{sprout:["갑자기 바람이 불었어","작은 새가 날아왔어"], strong:["갑자기 다리가 흔들렸어","멀리서 소리가 울렸어"]} },
];

export function classifyQuestionForm(questionText: string): FormId {
  const t = String(questionText || "");
  for (const f of QUESTION_FORMS) if (f.classify.test(t)) return f.id;
  return "event";
}
export function formToBinaryHintType(id: FormId): "direction" | "answer" {
  return QUESTION_FORMS.find((f) => f.id === id)?.binary ?? "answer";
}
```
- [ ] **Step 4: 통과 확인** `node --test .../questionForms.test.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(dialogue): questionForms taxonomy + classify + formToBinary"`

---

### Task 5: `pickNextQuestionForm` (phase 인지 + 직전2 회피) + 폴백/템플릿 export

**Files:** Modify `questionForms.ts`; Test `questionForms.test.ts`(추가)

**Interfaces:** Produces:
- `pickNextQuestionForm(phase, level, recentForms: FormId[]): FormId`
- `formFallback(id, level): [string,string]`, `formHintTemplate(id): string`, `formLabel(id): string`

- [ ] **Step 1: 실패 테스트**
```ts
import { pickNextQuestionForm, formFallback } from "./questionForms.ts";
test("직전 2턴 형식은 회피", () => {
  const f = pickNextQuestionForm("C", "strong", ["thing","event"]);
  assert.ok(!["thing","event"].includes(f));
});
test("phase A/B는 감각·장소·인물 계열", () => {
  const f = pickNextQuestionForm("A", "sprout", []);
  assert.ok(["sense","place","person","thing"].includes(f));
});
test("sprout엔 strong전용(reason/imagine) 안 나옴", () => {
  for (let i=0;i<20;i++){ const f = pickNextQuestionForm("D","sprout",[]); assert.ok(!["reason","imagine"].includes(f)); }
});
test("formFallback 레벨별 2개", () => { const [a,b]=formFallback("thing","sprout"); assert.ok(a&&b); });
```
- [ ] **Step 2: 실패 확인** → export 없음 FAIL.
- [ ] **Step 3: 구현** (결정론: phase 선호목록에서 직전2 제외 첫 항목; 없으면 레벨허용 전체에서 직전1 제외)
```ts
const PHASE_PREF: Record<string, FormId[]> = {
  A: ["sense","place","person","thing"],
  B: ["sense","person","thing","place"],
  C: ["thing","event","sense","choice"],
  D: ["event","choice","action","imagine"],
  E: ["action","choice","speech","reason"],
  F: ["action","speech","choice","thought"],
};
function allowed(level: Level): FormId[] { return QUESTION_FORMS.filter(f => f.levels.includes(level)).map(f => f.id); }

export function pickNextQuestionForm(phase: string, level: Level, recentForms: FormId[]): FormId {
  const recent = new Set(recentForms.slice(-2));
  const allow = new Set(allowed(level));
  const pref = (PHASE_PREF[phase] ?? PHASE_PREF["C"]).filter(f => allow.has(f));
  const fresh = pref.find(f => !recent.has(f));
  if (fresh) return fresh;
  // 선호가 다 최근이면 레벨허용 전체에서 직전1만 회피
  const last = recentForms[recentForms.length - 1];
  const any = allowed(level).find(f => f !== last && (PHASE_PREF[phase] ?? []).includes(f))
    ?? allowed(level).find(f => f !== last) ?? pref[0] ?? "event";
  return any;
}
export function formFallback(id: FormId, level: Level): [string, string] {
  const f = QUESTION_FORMS.find(x => x.id === id);
  return (f?.fallback[level] ?? f?.fallback["sprout"] ?? ["그때 무언가 나타났어","작은 일이 생겼어"]) as [string,string];
}
export function formHintTemplate(id: FormId): string { return QUESTION_FORMS.find(f=>f.id===id)?.hintTemplate ?? ""; }
export function formLabel(id: FormId): string { return QUESTION_FORMS.find(f=>f.id===id)?.label ?? ""; }
```
- [ ] **Step 4: 통과 확인** `node --test .../questionForms.test.ts` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(dialogue): pickNextQuestionForm(phase인지·직전2회피) + form 폴백/템플릿"`

---

### Task 6: 질문 형식 로테이션 가이드 + 도입어룰 흡수 (`questions.ts`)

**Files:** Modify `supabase/functions/_shared/prompts/questions.ts`; Test `questions.formrotation.test.ts`

**Interfaces:** Consumes: `formLabel`, `formHintTemplate`(Task5), `QuestionPromptContext.enrichment`(기존). Produces: form 로테이션 가이드가 프롬프트에 주입되고, enrichment ON 시 `getQuestionPatternRules` 미주입.

- [ ] **Step 1: 실패 테스트** (buildQuestionSystemPrompt 출력에 form 지정 포함 + enrichment ON 시 도입어룰 흡수)
```ts
import { buildQuestionSystemPrompt } from "./questions.ts";
const base = { character:{name:"별이"}, level:"strong", theme:"family", currentQuestionNumber:5, totalQuestions:15, currentPhase:"C", previousAnswers:[{question:"어디로 갈까?",answer:"숲으로 갔어"}], isFirstQuestion:false, isLastQuestion:false };
test("enrichment ON: 질문 형식 지정 문구 포함", () => {
  const p = buildQuestionSystemPrompt({ ...base, enrichment:true } as any);
  assert.match(p, /이번 질문(은|은 )?.*형식|질문 형식/);
});
test("enrichment ON: 기존 도입어 로테이션룰 미포함(흡수)", () => {
  const p = buildQuestionSystemPrompt({ ...base, enrichment:true } as any);
  assert.doesNotMatch(p, /질문 도입어 다양화 규칙/);
});
test("enrichment OFF: 기존 도입어룰 유지(byte-동일 방향)", () => {
  const p = buildQuestionSystemPrompt({ ...base, enrichment:false } as any);
  assert.match(p, /질문 도입어 다양화 규칙/);
});
```
- [ ] **Step 2: 실패 확인** `node --test .../questions.formrotation.test.ts` → FAIL.
- [ ] **Step 3: 구현**
  - import 추가: `import { pickNextQuestionForm, classifyQuestionForm, formLabel, formHintTemplate, type FormId } from "../questionForms.ts";` (경로 확인: questions.ts는 `_shared/prompts/`이므로 `../questionForms.ts`).
  - `buildQuestionSystemPrompt` 내 `questionPattern`(:668) 계산부를 enrichment 분기로:
```ts
  const recentForms = (previousAnswers ?? []).map((a) => classifyQuestionForm(String(a?.question ?? "")));
  const nextForm = pickNextQuestionForm(currentPhase, level, recentForms);
  const formRotationGuide = `**이번 질문 형식: ${formLabel(nextForm)}** — 이 형식으로 물어라 (힌트 답 예: ${formHintTemplate(nextForm)}). 직전 질문과 다른 형식으로.`;
  // enrichment ON이면 form 로테이션이 도입어 로테이션을 흡수(중복 제거)
  const questionPattern = context.enrichment ? formRotationGuide : getQuestionPatternRules(level);
```
  (기존 `questionPattern`이 조립되는 위치는 그대로 — 변수 내용만 분기. `getQuestionPatternRules`는 OFF 경로에서 계속 사용.)
- [ ] **Step 4: 통과 확인** `node --test .../questions.formrotation.test.ts` + `npm test`(기존 회귀 0) → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat(dialogue): 질문 형식 로테이션 가이드 + enrichment 시 도입어룰 흡수 (#1)"`

---

### Task 7: story-questions 배선 (테마 앵커 주입, flag 뒤)

**Files:** Modify `supabase/functions/story-questions/index.ts`

**Interfaces:** Consumes: `buildThemeAnchorGuide`(Task3). (form 로테이션은 Task6가 buildQuestionSystemPrompt 내부에서 처리 → 여기선 테마 앵커만 추가.)

- [ ] **Step 1: import 추가**
```ts
import { buildThemeAnchorGuide } from "../_shared/themePalette.ts";
```
- [ ] **Step 2: enrichmentBlock에 테마 앵커 추가** (`index.ts:167-169` 교체)
```ts
    const enrichmentBlock = enrichment
      ? `${buildThemeAnchorGuide(storyTheme || "adventure", storyLevel)}\n\n${renderRecentAnswersForPrompt(previousAnswers, storyLevel)}\n\n${buildRecallCausalityGuide(storyLevel)}\n\n${buildNarrativeQualityGuide(storyLevel, { isLastQuestion })}\n\n`
      : "";
```
- [ ] **Step 3: typecheck** `npm run typecheck` → 0 (frontend 무관, edge 파일이나 import 정합 확인).
- [ ] **Step 4: 로컬 확인(선택)** flag OFF면 enrichmentBlock에 테마 앵커 미포함(byte-동일), ON이면 "[이야기 세계 = 가족]" 포함.
- [ ] **Step 5: Commit** `git commit -m "feat(dialogue): story-questions 테마 앵커 주입 (flag 뒤)"`

---

### Task 8: story-hints 배선 (테마 앵커 + 형식 정합 힌트 + cap + form 폴백, flag 뒤)

**Files:** Modify `supabase/functions/story-hints/index.ts`

**Interfaces:** Consumes: `buildThemeAnchorGuide`(T3), `classifyQuestionForm`/`formHintTemplate`/`formFallback`(T4·5), `clipHint(...,cap)`(T2).

- [ ] **Step 1: import 추가**
```ts
import { buildThemeAnchorGuide } from "../_shared/themePalette.ts";
import { classifyQuestionForm, formHintTemplate, formFallback } from "../_shared/questionForms.ts";
```
- [ ] **Step 2: 형식 분류 + 프롬프트 형식 가이드** (`cleanQuestion` 계산 후, systemPrompt 조립 전)
```ts
    const qForm = classifyQuestionForm(cleanQuestion);
    const formGuide = enrichment
      ? `\n## 이번 질문 형식: ${formHintTemplate(qForm)}\n힌트 2개를 **이 형식의 완결 문장**으로. 명사 조각(예 "포도야") 금지 — "포도가 나타났어"처럼 완결. 서로 다른 방향, 온-테마.`
      : "";
```
  (`enrichment = isDialogueEnrichmentEnabled()`는 이미 story-hints에 있음 — 확인 후 재사용.)
- [ ] **Step 3: combinedUserContent에 테마 앵커 + formGuide 주입** (기존 enrichmentBlock 패턴에 추가)
```ts
    const enrichmentBlock = enrichment
      ? `${buildThemeAnchorGuide(storyTheme || "adventure", storyLevel)}\n\n${buildRecallCausalityGuide(storyLevel)}\n\n${buildHintAlignmentGuide(storyLevel)}\n\n`
      : "";
    const combinedUserContent = `${storyMemoryBlock}\n\n${enrichmentBlock}${creativeHintGuide}\n\n${hintCallbackGuide}\n\n${systemPrompt}${formGuide}\n\n---\n\n${userPrompt}`;
```
- [ ] **Step 4: clipHint cap 분기** (`finalizeHintList` 호출부 — cap 전달). `finalizeHintList(rawHints, isSprout)` 시그니처에 cap 추가:
```ts
function finalizeHintList(rawHints: string[], isSprout: boolean, cap?: number): string[] {
  const cleaned = rawHints.map((h) => clipHint(h, isSprout, cap))...
}
```
  호출부(`parseHintsFromModelContent` 내부 2곳 + 정상 경로)에 `enrichment ? (isSprout?22:30) : undefined` 전달. (parseHintsFromModelContent에 cap 파라미터 추가해 관통.)
- [ ] **Step 5: form 폴백 사용** — 모델 파싱 실패 시(`hintsList.length<2`) enrichment면 `formFallback(qForm, level)` 우선, 아니면 기존 `fallbackPair`. `parseHintsFromModelContent`에 `formId`·`enrichment` 넘겨 분기.
- [ ] **Step 6: typecheck + 로컬 확인** `npm run typecheck`. flag OFF=기존 combinedUserContent byte-동일 + clip 9/13. ON=테마앵커+형식가이드+cap 22/30+form폴백.
- [ ] **Step 7: Commit** `git commit -m "feat(dialogue): story-hints 테마앵커+형식정합 완결문장+cap+form폴백 (flag 뒤)"`

---

### Task 9: 힌트-클릭 프로브 확장 (6테마 실측 게이트)

**Files:** Modify `scripts/probe_hint_click.mjs` (또는 신규 `scripts/measure_hint_theme.mjs`)

**Interfaces:** 없음(측정 도구). 6 실제 테마 × 2레벨, 힌트만 클릭, 지표 산출.

- [ ] **Step 1: 6테마 실측 스크립트**
```js
// 6 실제 테마 × sprout/strong, 힌트[0] 클릭, 지표:
//  themeStay(none 테마 생성힌트 off-theme 소재 0), formMatch(질문형식=힌트형식),
//  fullSentence(명사조각 0 = 어미 '야'로 끝나는 조각 비율), nameBreak(' 야'로 시작 등 0),
//  formVariety(연속 질문형식 반복 0), surfaceQ(C4: 표면 '무슨색/어떤모양' 0)
// off-theme 판정: family/friendship면 /마법|요정|인어|주문|용/ 매치 카운트
```
  (구현: 기존 probe_hint_click.mjs 확장 — THEMES=6, 각 질문/힌트에 위 정규식 지표 집계, 표 출력.)
- [ ] **Step 2: 문법 확인** `node --check scripts/measure_hint_theme.mjs`
- [ ] **Step 3: Commit** `git commit -m "test(dialogue): 힌트-클릭 6테마 프로브 (테마/형식/완결/C4 지표)"`
  (실행은 배포 후 Task 10.)

---

### Task 10: 통합 검증 + 마무리

- [ ] **Step 1: 전체 테스트 + 타입** `npm test && npm run typecheck` → 전부 PASS(기존 + 신규), 에러 0.
- [ ] **Step 2: OFF byte-동일 확인** flag OFF로 story-questions·story-hints 프롬프트가 v1과 동일한지(신규 블록 미주입, clip 9/13). `git diff main` 정적 base 무수정 확인.
- [ ] **Step 3: reviewer 에이전트** — DoD 독립 검수(폴백 회귀 0·form↔기존축·양쪽배포·캐싱·flag OFF).
- [ ] **Step 4: finishing-a-development-branch** — push+PR(링크 제공). 배포 안내: `supabase functions deploy story-questions && supabase functions deploy story-hints` (flag 이미 ON).
- [ ] **Step 5: 배포 후 힌트-클릭 프로브 실측(게이트)** — 6테마×2레벨. **통과 기준**: 테마 유지(none off-theme 0)·형식 매칭↑·명사조각 0·"꿈꾸는 야"류 0·**C4 표면질문 0 유지**. 회귀(특히 C4) 시 → 도입어 흡수 취소(공존)로 후퇴 or flag OFF 롤백.

---

## Self-Review
- **Spec coverage**: §A(T3·T7·T8) §B(T2·T4·T8 + T1 sanitizer) §C(T5·T6·T7) 형식폴백(T4·T5·T8) flow검증(T9·T10) OFF byte-동일(T2·T6·T7·T8·T10) 캐싱(T7·T8 user role). ③서사아크=범위 밖(BACKLOG). 커버 완료.
- **Placeholder**: 신규 모듈 전체 코드 포함, 편집부 정확한 현재코드 기준. Task8 Step4-5(finalizeHintList/parseHintsFromModelContent cap·formId 관통)는 함수 시그니처 확장 지시 — 구현 시 해당 함수 현재 본문 확인 후 인자 추가(현 코드: `finalizeHintList(rawHints,isSprout)`, `parseHintsFromModelContent(hintsRaw,isSprout,targetForHints)`).
- **Type consistency**: FormId·Level 전 태스크 일관. `clipHint(s,isSprout,capOverride?)` T2 정의=T8 사용. `pickNextQuestionForm/formLabel/formHintTemplate/formFallback/classifyQuestionForm` T4·5 정의=T6·8 사용. `buildThemeAnchorGuide(theme,level)` T3=T7·8.
- **미해결(구현 중 확인)**: story-hints의 `enrichment` 상수 존재 위치(있으면 재사용), `finalizeHintList`/`parseHintsFromModelContent` cap·formId 관통 정확 배선. Task8이 story-hints 내부 3함수를 건드리므로 reviewer 집중 대상.
