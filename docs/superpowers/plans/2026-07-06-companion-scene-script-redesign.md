# Companion 장면 대본(Scene Script) 재설계 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sprout companion 대화를 "세션 플래너 1콜 + 10턴=5장면 + 질문-선택지 페어 템플릿(LLM은 슬롯만) + optionId 상태 추적"으로 재설계해 문법 불일치·장면-값 어긋남·요소 난입·강제 전환을 구조로 제거한다.

**Architecture:** 스펙 `docs/superpowers/specs/2026-07-06-companion-scene-script-redesign-design.md`의 5층 구조. 신규 순수 모듈(josa·팔레트v2·장면스케줄·대본·템플릿) → 상태/검증 v2 → `story-questions` 배선(planOnly+턴 조립+완전 폴백) → 프론트 배선 → 가드·실측.

**Tech Stack:** Deno Edge Functions(Supabase) · gpt-4o(json_object) · React/Vite 프론트 · node:test(순수 로직).

## Global Constraints

- **flag OFF·Strong 경로 byte-동일** — 모든 변경은 `companionNative`(=`isCompanionChatEnabled() && storyLevel==="sprout"`) 분기 안 또는 additive 스키마 필드.
- **gpt-4o 유지** (절대룰 #2 — 모델 문자열 변경 금지).
- **턴당 LLM 1콜 유지** + 세션 시작 플래너 1콜(Q1과 병렬)만 추가.
- 테스트는 `npm test`(node --test), 타입은 `npm run typecheck`(tsconfig.app.json). Edge 함수 수정 시 배포 명령 안내(직접 배포 금지).
- 브랜치: `feat/companion-scene-script` (main에서 분기). 커밋은 Conventional Commits.
- static system base는 캐싱 프리픽스 ≥1024 토큰 유지(D5).
- 폴백 발생 시 `console.log("[companion-fallback] tier=<A|B|C> ...")` 로깅 필수.
- **구현 프로토콜**: 태스크마다 리뷰 체크포인트. 설계-현실 충돌 발견 시 임의 변경 금지 — 옵션+트레이드오프+추천으로 사용자에게 질문.

---

### Task 0: 브랜치 생성

- [ ] **Step 0.1:**
```bash
cd /Users/jueunlee/Desktop/wonder-words-ai && git checkout main && git pull && git checkout -b feat/companion-scene-script
```

---

### Task 1: 한국어 조사 유틸 `koreanJosa.ts`

**Files:**
- Create: `supabase/functions/_shared/koreanJosa.ts`
- Test: `supabase/functions/_shared/koreanJosa.test.ts`

**Interfaces:**
- Produces: `josa(word: string, pair: "이/가"|"을/를"|"은/는"|"과/와"|"이랑/랑"|"으로/로"|"아/야"): string` — word+올바른 조사를 붙인 문자열 반환. `endsWithHangul(word: string): boolean`.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// supabase/functions/_shared/koreanJosa.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { josa, endsWithHangul } from "./koreanJosa.ts";

test("받침 있는 말: 이/을/은/과/이랑", () => {
  assert.equal(josa("버섯", "이/가"), "버섯이");
  assert.equal(josa("버섯", "을/를"), "버섯을");
  assert.equal(josa("버섯", "은/는"), "버섯은");
  assert.equal(josa("버섯", "과/와"), "버섯과");
  assert.equal(josa("버섯", "이랑/랑"), "버섯이랑");
});
test("받침 없는 말: 가/를/는/와/랑", () => {
  assert.equal(josa("벌레", "이/가"), "벌레가");
  assert.equal(josa("벌레", "이랑/랑"), "벌레랑");
});
test("으로/로 — ㄹ받침은 '로'", () => {
  assert.equal(josa("막대기", "으로/로"), "막대기로"); // 무받침
  assert.equal(josa("연필", "으로/로"), "연필로");     // ㄹ받침 예외
  assert.equal(josa("장갑", "으로/로"), "장갑으로");   // 일반 받침
});
test("아/야 호격", () => {
  assert.equal(josa("지은", "아/야"), "지은아");
  assert.equal(josa("코코", "아/야"), "코코야");
});
test("endsWithHangul", () => {
  assert.equal(endsWithHangul("보물"), true);
  assert.equal(endsWithHangul("map3"), false);
  assert.equal(endsWithHangul(""), false);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test supabase/functions/_shared/koreanJosa.test.ts` → Expected: FAIL (module not found)

- [ ] **Step 3: 구현**

```ts
// supabase/functions/_shared/koreanJosa.ts
/**
 * koreanJosa.ts — 받침 검사 기반 조사 결정론 유틸 (템플릿 렌더 전용).
 * spec: docs/superpowers/specs/2026-07-06-companion-scene-script-redesign-design.md § ③
 */
export type JosaPair = "이/가" | "을/를" | "은/는" | "과/와" | "이랑/랑" | "으로/로" | "아/야";

/** 마지막 글자가 완성형 한글인지. */
export function endsWithHangul(word: string): boolean {
  if (!word) return false;
  const c = word.charCodeAt(word.length - 1);
  return c >= 0xac00 && c <= 0xd7a3;
}

/** 받침 코드(0=없음, 8=ㄹ). 한글 아니면 -1. */
function finalConsonant(word: string): number {
  if (!endsWithHangul(word)) return -1;
  return (word.charCodeAt(word.length - 1) - 0xac00) % 28;
}

/** word에 알맞은 조사를 붙여 반환. 비한글 종결은 앞쪽(받침형) 조사로 폴백. */
export function josa(word: string, pair: JosaPair): string {
  const [withBatchim, without] = pair.split("/");
  const fc = finalConsonant(word);
  if (pair === "으로/로") {
    // ㄹ받침(8)·무받침(0) → '로', 그 외 받침 → '으로'
    return word + (fc === 0 || fc === 8 ? "로" : "으로");
  }
  return word + (fc === 0 ? without : withBatchim);
}
```

- [ ] **Step 4: 통과 확인** — Run: `node --test supabase/functions/_shared/koreanJosa.test.ts` → Expected: PASS (5 tests)

- [ ] **Step 5: Commit**
```bash
git add supabase/functions/_shared/koreanJosa.ts supabase/functions/_shared/koreanJosa.test.ts
git commit -m "feat: koreanJosa util for template rendering"
```

---

### Task 2: 장면 스케줄 `SCENES_SPROUT` (companionBeats.ts에 additive 추가)

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionBeats.ts` (기존 `BEATS_SPROUT`·`beatFor`는 **유지** — Task 13에서 제거. 신규 추가만)
- Test: `supabase/functions/_shared/prompts/companionBeats.test.ts` (기존 테스트 유지 + 추가)

**Interfaces:**
- Produces: `type SceneId = "S1"|"S2"|"S3"|"S4"|"S5"` · `type TurnRole = "인사놀이"|"탐색"|"목표선택"|"조력자선택"|"위기해결"|"전진"|"유머위기해결"|"절정축하"|"여운"|"작별"` · `SCENES_SPROUT: Array<{q:number; sceneId:SceneId; role:TurnRole; tier:1|2}>` · `turnFor(questionNumber:number)` (범위 밖 → q1 항목 폴백)

- [ ] **Step 1: 실패하는 테스트 추가** (기존 테스트 파일 끝에)

```ts
import { SCENES_SPROUT, turnFor } from "./companionBeats.ts";

test("SCENES_SPROUT: 10턴, 장면당 2턴, S1-S5", () => {
  assert.equal(SCENES_SPROUT.length, 10);
  const byScene = new Map<string, number>();
  for (const t of SCENES_SPROUT) byScene.set(t.sceneId, (byScene.get(t.sceneId) ?? 0) + 1);
  assert.deepEqual([...byScene.entries()], [["S1",2],["S2",2],["S3",2],["S4",2],["S5",2]]);
});
test("tier 배치: Q3·4·5·7=Tier1, 나머지=Tier2", () => {
  const tier1 = SCENES_SPROUT.filter((t) => t.tier === 1).map((t) => t.q);
  assert.deepEqual(tier1, [3, 4, 5, 7]);
});
test("turnFor: 범위 밖 폴백", () => {
  assert.equal(turnFor(0).q, 1);
  assert.equal(turnFor(11).q, 1);
  assert.equal(turnFor(7).role, "유머위기해결");
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test supabase/functions/_shared/prompts/companionBeats.test.ts` → FAIL

- [ ] **Step 3: 구현** (파일 끝에 추가)

```ts
// ── [장면 대본 재설계] 10턴 = 5장면 × 2턴 — spec 2026-07-06 § ② ──
export type SceneId = "S1" | "S2" | "S3" | "S4" | "S5";
export type TurnRole =
  | "인사놀이" | "탐색" | "목표선택" | "조력자선택" | "위기해결"
  | "전진" | "유머위기해결" | "절정축하" | "여운" | "작별";

export const SCENES_SPROUT: Array<{ q: number; sceneId: SceneId; role: TurnRole; tier: 1 | 2 }> = [
  { q: 1,  sceneId: "S1", role: "인사놀이",     tier: 2 },
  { q: 2,  sceneId: "S1", role: "탐색",         tier: 2 },
  { q: 3,  sceneId: "S2", role: "목표선택",     tier: 1 },
  { q: 4,  sceneId: "S2", role: "조력자선택",   tier: 1 },
  { q: 5,  sceneId: "S3", role: "위기해결",     tier: 1 },
  { q: 6,  sceneId: "S3", role: "전진",         tier: 2 },
  { q: 7,  sceneId: "S4", role: "유머위기해결", tier: 1 },
  { q: 8,  sceneId: "S4", role: "절정축하",     tier: 2 },
  { q: 9,  sceneId: "S5", role: "여운",         tier: 2 },
  { q: 10, sceneId: "S5", role: "작별",         tier: 2 },
];

export function turnFor(questionNumber: number) {
  return SCENES_SPROUT[questionNumber - 1] ?? SCENES_SPROUT[0];
}
```

- [ ] **Step 4: 통과 확인** — Run: `node --test supabase/functions/_shared/prompts/companionBeats.test.ts` → PASS
- [ ] **Step 5: Commit** — `git add -A supabase/functions/_shared/prompts && git commit -m "feat: SCENES_SPROUT 5-scene turn schedule (additive)"`

---

### Task 3: 팔레트 v2 — 타입·접근자 + adventure·magic 저작

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionPalette.ts` (기존 export 유지, 신규 추가)
- Test: `supabase/functions/_shared/prompts/companionPalette.test.ts` (추가)

**Interfaces:**
- Produces:
```ts
type AuthoredOption = { id: string; label: string; display: string; value: string };
type AuthoredSolution = { id: string; display: string; value: string; item: string };
type ChallengeSetV2 = { crisis: string; crisisQuestion: string; solutions: [AuthoredSolution, AuthoredSolution] };
type ThemePaletteV2 = { backgrounds: string[]; goals: AuthoredOption[]; helpers: AuthoredOption[]; challengeSets: ChallengeSetV2[] };
paletteV2For(theme: string): ThemePaletteV2            // 폴백 adventure
goalPairForSeed(theme: string, seed: number): [AuthoredOption, AuthoredOption]   // rotatedPair 규칙 동일
helperPairForSeed(theme: string, seed: number): [AuthoredOption, AuthoredOption]
challengeSetV2For(theme: string, goalIndex: number, which: 0|1): ChallengeSetV2  // 위기1=sets[g%4], 위기2=sets[(g+1)%4]
optionById(id: string): AuthoredOption | AuthoredSolution | undefined            // 전 테마 통합 조회
goalIndexFromId(id: string): number | undefined        // "{theme}.goal.{i}" → i
```
- id 규칙: goal `"{theme}.goal.{0-3}"` · helper `"{theme}.helper.{0-3}"` · solution `"{theme}.cs{0-3}.s{0|1}"`.

- [ ] **Step 1: 실패하는 테스트 추가**

```ts
import { PALETTES_V2, paletteV2For, goalPairForSeed, challengeSetV2For, optionById, goalIndexFromId } from "./companionPalette.ts";

test("V2: 6테마 구조 계약 — goals/helpers 4개, sets 4개, solutions 2개", () => {
  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    assert.equal(p.goals.length, 4, theme);
    assert.equal(p.helpers.length, 4, theme);
    assert.equal(p.challengeSets.length, 4, theme);
    for (const s of p.challengeSets) {
      assert.equal(s.solutions.length, 2);
      assert.ok(/[?？]$/.test(s.crisisQuestion.trim()), `${theme} crisisQuestion 물음표`);
    }
  }
});
test("V2: id 유일성 + 규칙", () => {
  const ids = new Set<string>();
  for (const [theme, p] of Object.entries(PALETTES_V2)) {
    p.goals.forEach((g, i) => { assert.equal(g.id, `${theme}.goal.${i}`); ids.add(g.id); });
    p.helpers.forEach((h, i) => { assert.equal(h.id, `${theme}.helper.${i}`); ids.add(h.id); });
    p.challengeSets.forEach((s, i) => s.solutions.forEach((sol, j) => { assert.equal(sol.id, `${theme}.cs${i}.s${j}`); ids.add(sol.id); }));
  }
  assert.equal(ids.size, 6 * (4 + 4 + 8));
});
test("V2: 루브릭 불변식 — value는 '기' 종결 행동구·display 이모지 1+·label/item ≥2자 stem", () => {
  const stems = (s: string) => s.split(/\s+/).map((t) => t.replace(/(이야|야|를|을|과|와|가|이|은|는|에게|에|도|해줘|줘)+$/u, "")).filter((t) => t.length >= 2);
  for (const p of Object.values(PALETTES_V2)) {
    for (const o of [...p.goals, ...p.helpers]) {
      assert.ok(stems(o.label).length >= 1, o.id);
      assert.ok(/\p{Extended_Pictographic}/u.test(o.display), o.id);
    }
    for (const s of p.challengeSets) for (const sol of s.solutions) {
      assert.ok(/기$/.test(sol.value), `${sol.id} value 행동구(기 종결)`);
      assert.ok(stems(sol.item).length >= 1, `${sol.id} item stem`);
    }
  }
});
test("V2 접근자: 시드 로테이션·위기 페어링·id 조회", () => {
  const [a, b] = goalPairForSeed("adventure", 3);
  assert.equal(a.id, "adventure.goal.3");
  assert.equal(b.id, "adventure.goal.0"); // wrap
  assert.equal(challengeSetV2For("adventure", 1, 1), paletteV2For("adventure").challengeSets[2]);
  assert.equal(optionById("adventure.goal.0")?.label, paletteV2For("adventure").goals[0].label);
  assert.equal(goalIndexFromId("magic.goal.2"), 2);
  assert.equal(goalIndexFromId("nope"), undefined);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test supabase/functions/_shared/prompts/companionPalette.test.ts` → FAIL

- [ ] **Step 3: 구현** — 파일 끝에 타입·접근자·adventure/magic 콘텐츠 추가. **나머지 4테마는 Task 4에서 채우되, 이 단계에서는 6키가 모두 필요하므로 임시로 4테마도 함께 작성한다 — 아래 Task 4의 콘텐츠를 그대로 사용** (Task 3·4는 같은 파일의 저작 분량 분할일 뿐, 커밋은 각각).

```ts
// ── [장면 대본 재설계] 팔레트 v2 — 문형까지 사전 저작 (Tier 1). spec 2026-07-06 § ③ ──
// 루브릭: ① 위기-해결 한 단위 ② 인과 한 문장 이해 ③ 직관적 반대 스키마 ④ 둘 다 성공.
export type AuthoredOption = { id: string; label: string; display: string; value: string };
export type AuthoredSolution = { id: string; display: string; value: string; item: string };
export type ChallengeSetV2 = { crisis: string; crisisQuestion: string; solutions: [AuthoredSolution, AuthoredSolution] };
export type ThemePaletteV2 = { backgrounds: string[]; goals: AuthoredOption[]; helpers: AuthoredOption[]; challengeSets: ChallengeSetV2[] };

const g = (theme: string, i: number, label: string, display: string, value: string): AuthoredOption =>
  ({ id: `${theme}.goal.${i}`, label, display, value });
const h = (theme: string, i: number, label: string, display: string, value: string): AuthoredOption =>
  ({ id: `${theme}.helper.${i}`, label, display, value });
const sol = (theme: string, set: number, j: 0 | 1, display: string, value: string, item: string): AuthoredSolution =>
  ({ id: `${theme}.cs${set}.s${j}`, display, value, item });

export const PALETTES_V2: Record<StoryTheme, ThemePaletteV2> = {
  adventure: {
    backgrounds: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
    goals: [
      g("adventure", 0, "보물 찾기",        "💎 반짝이는 보물을 찾자!",   "반짝이는 보물을 찾으러 가기"),
      g("adventure", 1, "아기 동물 구출",    "🐰 아기 동물을 구하러 가자!", "길 잃은 아기 동물을 구하러 가기"),
      g("adventure", 2, "무지개 폭포",       "🌈 무지개 폭포를 찾아가자!",  "무지개 폭포를 찾아가기"),
      g("adventure", 3, "지도 조각 모으기",  "🗺️ 지도 조각을 모으자!",     "찢어진 지도 조각을 모아 붙이기"),
    ],
    helpers: [
      h("adventure", 0, "강아지",       "🐶 강아지랑 같이 가자!",     "씩씩한 강아지랑 함께 가기"),
      h("adventure", 1, "파랑새",       "🐦 파랑새랑 같이 가자!",     "하늘을 나는 파랑새랑 함께 가기"),
      h("adventure", 2, "다람쥐",       "🐿️ 다람쥐랑 같이 가자!",     "재빠른 다람쥐랑 함께 가기"),
      h("adventure", 3, "모험가 친구",  "🎒 모험가 친구랑 같이 가자!", "용감한 모험가 친구랑 함께 가기"),
    ],
    challengeSets: [
      { crisis: "진흙 구덩이에 발이 푹 빠짐", crisisQuestion: "어떻게 하면 진흙에서 나올 수 있을까?",
        solutions: [
          sol("adventure", 0, 0, "🪢 밧줄을 꽉 잡고 나오자!",   "밧줄을 꽉 잡고 영차 빠져나오기",     "밧줄"),
          sol("adventure", 0, 1, "🌿 긴 나뭇가지를 잡자!",     "긴 나뭇가지를 잡고 폴짝 빠져나오기", "나뭇가지") ] },
      { crisis: "아기 곰이 길 한복판에서 잉잉 울며 길을 막음", crisisQuestion: "어떻게 하면 아기 곰을 달래 주고 지나갈 수 있을까?",
        solutions: [
          sol("adventure", 1, 0, "🎵 자장가를 불러 주자!",     "자장가를 불러서 아기 곰을 스르르 재우기",  "자장가"),
          sol("adventure", 1, 1, "🍯 꿀단지를 나눠 주자!",     "꿀단지를 나눠 주고 아기 곰이랑 친구 되기", "꿀단지") ] },
      { crisis: "가시나무 덩굴이 길을 막음", crisisQuestion: "어떻게 하면 가시나무를 지나갈 수 있을까?",
        solutions: [
          sol("adventure", 2, 0, "🧤 두꺼운 장갑으로 눕히자!",  "두꺼운 장갑으로 가시를 살살 눕히기",  "두꺼운 장갑"),
          sol("adventure", 2, 1, "🍃 커다란 나뭇잎을 덮자!",   "커다란 나뭇잎을 덮어서 길을 만들기",  "커다란 나뭇잎") ] },
      { crisis: "높은 바위 언덕이 앞을 막음", crisisQuestion: "어떻게 하면 바위 언덕을 넘어갈 수 있을까?",
        solutions: [
          sol("adventure", 3, 0, "🗺️ 지도에서 샛길을 찾자!",  "보물 지도에서 돌아가는 샛길을 찾기", "보물 지도"),
          sol("adventure", 3, 1, "🪜 돌계단을 하나씩 오르자!", "돌계단을 하나씩 밟고 씩씩하게 오르기", "돌계단") ] },
    ],
  },
  magic: {
    backgrounds: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
    goals: [
      g("magic", 0, "별빛 켜기",        "✨ 꺼진 별빛을 다시 켜자!",  "꺼진 별빛을 다시 켜기"),
      g("magic", 1, "요정 웃게 하기",   "🧚 우는 요정을 웃게 하자!",  "우는 꼬마 요정을 웃게 하기"),
      g("magic", 2, "소원 꽃 피우기",   "🌸 소원 꽃을 피우자!",      "소원 꽃을 활짝 피우기"),
      g("magic", 3, "커다란 문 열기",   "🚪 커다란 문을 열자!",      "반짝이는 커다란 문을 열기"),
    ],
    helpers: [
      h("magic", 0, "꼬마 요정",      "🧚 꼬마 요정이랑 같이 가자!",   "날개 달린 꼬마 요정이랑 함께 가기"),
      h("magic", 1, "부엉이",         "🦉 부엉이랑 같이 가자!",       "지혜로운 부엉이랑 함께 가기"),
      h("magic", 2, "아기 별",        "⭐ 아기 별이랑 같이 가자!",    "반짝이는 아기 별이랑 함께 가기"),
      h("magic", 3, "마법사 할머니",  "🔮 마법사 할머니랑 같이 가자!", "다정한 마법사 할머니랑 함께 가기"),
    ],
    challengeSets: [
      { crisis: "지팡이 마법이 픽 하고 꺼짐", crisisQuestion: "어떻게 하면 지팡이를 다시 켤 수 있을까?",
        solutions: [
          sol("magic", 0, 0, "🪄 주문을 외우자!",      "주문을 외워서 지팡이를 다시 켜기",      "마법 지팡이"),
          sol("magic", 0, 1, "⭐ 별가루를 뿌리자!",    "별가루를 솔솔 뿌려서 지팡이를 깨우기",  "별가루") ] },
      { crisis: "바닥이 끈적한 젤리로 변함", crisisQuestion: "어떻게 하면 젤리 바닥을 건너갈 수 있을까?",
        solutions: [
          sol("magic", 1, 0, "🫧 커다란 비눗방울을 타자!", "커다란 비눗방울을 타고 둥둥 건너가기",  "비눗방울 총"),
          sol("magic", 1, 1, "🍭 사탕 징검다리를 놓자!",  "커다란 사탕을 놓아서 징검다리 만들기",  "커다란 사탕") ] },
      { crisis: "물건들이 엄청 크게 커져 버림", crisisQuestion: "어떻게 하면 물건들을 다시 작게 만들 수 있을까?",
        solutions: [
          sol("magic", 2, 0, "🪞 요술 거울로 비추자!",   "요술 거울로 비춰서 다시 작게 만들기",   "요술 거울"),
          sol("magic", 2, 1, "🪄 반대 주문을 외우자!",   "반대 주문을 외워서 원래대로 되돌리기",  "반대 주문") ] },
      { crisis: "마법 열쇠가 하늘로 포르르 날아감", crisisQuestion: "어떻게 하면 열쇠를 다시 잡을 수 있을까?",
        solutions: [
          sol("magic", 3, 0, "⭐ 별가루로 멈추자!",     "별가루를 뿌려서 열쇠를 살포시 멈추기",  "별가루"),
          sol("magic", 3, 1, "🫧 비눗방울로 감싸자!",   "비눗방울로 열쇠를 폭 감싸서 데려오기",  "비눗방울") ] },
    ],
  },
  family: { /* Task 4 */ } as ThemePaletteV2,
  friendship: { /* Task 4 */ } as ThemePaletteV2,
  growth: { /* Task 4 */ } as ThemePaletteV2,
  nature: { /* Task 4 */ } as ThemePaletteV2,
};

// ── V2 접근자 ──
export function paletteV2For(theme: string): ThemePaletteV2 {
  return (PALETTES_V2 as Record<string, ThemePaletteV2>)[theme] ?? PALETTES_V2.adventure;
}
function rotatedPairV2(list: AuthoredOption[], seed: number): [AuthoredOption, AuthoredOption] {
  const n = list.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  return [list[s], list[(s + 1) % n]];
}
export function goalPairForSeed(theme: string, seed: number) { return rotatedPairV2(paletteV2For(theme).goals, seed); }
export function helperPairForSeed(theme: string, seed: number) { return rotatedPairV2(paletteV2For(theme).helpers, seed); }
export function challengeSetV2For(theme: string, goalIndex: number, which: 0 | 1): ChallengeSetV2 {
  const sets = paletteV2For(theme).challengeSets;
  return sets[which === 0 ? goalIndex % 4 : (goalIndex + 1) % 4];
}
export function optionById(id: string): AuthoredOption | AuthoredSolution | undefined {
  for (const p of Object.values(PALETTES_V2)) {
    for (const o of [...p.goals, ...p.helpers]) if (o.id === id) return o;
    for (const s of p.challengeSets) for (const so of s.solutions) if (so.id === id) return so;
  }
  return undefined;
}
export function goalIndexFromId(id: string): number | undefined {
  const m = /^[a-z]+\.goal\.([0-3])$/.exec(id);
  return m ? Number(m[1]) : undefined;
}
```

- [ ] **Step 4:** Task 4 콘텐츠까지 채운 뒤 테스트 통과 확인 (6키 계약 테스트라 4테마 없이는 실패 — Task 3 커밋은 Task 4 완료 직후 나눠서 진행해도 무방, 아래 Task 4 Step 3 참조)

---

### Task 4: 팔레트 v2 — family·friendship·growth·nature 저작

**Files:** Modify: `supabase/functions/_shared/prompts/companionPalette.ts` (Task 3의 placeholder 4테마 교체)

- [ ] **Step 1: 콘텐츠 작성** (루브릭 ①~④ 준수 — 각 위기 서술이 해결을 "부르는" 형태)

```ts
  family: {
    backgrounds: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
    goals: [
      g("family", 0, "깜짝 파티",        "🎉 깜짝 파티를 열자!",       "가족 몰래 깜짝 파티를 열기"),
      g("family", 1, "숨은 장난감 찾기", "🧸 숨은 장난감을 찾자!",     "숨어 버린 장난감을 찾기"),
      g("family", 2, "호랑이 인형 구출", "🐯 호랑이 인형을 구하자!",   "높은 곳에 갇힌 호랑이 인형을 구하기"),
      g("family", 3, "간식 배달",        "🍪 간식을 배달하자!",        "가족에게 맛있는 간식을 배달하기"),
    ],
    helpers: [
      h("family", 0, "엄마",     "👩 엄마랑 같이 하자!",    "다정한 엄마랑 함께 하기"),
      h("family", 1, "아빠",     "👨 아빠랑 같이 하자!",    "든든한 아빠랑 함께 하기"),
      h("family", 2, "강아지",   "🐶 강아지랑 같이 하자!",  "귀여운 강아지랑 함께 하기"),
      h("family", 3, "할머니",   "👵 할머니랑 같이 하자!",  "포근한 할머니랑 함께 하기"),
    ],
    challengeSets: [
      { crisis: "누군가 현관문을 열고 들어오는 소리가 남", crisisQuestion: "들키지 않으려면 어디에 숨을까?",
        solutions: [
          sol("family", 0, 0, "🎈 커다란 풍선 뒤에 숨자!",  "커다란 풍선 뒤에 살짝 숨기",       "커다란 풍선"),
          sol("family", 0, 1, "🛋️ 소파 뒤로 살금살금 숨자!", "소파 뒤로 살금살금 숨기",          "소파") ] },
      { crisis: "장난감 탑이 흔들흔들 쓰러지려고 함", crisisQuestion: "어떻게 하면 장난감 탑을 지킬 수 있을까?",
        solutions: [
          sol("family", 1, 0, "🛏️ 포근한 담요로 받자!",    "포근한 담요를 펼쳐서 폭 받기",      "포근한 담요"),
          sol("family", 1, 1, "🧸 푹신한 곰인형으로 받치자!", "푹신한 곰인형으로 살짝 받치기",   "곰인형") ] },
      { crisis: "동생이 앙 하고 울음을 터트림", crisisQuestion: "어떻게 하면 동생을 웃게 할 수 있을까?",
        solutions: [
          sol("family", 2, 0, "🦁 사자 가면으로 웃기자!",   "사자 가면을 쓰고 웃긴 표정 짓기",   "사자 가면"),
          sol("family", 2, 1, "🎶 간지럼 노래를 부르자!",   "간지럼 노래를 부르며 콕콕 간지럽히기", "간지럼 노래") ] },
      { crisis: "거실 불이 갑자기 깜깜하게 꺼짐", crisisQuestion: "깜깜한데 어떻게 길을 밝힐까?",
        solutions: [
          sol("family", 3, 0, "🎂 케이크 초를 켜자!",       "딸기 케이크 초를 켜서 불 밝히기",   "딸기 케이크"),
          sol("family", 3, 1, "⭐ 야광별 스티커를 따라가자!", "야광별 스티커를 따라 천천히 걸어가기", "야광별 스티커") ] },
    ],
  },
  friendship: {
    backgrounds: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
    goals: [
      g("friendship", 0, "새 친구랑 손잡기",    "🤝 새 친구랑 손을 잡자!",   "새로 온 친구랑 손잡고 놀기"),
      g("friendship", 1, "토라진 친구 웃게 하기", "😊 친구를 웃게 하자!",     "토라진 친구를 웃게 하기"),
      g("friendship", 2, "모래성 쌓기",          "🏰 모래성을 쌓자!",        "커다란 모래성을 함께 쌓기"),
      g("friendship", 3, "간식 나누기",          "🍬 간식을 나누자!",        "맛있는 간식을 친구랑 나누기"),
    ],
    helpers: [
      h("friendship", 0, "옆집 친구",     "🏠 옆집 친구랑 같이 하자!",   "씩씩한 옆집 친구랑 함께 하기"),
      h("friendship", 1, "강아지",        "🐶 강아지랑 같이 하자!",      "꼬리 흔드는 강아지랑 함께 하기"),
      h("friendship", 2, "새로 온 친구",  "🌟 새로 온 친구랑 같이 하자!", "수줍은 새 친구랑 함께 하기"),
      h("friendship", 3, "동네 형",       "🧢 동네 형이랑 같이 하자!",   "다정한 동네 형이랑 함께 하기"),
    ],
    challengeSets: [
      { crisis: "친구가 부끄러워서 미끄럼틀 뒤에 쏙 숨음", crisisQuestion: "어떻게 하면 친구랑 인사할 수 있을까?",
        solutions: [
          sol("friendship", 0, 0, "🍬 사탕을 건네주자!",     "달콤한 사탕을 살짝 건네주기",       "사탕"),
          sol("friendship", 0, 1, "👋 먼저 웃으며 인사하자!", "먼저 웃으며 손 흔들어 인사하기",    "손인사") ] },
      { crisis: "친구가 토라져서 고개를 홱 돌림", crisisQuestion: "어떻게 하면 친구 마음을 풀어 줄 수 있을까?",
        solutions: [
          sol("friendship", 1, 0, "💝 하트 팔찌를 건네자!",   "하트 팔찌를 살짝 건네주기",        "하트 팔찌"),
          sol("friendship", 1, 1, "😜 웃긴 표정을 지어 보자!", "웃긴 표정을 지어서 피식 웃게 하기", "웃긴 표정") ] },
      { crisis: "모래성이 와르르 무너져 버림", crisisQuestion: "어떻게 하면 모래성을 다시 쌓을 수 있을까?",
        solutions: [
          sol("friendship", 2, 0, "🥄 모래 삽으로 꾹꾹 다지자!", "모래 삽으로 꾹꾹 다져서 다시 쌓기", "모래 삽"),
          sol("friendship", 2, 1, "💧 물을 살짝 뿌려 뭉치자!",  "작은 물통으로 물을 뿌려 단단하게 만들기", "작은 물통") ] },
      { crisis: "까마귀가 간식을 물고 포르르 날아감", crisisQuestion: "어떻게 하면 간식을 돌려받을 수 있을까?",
        solutions: [
          sol("friendship", 3, 0, "🍭 솜사탕을 나눠 주자!",   "솜사탕을 나눠 주고 간식 돌려받기",  "솜사탕"),
          sol("friendship", 3, 1, "🎶 고운 노래로 부탁하자!", "고운 노래를 불러서 살살 부탁하기",  "노래") ] },
    ],
  },
  growth: {
    backgrounds: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
    goals: [
      g("growth", 0, "자전거 타기",     "🚲 자전거를 씩씩하게 타자!", "두발자전거를 씩씩하게 타기"),
      g("growth", 1, "무대에서 노래하기", "🎤 무대에서 노래를 부르자!", "무대에서 신나게 노래 부르기"),
      g("growth", 2, "씨앗 틔우기",     "🌱 씨앗을 틔우자!",         "작은 씨앗을 틔워서 키우기"),
      g("growth", 3, "찰흙 인형 만들기", "🎨 찰흙 인형을 만들자!",    "멋진 찰흙 인형을 만들기"),
    ],
    helpers: [
      h("growth", 0, "친구",        "🙂 친구랑 같이 하자!",      "응원해 주는 친구랑 함께 하기"),
      h("growth", 1, "선생님",      "👩‍🏫 선생님이랑 같이 하자!", "다정한 선생님이랑 함께 하기"),
      h("growth", 2, "단짝 짝꿍",   "👫 단짝 짝꿍이랑 같이 하자!", "단짝 짝꿍이랑 함께 하기"),
      h("growth", 3, "든든한 형",   "💪 든든한 형이랑 같이 하자!", "든든한 형이랑 함께 하기"),
    ],
    challengeSets: [
      { crisis: "자전거가 기우뚱기우뚱 흔들림", crisisQuestion: "어떻게 하면 씩씩하게 다시 탈 수 있을까?",
        solutions: [
          sol("growth", 0, 0, "⛑️ 헬멧 쓰고 다시 타자!",   "안전 헬멧을 꼭 쓰고 용기 내서 다시 타기", "안전 헬멧"),
          sol("growth", 0, 1, "🛞 보조 바퀴를 달자!",      "보조 바퀴를 달고 천천히 연습하기",       "보조 바퀴") ] },
      { crisis: "무대에서 목소리가 기어들어 감", crisisQuestion: "어떻게 하면 씩씩하게 노래할 수 있을까?",
        solutions: [
          sol("growth", 1, 0, "🎤 마이크 잡고 크게 부르자!", "마이크를 꼭 잡고 큰 소리로 노래하기",  "마이크"),
          sol("growth", 1, 1, "🧸 곰인형을 보며 부르자!",    "제일 좋아하는 곰인형을 보면서 부르기", "곰인형") ] },
      { crisis: "씨앗이 시들시들 목말라 보임", crisisQuestion: "어떻게 하면 씨앗을 살릴 수 있을까?",
        solutions: [
          sol("growth", 2, 0, "🐘 코끼리 물뿌리개로 주자!", "코끼리 물뿌리개로 물을 듬뿍 주기",     "코끼리 물뿌리개"),
          sol("growth", 2, 1, "☀️ 햇빛 창가로 옮기자!",     "햇빛이 드는 창가로 화분을 옮겨 주기",  "화분") ] },
      { crisis: "찰흙 인형 팔이 똑 하고 부러짐", crisisQuestion: "어떻게 하면 인형을 다시 만들 수 있을까?",
        solutions: [
          sol("growth", 3, 0, "🌈 색점토로 꾹꾹 붙이자!",   "알록달록 색점토로 꾹꾹 붙이기",       "색점토"),
          sol("growth", 3, 1, "💧 물 묻혀 조물조물 고치자!", "손에 물을 묻혀서 조물조물 매만지기",  "물그릇") ] },
    ],
  },
  nature: {
    backgrounds: ["시냇가", "꽃밭", "큰 나무", "눈 언덕"],
    goals: [
      g("nature", 0, "아기 새 둥지 찾아주기", "🐣 아기 새 둥지를 찾아주자!", "아기 새에게 둥지를 찾아주기"),
      g("nature", 1, "눈사람 만들기",         "⛄ 눈사람을 만들자!",        "커다란 눈사람을 만들기"),
      g("nature", 2, "반딧불이 모으기",       "✨ 반딧불이를 모으자!",      "반짝이는 반딧불이를 모으기"),
      g("nature", 3, "무지개 조개 찾기",      "🐚 무지개 조개를 찾자!",     "무지개빛 조개를 찾기"),
    ],
    helpers: [
      h("nature", 0, "다람쥐",     "🐿️ 다람쥐랑 같이 가자!",   "재빠른 다람쥐랑 함께 가기"),
      h("nature", 1, "호랑나비",   "🦋 호랑나비랑 같이 가자!",  "팔랑팔랑 호랑나비랑 함께 가기"),
      h("nature", 2, "아기 새",    "🐤 아기 새랑 같이 가자!",   "짹짹 아기 새랑 함께 가기"),
      h("nature", 3, "토끼",       "🐇 토끼랑 같이 가자!",      "폴짝폴짝 토끼랑 함께 가기"),
    ],
    challengeSets: [
      { crisis: "갑자기 소나기가 쏴아 쏟아짐", crisisQuestion: "비를 안 맞으려면 어떻게 할까?",
        solutions: [
          sol("nature", 0, 0, "🍃 나뭇잎 우산을 쓰자!",    "커다란 나뭇잎을 우산처럼 쓰기",     "커다란 나뭇잎"),
          sol("nature", 0, 1, "🌳 큰 나무 아래로 뛰자!",   "큰 나무 아래로 후다닥 뛰어가기",    "큰 나무") ] },
      { crisis: "눈이 자꾸 포슬포슬 부서짐", crisisQuestion: "어떻게 하면 눈을 단단하게 뭉칠 수 있을까?",
        solutions: [
          sol("nature", 1, 0, "🧤 털장갑 끼고 꾹꾹 뭉치자!", "털장갑을 끼고 꾹꾹 뭉치기",        "털장갑"),
          sol("nature", 1, 1, "💧 물을 살짝 뿌려 뭉치자!",  "물을 살짝 뿌려서 단단하게 뭉치기",  "물병") ] },
      { crisis: "반딧불이가 풀숲에 쏙 숨어 버림", crisisQuestion: "어떻게 하면 반딧불이를 모을 수 있을까?",
        solutions: [
          sol("nature", 2, 0, "🫙 유리병 불빛으로 모으자!", "유리병 불빛으로 살살 모으기",       "곤충 유리병"),
          sol("nature", 2, 1, "🌼 달콤한 꽃을 놓아두자!",   "달콤한 꽃을 놓아서 살살 부르기",    "달콤한 꽃") ] },
      { crisis: "파도가 조개를 스르륵 데려가 버림", crisisQuestion: "어떻게 하면 조개를 다시 찾을 수 있을까?",
        solutions: [
          sol("nature", 3, 0, "🐚 조개껍데기 나팔을 불자!", "조개껍데기 나팔을 불어서 부르기",   "조개껍데기"),
          sol("nature", 3, 1, "🕳️ 모래를 살살 파 보자!",   "모래를 살살 파서 찾아보기",         "모래 삽") ] },
    ],
  },
```

- [ ] **Step 2: 통과 확인** — Run: `node --test supabase/functions/_shared/prompts/companionPalette.test.ts` → PASS (V2 테스트 + 기존 테스트 전부)
- [ ] **Step 3: Commit (2회 분할)**
```bash
git add supabase/functions/_shared/prompts/companionPalette.ts supabase/functions/_shared/prompts/companionPalette.test.ts
git commit -m "feat: palette v2 — authored pair templates for goals/helpers/challenges (rubric-reviewed)"
```

---

### Task 5: 템플릿 렌더러 `companionTemplates.ts`

**Files:**
- Create: `supabase/functions/_shared/prompts/companionTemplates.ts`
- Test: `supabase/functions/_shared/prompts/companionTemplates.test.ts`

**Interfaces:**
- Consumes: `josa`(Task 1) · `TurnRole`(Task 2) · `AuthoredOption/ChallengeSetV2`(Task 3)
- Produces:
```ts
type Tier2Slot = { text: string; emoji: string };           // text = noun 또는 verb구
type RenderedTurn = { questionBubble: string; choices: [RenderedChoice, RenderedChoice] };
type RenderedChoice = { display: string; value: string; id: string };
normalizeVerbSlot(raw: string): string | null              // "-자" 종결 정규화("-기"→"-자", 이모지·구두점 제거). 불가 → null
normalizeNounSlot(raw: string): string | null              // 한글 종결·1-12자. 불가 → null
renderTier2Turn(role: TurnRole, q: number, seed: number, slots: {optionA: Tier2Slot; optionB: Tier2Slot}): RenderedTurn | null
renderTier1Turn(role: TurnRole, seed: number, input: { pair?: [AuthoredOption, AuthoredOption]; set?: ChallengeSetV2 }): RenderedTurn
fallbackSlotsFor(role: TurnRole, theme: string, seed: number, sceneProps: string[]): {optionA: Tier2Slot; optionB: Tier2Slot}
```
- Tier2 id 규칙: `"t2.q{q}.a"` / `"t2.q{q}.b"`.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeVerbSlot, normalizeNounSlot, renderTier2Turn, renderTier1Turn, fallbackSlotsFor } from "./companionTemplates.ts";
import { goalPairForSeed, challengeSetV2For } from "./companionPalette.ts";

test("normalizeVerbSlot: -자 통과·-기 변환·이모지 제거·불가 null", () => {
  assert.equal(normalizeVerbSlot("나뭇잎 배 띄우자"), "나뭇잎 배 띄우자");
  assert.equal(normalizeVerbSlot("반딧불이 모으기"), "반딧불이 모으자");
  assert.equal(normalizeVerbSlot("✨ 춤추자!"), "춤추자");
  assert.equal(normalizeVerbSlot("손전등"), null); // 명사 단독 차단
});
test("normalizeNounSlot: 한글 종결·길이", () => {
  assert.equal(normalizeNounSlot("커다란 버섯"), "커다란 버섯");
  assert.equal(normalizeNounSlot("mushroom3"), null);
  assert.equal(normalizeNounSlot("아주아주아주아주 길고 긴 버섯 이름"), null);
});
test("renderTier2Turn 탐색: 질문과 카드가 같은 슬롯 — 문법 짝 보장", () => {
  const r = renderTier2Turn("탐색", 2, 0, {
    optionA: { text: "반짝이는 벌레", emoji: "✨" }, optionB: { text: "커다란 버섯", emoji: "🍄" },
  });
  assert.ok(r);
  assert.ok(r!.questionBubble.includes("반짝이는 벌레") && r!.questionBubble.includes("커다란 버섯"));
  assert.ok(/[?？]$/.test(r!.questionBubble));
  assert.equal(r!.choices[0].display, "✨ 반짝이는 벌레 먼저 보자!");
  assert.equal(r!.choices[0].value, "반짝이는 벌레 먼저 보기");
  assert.equal(r!.choices[0].id, "t2.q2.a");
});
test("renderTier2Turn 인사놀이: verb 슬롯", () => {
  const r = renderTier2Turn("인사놀이", 1, 0, {
    optionA: { text: "나뭇잎 배 띄우자", emoji: "🍃" }, optionB: { text: "노래 부르자", emoji: "🎵" },
  });
  assert.equal(r!.choices[1].display, "🎵 노래 부르자!");
  assert.ok(/[?？]$/.test(r!.questionBubble));
});
test("renderTier1Turn 목표선택: 팔레트 저작분 그대로 + 질문에 두 label", () => {
  const pair = goalPairForSeed("adventure", 0);
  const r = renderTier1Turn("목표선택", 0, { pair });
  assert.ok(r.questionBubble.includes(pair[0].label) && r.questionBubble.includes(pair[1].label));
  assert.equal(r.choices[0].display, pair[0].display);
  assert.equal(r.choices[0].id, pair[0].id);
});
test("renderTier1Turn 위기해결: crisisQuestion + solutions", () => {
  const set = challengeSetV2For("adventure", 1, 0);
  const r = renderTier1Turn("위기해결", 0, { set });
  assert.equal(r.questionBubble, set.crisisQuestion);
  assert.equal(r.choices[1].id, set.solutions[1].id);
});
test("fallbackSlotsFor: 항상 유효 슬롯 2개(대본 소품 기반)", () => {
  const s = fallbackSlotsFor("탐색", "adventure", 0, ["나뭇잎", "새"]);
  assert.ok(normalizeNounSlot(s.optionA.text));
  assert.notEqual(s.optionA.text, s.optionB.text);
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/companionTemplates.test.ts` → FAIL

- [ ] **Step 3: 구현**

```ts
// supabase/functions/_shared/prompts/companionTemplates.ts
/**
 * companionTemplates.ts — 질문-선택지 페어 템플릿 렌더러 (문법은 코드가, 슬롯만 LLM).
 * spec 2026-07-06 § ③. 질문 골격은 variationSeed 로테이션 변형 2개씩.
 */
import { josa } from "../koreanJosa.ts";
import type { TurnRole } from "./companionBeats.ts";
import type { AuthoredOption, ChallengeSetV2 } from "./companionPalette.ts";
import { paletteV2For } from "./companionPalette.ts";

export type Tier2Slot = { text: string; emoji: string };
export type RenderedChoice = { display: string; value: string; id: string };
export type RenderedTurn = { questionBubble: string; choices: [RenderedChoice, RenderedChoice] };

const EMOJI_RE = /\p{Extended_Pictographic}|️/gu;

/** "-자" 종결 행동구로 정규화. "-기"→"-자". 정규화 불가(명사 단독 등) → null. */
export function normalizeVerbSlot(raw: string): string | null {
  const t = String(raw ?? "").replace(EMOJI_RE, "").replace(/[!?.~…！？]+$/gu, "").trim();
  if (!t || t.length > 20) return null;
  if (/자$/.test(t)) return t;
  if (/기$/.test(t)) return t.slice(0, -1) + "자";
  return null;
}

/** 한글 종결 명사구(1-12자)로 정규화. 불가 → null. */
export function normalizeNounSlot(raw: string): string | null {
  const t = String(raw ?? "").replace(EMOJI_RE, "").replace(/[!?.~…！？]+$/gu, "").trim();
  if (!t || t.length > 12) return null;
  const c = t.charCodeAt(t.length - 1);
  if (c < 0xac00 || c > 0xd7a3) return null;
  return t;
}

const pick = <T,>(arr: T[], seed: number) => arr[((Math.trunc(seed) % arr.length) + arr.length) % arr.length];

/** Tier2 질문 골격 — role별 변형 2개(시드 로테이션). {A}/{B} = 슬롯. */
const TIER2_Q: Record<string, Array<(A: string, B: string) => string>> = {
  인사놀이: [() => "우리 여기서 뭘 하고 놀까?", () => "우리 지금 뭐부터 해 볼까?"],
  탐색: [(A, B) => `${josa(A, "이랑/랑")} ${B} 중에 뭐부터 볼까?`, (A, B) => `${A}부터 볼까, ${B}부터 볼까?`],
  전진: [() => "이제 어떻게 가 볼까?", () => "어느 쪽으로 가 볼까?"],
  절정축하: [() => "우리 어떻게 축하할까?", () => "신나는데 뭐부터 할까?"],
  여운: [() => "우리 어디서 조금 쉬어 갈까?", () => "쉬면서 뭘 할까?"],
  작별: [() => "헤어지기 전에 마지막으로 뭘 할까?", () => "마지막으로 우리 뭘 하고 헤어질까?"],
};
/** 탐색만 명사 슬롯(둘 다 카드에 그대로), 나머지 Tier2는 verb 슬롯. */
const NOUN_ROLES = new Set<TurnRole>(["탐색"]);

export function renderTier2Turn(
  role: TurnRole, q: number, seed: number,
  slots: { optionA: Tier2Slot; optionB: Tier2Slot },
): RenderedTurn | null {
  const skeletons = TIER2_Q[role];
  if (!skeletons) return null;
  const isNoun = NOUN_ROLES.has(role);
  const a = isNoun ? normalizeNounSlot(slots.optionA.text) : normalizeVerbSlot(slots.optionA.text);
  const b = isNoun ? normalizeNounSlot(slots.optionB.text) : normalizeVerbSlot(slots.optionB.text);
  if (!a || !b || a === b) return null;
  const emojiA = (slots.optionA.emoji || "✨").trim().slice(0, 4);
  const emojiB = (slots.optionB.emoji || "🌟").trim().slice(0, 4);
  const questionBubble = pick(skeletons, seed)(a, b);
  const mk = (text: string, emoji: string, suffix: "a" | "b"): RenderedChoice =>
    isNoun
      ? { display: `${emoji} ${text} 먼저 보자!`, value: `${text} 먼저 보기`, id: `t2.q${q}.${suffix}` }
      : { display: `${emoji} ${text}!`, value: text.replace(/자$/, "기"), id: `t2.q${q}.${suffix}` };
  return { questionBubble, choices: [mk(a, emojiA, "a"), mk(b, emojiB, "b")] };
}

/** Tier1 질문 골격 — 목표/조력자는 label 짝 질문, 위기는 crisisQuestion. */
const TIER1_Q: Record<string, Array<(A: string, B: string) => string>> = {
  목표선택: [(A, B) => `${josa(A, "이랑/랑")} ${B} 중에 뭐부터 해 볼까?`, (A, B) => `우리 오늘 ${A} 할까, ${B} 할까?`],
  조력자선택: [(A, B) => `${josa(A, "이랑/랑")} ${B} 중에 누구랑 같이 갈까?`, (A, B) => `${josa(A, "이랑/랑")} 갈까, ${josa(B, "이랑/랑")} 갈까?`],
};

export function renderTier1Turn(
  role: TurnRole, seed: number,
  input: { pair?: [AuthoredOption, AuthoredOption]; set?: ChallengeSetV2 },
): RenderedTurn {
  if ((role === "목표선택" || role === "조력자선택") && input.pair) {
    const [A, B] = input.pair;
    const questionBubble = pick(TIER1_Q[role], seed)(A.label, B.label);
    return {
      questionBubble,
      choices: [
        { display: A.display, value: A.value, id: A.id },
        { display: B.display, value: B.value, id: B.id },
      ],
    };
  }
  // 위기해결 · 유머위기해결
  const set = input.set!;
  return {
    questionBubble: set.crisisQuestion,
    choices: [
      { display: set.solutions[0].display, value: set.solutions[0].value, id: set.solutions[0].id },
      { display: set.solutions[1].display, value: set.solutions[1].value, id: set.solutions[1].id },
    ],
  };
}

/** 슬롯 폴백(대본 소품·팔레트 기반) — LLM 슬롯 불량/부재 시에도 턴 렌더 항상 가능. */
export function fallbackSlotsFor(
  role: TurnRole, theme: string, seed: number, sceneProps: string[],
): { optionA: Tier2Slot; optionB: Tier2Slot } {
  const props = sceneProps.filter(Boolean);
  const bgs = paletteV2For(theme).backgrounds;
  const nounA = props[0] ?? bgs[seed % bgs.length];
  const nounB = props[1] && props[1] !== nounA ? props[1] : bgs[(seed + 1) % bgs.length];
  if (NOUN_ROLES.has(role)) {
    return { optionA: { text: nounA, emoji: "👀" }, optionB: { text: nounB, emoji: "✨" } };
  }
  const VERB_FALLBACK: Record<string, [string, string]> = {
    인사놀이: ["신나게 둘러보자", "숨바꼭질하자"],
    전진: ["살금살금 가 보자", "폴짝폴짝 뛰어가자"],
    절정축하: ["신나게 춤추자", "만세 부르자"],
    여운: ["잠깐 앉아서 쉬자", "하늘을 올려다보자"],
    작별: ["또 만나자고 약속하자", "꼭 안아 주자"],
  };
  const [va, vb] = VERB_FALLBACK[role] ?? VERB_FALLBACK.전진;
  return { optionA: { text: va, emoji: "🌈" }, optionB: { text: vb, emoji: "⭐" } };
}
```

- [ ] **Step 4: 통과 확인** — `node --test supabase/functions/_shared/prompts/companionTemplates.test.ts` → PASS
- [ ] **Step 5: Commit** — `git add -A supabase/functions/_shared && git commit -m "feat: pair-template renderer — code renders question+choices from slots"`

---

### Task 6: 장면 대본 `companionScenePlan.ts` (타입·validator·default plan·플래너 프롬프트)

**Files:**
- Create: `supabase/functions/_shared/prompts/companionScenePlan.ts`
- Test: `supabase/functions/_shared/prompts/companionScenePlan.test.ts`

**Interfaces:**
- Consumes: `paletteV2For`·`goalPairForSeed`·`challengeSetV2For`(Task 3), `SceneId`(Task 2)
- Produces:
```ts
type PlannedScene = { id: SceneId; turns: [number, number]; role: "도입"|"계기"|"위기"|"절정"|"마무리";
  stage: string; props: string[]; transitionIn: string | null; mood: string;
  goalVariants?: Record<string, { causalLine: string }> };   // S3·S4만, key = goal option id
type ScenePlan = { version: 1; theme: string; variationSeed: number; scenes: PlannedScene[];
  callback: { prop: string; atScene: "S4" } };
buildDefaultScenePlan(theme: string, seed: number): ScenePlan          // 순수 코드 조립, 멱등
validateScenePlan(raw: unknown, theme: string, seed: number): ScenePlan | null  // 구조 슬롯 팔레트 대조, 불량 → null
buildPlannerSystemPrompt(): string
buildPlannerUserPrompt(input: { theme: string; seed: number; heroName: string; heroType: string; childName: string; startBackground: string }): string
sceneForTurn(plan: ScenePlan, q: number): PlannedScene
causalLineFor(plan: ScenePlan, sceneId: SceneId, goalId: string | undefined): string | null
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDefaultScenePlan, validateScenePlan, sceneForTurn, causalLineFor, buildPlannerUserPrompt } from "./companionScenePlan.ts";
import { goalPairForSeed } from "./companionPalette.ts";

test("default plan: 5장면·stage는 팔레트 배경·S1 stage=시드 배경·멱등", () => {
  const p1 = buildDefaultScenePlan("adventure", 2);
  const p2 = buildDefaultScenePlan("adventure", 2);
  assert.deepEqual(p1, p2);
  assert.equal(p1.scenes.length, 5);
  assert.equal(p1.scenes[0].stage, "초록 언덕"); // backgrounds[2]
  assert.equal(p1.scenes[0].transitionIn, null);
});
test("default plan: S3·S4에 goal 후보 2개의 goalVariants + callback prop", () => {
  const p = buildDefaultScenePlan("adventure", 0);
  const [a, b] = goalPairForSeed("adventure", 0);
  for (const sid of ["S3", "S4"] as const) {
    const s = p.scenes.find((x) => x.id === sid)!;
    assert.ok(s.goalVariants?.[a.id]?.causalLine);
    assert.ok(s.goalVariants?.[b.id]?.causalLine);
  }
  assert.ok(p.callback.prop.length >= 1);
});
test("validateScenePlan: 유효 plan 통과, stage 발명·장면 수 불량 거부", () => {
  const ok = buildDefaultScenePlan("magic", 1);
  assert.ok(validateScenePlan(ok, "magic", 1));
  const badStage = JSON.parse(JSON.stringify(ok));
  badStage.scenes[1].stage = "우주 정거장";
  assert.equal(validateScenePlan(badStage, "magic", 1), null);
  assert.equal(validateScenePlan({ scenes: [] }, "magic", 1), null);
  assert.equal(validateScenePlan("문자열", "magic", 1), null);
});
test("sceneForTurn·causalLineFor", () => {
  const p = buildDefaultScenePlan("adventure", 0);
  assert.equal(sceneForTurn(p, 5).id, "S3");
  assert.equal(sceneForTurn(p, 99).id, "S1"); // 폴백
  const [a] = goalPairForSeed("adventure", 0);
  assert.ok(causalLineFor(p, "S3", a.id));
  assert.equal(causalLineFor(p, "S1", a.id), null);
});
test("플래너 user 프롬프트에 후보·배경·규칙 포함", () => {
  const up = buildPlannerUserPrompt({ theme: "adventure", seed: 0, heroName: "코코", heroType: "토끼", childName: "지은", startBackground: "숲속 산책길" });
  assert.ok(up.includes("숲속 산책길") && up.includes("보물"));
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/companionScenePlan.test.ts` → FAIL

- [ ] **Step 3: 구현**

```ts
// supabase/functions/_shared/prompts/companionScenePlan.ts
/**
 * companionScenePlan.ts — 세션 장면 대본(ground truth): 플래너 프롬프트·validator·default plan.
 * spec 2026-07-06 § ①. 플래너는 팔레트 요소의 선택·배열·연결만(발명 금지 — validator가 거부).
 */
import type { SceneId } from "./companionBeats.ts";
import { paletteV2For, goalPairForSeed, challengeSetV2For, goalIndexFromId } from "./companionPalette.ts";

export type PlannedScene = {
  id: SceneId; turns: [number, number]; role: "도입" | "계기" | "위기" | "절정" | "마무리";
  stage: string; props: string[]; transitionIn: string | null; mood: string;
  goalVariants?: Record<string, { causalLine: string }>;
};
export type ScenePlan = {
  version: 1; theme: string; variationSeed: number;
  scenes: PlannedScene[]; callback: { prop: string; atScene: "S4" };
};

const SCENE_SKELETON: Array<{ id: SceneId; turns: [number, number]; role: PlannedScene["role"]; mood: string }> = [
  { id: "S1", turns: [1, 2],  role: "도입",   mood: "설렘" },
  { id: "S2", turns: [3, 4],  role: "계기",   mood: "두근두근" },
  { id: "S3", turns: [5, 6],  role: "위기",   mood: "조마조마" },
  { id: "S4", turns: [7, 8],  role: "절정",   mood: "신남" },
  { id: "S5", turns: [9, 10], role: "마무리", mood: "포근함" },
];

/** 순수 코드 default plan — 플래너 실패 시 fail-open 바닥(멱등). */
export function buildDefaultScenePlan(theme: string, seed: number): ScenePlan {
  const p = paletteV2For(theme);
  const n = p.backgrounds.length;
  const s = ((Math.trunc(seed) % n) + n) % n;
  const [gA, gB] = goalPairForSeed(theme, seed);
  const stageAt = (i: number) => p.backgrounds[(s + i) % n];
  const variants = (which: 0 | 1) => {
    const out: Record<string, { causalLine: string }> = {};
    for (const gopt of [gA, gB]) {
      const gi = goalIndexFromId(gopt.id) ?? 0;
      const set = challengeSetV2For(theme, gi, which);
      out[gopt.id] = which === 0
        ? { causalLine: `${gopt.label}을(를) 향해 가던 길에 문제가 생겼어 — ${set.crisis}` }
        : { causalLine: `${gopt.label}이(가) 코앞인데 마지막 문제가 나타났어 — ${set.crisis}` };
    }
    return out;
  };
  const firstProp = p.challengeSets[0].solutions[0].item;
  const scenes: PlannedScene[] = SCENE_SKELETON.map((sk, i) => ({
    ...sk,
    stage: i <= 1 ? stageAt(0) : i === 4 ? stageAt(0) : stageAt(i - 1),
    props: i === 0 ? [firstProp] : [],
    transitionIn: i === 0 ? null : "우리가 한 걸음 더 나아가니까, 새로운 장면이 눈앞에 펼쳐졌어",
    ...(sk.id === "S3" ? { goalVariants: variants(0) } : {}),
    ...(sk.id === "S4" ? { goalVariants: variants(1) } : {}),
  }));
  return { version: 1, theme, variationSeed: seed, scenes, callback: { prop: firstProp, atScene: "S4" } };
}

/** 구조 슬롯을 팔레트와 대조 — 통과 시 정규화된 plan, 불량 시 null(호출자가 default로 폴백). */
export function validateScenePlan(raw: unknown, theme: string, seed: number): ScenePlan | null {
  if (!raw || typeof raw !== "object") return null;
  const plan = raw as ScenePlan;
  if (!Array.isArray(plan.scenes) || plan.scenes.length !== 5) return null;
  const p = paletteV2For(theme);
  const [gA, gB] = goalPairForSeed(theme, seed);
  for (let i = 0; i < 5; i++) {
    const sc = plan.scenes[i];
    const sk = SCENE_SKELETON[i];
    if (!sc || sc.id !== sk.id) return null;
    if (typeof sc.stage !== "string" || !p.backgrounds.includes(sc.stage)) return null;
    if (sc.transitionIn !== null && (typeof sc.transitionIn !== "string" || sc.transitionIn.length > 80)) return null;
    if (!Array.isArray(sc.props) || sc.props.some((x) => typeof x !== "string") || sc.props.length > 3) return null;
    if (sk.id === "S3" || sk.id === "S4") {
      const gv = sc.goalVariants;
      if (!gv || !gv[gA.id]?.causalLine || !gv[gB.id]?.causalLine) return null;
      if (String(gv[gA.id].causalLine).length > 100 || String(gv[gB.id].causalLine).length > 100) return null;
    }
    // 스켈레톤 필드 정규화(turns·role·mood는 코드가 진실)
    sc.turns = sk.turns; sc.role = sk.role; sc.mood = typeof sc.mood === "string" && sc.mood ? sc.mood : sk.mood;
  }
  const cb = (plan as { callback?: { prop?: unknown } }).callback;
  const prop = typeof cb?.prop === "string" && cb.prop.trim() ? cb.prop.trim() : buildDefaultScenePlan(theme, seed).callback.prop;
  return { version: 1, theme, variationSeed: seed, scenes: plan.scenes, callback: { prop, atScene: "S4" } };
}

export function sceneForTurn(plan: ScenePlan, q: number): PlannedScene {
  return plan.scenes.find((s) => q >= s.turns[0] && q <= s.turns[1]) ?? plan.scenes[0];
}
export function causalLineFor(plan: ScenePlan, sceneId: SceneId, goalId: string | undefined): string | null {
  if (!goalId) return null;
  const sc = plan.scenes.find((s) => s.id === sceneId);
  return sc?.goalVariants?.[goalId]?.causalLine ?? null;
}

// ── 플래너 프롬프트 (세션 1콜, json_object) ──
export function buildPlannerSystemPrompt(): string {
  return `너는 4-6세 아이 그림책의 장면 설계자야. 주어진 재료(배경·목표 후보·위기 세트)만 사용해 5장면 대본 JSON을 만든다.
규칙: ① 새 인물·장소·소품 발명 금지 — 준 재료만 배열·연결. ② transitionIn = 직전 장면의 결과를 새 장면으로 잇는 한 문장(80자 이내, 반말, 공포 0). ③ causalLine = "이 목표를 쫓다 보니 왜 이 위기를 만나는지" 한 문장(100자 이내). ④ 오직 JSON만 출력.
출력 스키마: {"scenes":[{"id":"S1","stage":"<배경 중 하나>","props":["<소품0-3개>"],"transitionIn":null,"mood":"<한 단어>"},{"id":"S2","stage":"...","transitionIn":"...","props":[],"mood":"..."},{"id":"S3","stage":"...","transitionIn":"...","props":[],"mood":"...","goalVariants":{"<goalIdA>":{"causalLine":"..."},"<goalIdB>":{"causalLine":"..."}}},{"id":"S4",...같은 형식...},{"id":"S5","stage":"...","transitionIn":"...","props":[],"mood":"..."}],"callback":{"prop":"<S1-S2에 등장시킨 소품 1개>","atScene":"S4"}}`;
}
export function buildPlannerUserPrompt(input: {
  theme: string; seed: number; heroName: string; heroType: string; childName: string; startBackground: string;
}): string {
  const { theme, seed, heroName, heroType, childName, startBackground } = input;
  const p = paletteV2For(theme);
  const [gA, gB] = goalPairForSeed(theme, seed);
  const giA = goalIndexFromId(gA.id) ?? 0, giB = goalIndexFromId(gB.id) ?? 0;
  const setLine = (gid: string, gi: number) =>
    `- ${gid}: 위기1="${challengeSetV2For(theme, gi, 0).crisis}" · 위기2="${challengeSetV2For(theme, gi, 1).crisis}"`;
  return `주인공: ${heroName}(${heroType}) · 아이: ${childName} · 테마: ${theme}
배경 목록(이 중에서만): ${p.backgrounds.join(" · ")}
S1 배경은 반드시 "${startBackground}" (이미 확정).
목표 후보 2개(아이가 S2에서 선택): ${gA.id}="${gA.label}" · ${gB.id}="${gB.label}"
목표별 위기(순서 고정 — 위기1은 S3, 위기2는 S4):
${setLine(gA.id, giA)}
${setLine(gB.id, giB)}
S3·S4의 goalVariants에 두 목표 각각의 causalLine을 써줘. 장면 배경은 이웃하게 자연스럽게 이동. S5는 S1 배경으로 돌아와 마무리해도 좋아.`;
}
```

- [ ] **Step 4: 통과 확인** — `node --test supabase/functions/_shared/prompts/companionScenePlan.test.ts` → PASS
- [ ] **Step 5: Commit** — `git add -A supabase/functions/_shared/prompts && git commit -m "feat: scene plan — planner prompts, validator, deterministic default plan"`

---

### Task 7: 게임 상태 v2 — optionId resolve + mustInclude 재작성

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionGameState.ts`
- Test: `supabase/functions/_shared/prompts/companionGameState.test.ts` (추가)

**Interfaces:**
- Consumes: `SCENES_SPROUT/turnFor`(Task 2), `optionById/goalIndexFromId/paletteV2For`(Task 3)
- Produces (기존 export 유지 + 신규):
```ts
type QaPair = { question: string; answer: string; optionId?: string };
type GameStateV2 = GameState & { goalId?: string; helperId?: string; solutionIds: string[] };
deriveGameStateV2(previousAnswers: QaPair[], theme: string, variationSeed?: number): GameStateV2
deriveInjectedMustIncludeV2(previousAnswers: QaPair[], theme: string, variationSeed?: number): string[]
```
- resolve 규칙: optionId 있으면 id로(goal=`*.goal.*`·helper=`*.helper.*`·solution=`*.cs*.s*`), 없으면 기존 텍스트 매칭 폴백(레거시 세션).

- [ ] **Step 1: 실패하는 테스트 추가**

```ts
import { deriveGameStateV2, deriveInjectedMustIncludeV2 } from "./companionGameState.ts";
import { PALETTES_V2 } from "./companionPalette.ts";

const A = PALETTES_V2.adventure;
const answersUpTo = (n: number) => [
  { question: "숲속 산책길이야! 뭘 하고 놀까?", answer: "나뭇잎 배 띄우기", optionId: "t2.q1.a" },
  { question: "뭐부터 볼까?", answer: "반짝이는 벌레 먼저 보기", optionId: "t2.q2.a" },
  { question: "뭐부터 해 볼까?", answer: A.goals[1].value, optionId: A.goals[1].id },
  { question: "누구랑 같이 갈까?", answer: A.helpers[2].value, optionId: A.helpers[2].id },
  { question: A.challengeSets[1].crisisQuestion, answer: A.challengeSets[1].solutions[0].value, optionId: A.challengeSets[1].solutions[0].id },
].slice(0, n);

test("V2: optionId로 goal/helper/solution resolve", () => {
  const s = deriveGameStateV2(answersUpTo(5), "adventure", 0);
  assert.equal(s.goalId, "adventure.goal.1");
  assert.equal(s.goal, A.goals[1].label);         // goal 텍스트 = label(명사형)
  assert.equal(s.helperId, "adventure.helper.2");
  assert.deepEqual(s.solutionIds, ["adventure.cs1.s0"]);
});
test("V2: optionId 없으면 레거시 텍스트 매칭 폴백(기존 세션 안전)", () => {
  const legacy = [
    { question: "숲속 산책길!", answer: "숨은 보물 찾기" },
    { question: "뭘까?", answer: "반짝반짝" },
    { question: "골라!", answer: "보물 찾기" },   // 구 GOAL_HINT verbatim
  ];
  const s = deriveGameStateV2(legacy, "adventure", 0);
  assert.equal(s.goal, "보물 찾기");
  assert.equal(s.goalId, undefined);
});
test("V2 mustInclude: [배경, goal.label, helper.label, item...] — ID 직조회·중복 제거", () => {
  const mi = deriveInjectedMustIncludeV2(answersUpTo(5), "adventure", 0);
  assert.ok(mi.includes("숲속 산책길"));
  assert.ok(mi.includes(A.goals[1].label));
  assert.ok(mi.includes(A.helpers[2].label));
  assert.ok(mi.includes(A.challengeSets[1].solutions[0].item));
  assert.equal(new Set(mi).size, mi.length);
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/companionGameState.test.ts` → FAIL

- [ ] **Step 3: 구현** (파일 끝에 추가 — 기존 함수 무수정)

```ts
// ── [장면 대본 재설계] V2 — optionId 기반 resolve. spec 2026-07-06 § ④ ──
import { turnFor } from "./companionBeats.ts";
import { optionById, goalIndexFromId, paletteV2For, challengeSetV2For } from "./companionPalette.ts";
import type { AuthoredOption, AuthoredSolution } from "./companionPalette.ts";

export type QaPair = { question: string; answer: string; optionId?: string };
export type GameStateV2 = GameState & { goalId?: string; helperId?: string; solutionIds: string[] };

export function deriveGameStateV2(previousAnswers: QaPair[], theme: string, variationSeed = 0): GameStateV2 {
  // 레거시 파생을 바닥으로 깔고(배경 역파생·텍스트 매칭 폴백 포함) id가 있으면 덮어쓴다.
  const base = deriveGameState(previousAnswers, theme, variationSeed);
  let goalId: string | undefined, helperId: string | undefined;
  let goal = base.goal, helper = base.helper;
  const solutionIds: string[] = [];
  for (let i = 0; i < previousAnswers.length; i++) {
    const id = previousAnswers[i]?.optionId ?? "";
    if (/\.goal\.\d$/.test(id)) {
      goalId = id;
      goal = (optionById(id) as AuthoredOption | undefined)?.label ?? previousAnswers[i].answer;
    } else if (/\.helper\.\d$/.test(id)) {
      helperId = id;
      helper = (optionById(id) as AuthoredOption | undefined)?.label ?? previousAnswers[i].answer;
    } else if (/\.cs\d\.s[01]$/.test(id)) {
      solutionIds.push(id);
    }
  }
  return { ...base, goal, helper, goalId, helperId, solutionIds };
}

/** V2 mustInclude — 팔레트 ID 직조회(휴리스틱 제거). optionId 없는 레거시는 기존 함수로 위임. */
export function deriveInjectedMustIncludeV2(previousAnswers: QaPair[], theme: string, variationSeed = 0): string[] {
  const hasIds = previousAnswers.some((a) => a?.optionId);
  if (!hasIds) return deriveInjectedMustInclude(previousAnswers, theme, variationSeed);
  const s = deriveGameStateV2(previousAnswers, theme, variationSeed);
  const items = s.solutionIds
    .map((id) => (optionById(id) as AuthoredSolution | undefined)?.item)
    .filter((x): x is string => Boolean(x));
  // 위기 미도달분은 결정론 페어링으로 보충(부분 게임 OK — 기존 동작 계승)
  const gi = s.goalId ? goalIndexFromId(s.goalId) ?? 0 : 0;
  while (items.length < 2) items.push(challengeSetV2For(theme, gi, items.length as 0 | 1).solutions[0].item);
  const candidates = [s.background, s.goal, s.helper, ...items].filter((x): x is string => Boolean(x));
  const seen = new Set<string>();
  return candidates.filter((c) => (seen.has(c) ? false : (seen.add(c), true)));
}
```

- [ ] **Step 4: 통과 확인** — `node --test supabase/functions/_shared/prompts/companionGameState.test.ts` → PASS
- [ ] **Step 5: Commit** — `git commit -am "feat: gamestate v2 — optionId resolve + deterministic mustInclude"`

---

### Task 8: companionQuestion v2 — static base(say+slots 계약) + 얇은 턴 가이드

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` (신규 함수 추가 — 기존 `buildCompanionSystemBase`·`buildCompanionTurnGuide`는 Task 13에서 제거)
- Test: `supabase/functions/_shared/prompts/companionQuestion.test.ts` (추가)

**Interfaces:**
- Consumes: `turnFor/TurnRole`(T2) · `goalPairForSeed/helperPairForSeed/challengeSetV2For`(T3) · `ScenePlan/sceneForTurn/causalLineFor`(T6) · `GameStateV2`(T7) · `renderCompanionRecent`(기존 유지)
- Produces:
```ts
buildCompanionSystemBaseV2(): string    // ≥1024토큰 프리픽스. 출력 계약 {say:[], slots?:{optionA,optionB}}
buildCompanionTurnGuideV2(input: {
  questionNumber: number; heroName: string; childName: string; theme: string;
  plan: ScenePlan; state: GameStateV2; variationSeed: number;
}): string
```

- [ ] **Step 1: 실패하는 테스트 추가**

```ts
import { buildCompanionSystemBaseV2, buildCompanionTurnGuideV2 } from "./companionQuestion.ts";
import { buildDefaultScenePlan } from "./companionScenePlan.ts";
import { deriveGameStateV2 } from "./companionGameState.ts";

test("V2 static base: 캐싱 프리픽스 하한(한글 1자≈1토큰 근사, 1600자 플로어) + 계약 키워드", () => {
  const base = buildCompanionSystemBaseV2();
  assert.ok(base.length >= 1600, `${base.length}자 — D5 캐싱 하한 미달 위험`);
  for (const kw of ["say", "slots", "물음표", "1인칭", "JSON"]) assert.ok(base.includes(kw), kw);
});
test("V2 turn guide: 장면 컨텍스트 주입 + 비트 강제 셋업 부재", () => {
  const plan = buildDefaultScenePlan("adventure", 0);
  const state = deriveGameStateV2([], "adventure", 0);
  const g1 = buildCompanionTurnGuideV2({ questionNumber: 1, heroName: "코코", childName: "지은", theme: "adventure", plan, state, variationSeed: 0 });
  assert.ok(g1.includes(plan.scenes[0].stage));
  assert.ok(!g1.includes("웃긴 생각")); // 구 강제 셋업 지시 제거 확인
});
test("V2 turn guide Q5(Tier1 위기): 위기·causalLine·슬롯 지시 없음", () => {
  const plan = buildDefaultScenePlan("adventure", 0);
  const answers = [
    { question: "q1", answer: "a1" }, { question: "q2", answer: "a2" },
    { question: "q3", answer: "보물 찾기", optionId: "adventure.goal.0" },
    { question: "q4", answer: "강아지랑 함께 가기", optionId: "adventure.helper.0" },
  ];
  const state = deriveGameStateV2(answers, "adventure", 0);
  const g5 = buildCompanionTurnGuideV2({ questionNumber: 5, heroName: "코코", childName: "지은", theme: "adventure", plan, state, variationSeed: 0 });
  assert.ok(g5.includes("진흙")); // goal.0 → cs0 위기
  assert.ok(g5.includes("slots를 출력하지 마")); // Tier1은 슬롯 없음
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/companionQuestion.test.ts` → FAIL

- [ ] **Step 3: 구현** (파일 끝에 추가)

```ts
// ── [장면 대본 재설계] V2 — say+slots 계약. 질문·선택지는 코드 렌더(companionTemplates). ──
import { turnFor } from "./companionBeats.ts";
import type { ScenePlan } from "./companionScenePlan.ts";
import { sceneForTurn, causalLineFor } from "./companionScenePlan.ts";
import type { GameStateV2 } from "./companionGameState.ts";
import { goalPairForSeed, helperPairForSeed, challengeSetV2For, goalIndexFromId, JOKE_HINT } from "./companionPalette.ts";

export function buildCompanionSystemBaseV2(): string {
  return `너는 아이와 한국어 반말로 이야기 속 모험을 함께하는 **주인공 본인**이야. 이 system prompt는 companion 모드 공통 정적 베이스다. 캐릭터·아이 이름·이번 장면 정보는 user 메시지에서 받는다.

## 정체성 (절대 규칙)
- **너 = 이야기 속 주인공 1인칭.** 관찰자·내레이터·사회자 절대 아님. **3인칭 서술 절대 금지** — 네 캐릭터 이름을 3인칭 주어로 쓰지 마("루비는 ~했어" 금지). 오직 1인칭("나 ~해")만.
- **아이 = 함께 모험하는 동료(단짝).** 아이가 고른 갈래는 **우리의 결정** — '우리 ~하자' 화법. 선택이 통하면 **"네 덕분이야!"**로 공을 돌려.
- **아이를 이름으로 불러라** (user가 준 아이 이름). 매 턴 최소 한 번 다정하게 호명.
- **메타·시스템 언어 금지**: "이제 마지막 질문이야"·"다음 단계" 등 이야기 밖 멘트 절대 금지.

## say 계약 — 장면 버블 1-2개 (질문은 네가 만들지 않는다!)
say는 **문자열 버블의 배열**(1-2개)이야. 각 원소 = 아이 화면에 순서대로 뜨는 짧은 대사 한 덩어리. **질문 버블은 시스템이 따로 붙인다 — say에 물음표(?) 절대 금지.**
1. **첫 버블 = 직전 선택의 결과+감정** — 직전 선택이 세계를 바꾼 **결과**를 인과 신호어('~하니까'·'그러자')로 먼저 말하고 감정을 얹어("우리가 자장가를 부르니까 아기 곰이 쿨쿨 잠들었어! 네 덕분이야!"). **단, 새 사건이 선택 때문이 아니면 '~하니까' 금지** — '~하던 그때'·'바로 그때'로 이어. **이미 이룬 일을 다시 하려 들지 마.**
2. **둘째 버블(있으면) = 지금 장면** — 1인칭 현재로, 버블 하나 = 사건 하나. user가 준 장면 정보(무대·소품·이음새) 안에서만 그려 — **새 인물·장소·물건을 지어내지 마.**
- **의성어·의태어 풍부하게**(콩닥콩닥·살금살금·폴짝폴짝·둥실둥실·사르르 등) — 같은 의성어 두 턴 연속 금지. 각 버블 **40자 이내**.
- 옛날이야기식 서술("어느 날 ~였어") 금지 — 지금 벌어지는 1인칭 현재로. 공포·실패·위협·비난 0. 무서운 존재도 놀이처럼 귀엽게.

## slots 계약 (user가 "슬롯 필요"라고 지시한 턴만)
slots = {"optionA": {"text": "...", "emoji": "🌟"}, "optionB": {"text": "...", "emoji": "✨"}}.
- **noun 슬롯**(지시가 '명사'일 때): 장면에 보이는 **구체 명사구**(한글로 끝, 12자 이내). 두 슬롯의 대상은 **say 버블에 먼저 등장**시켜("반짝이는 벌레"를 카드로 주려면 say에서 먼저 보여줘).
- **verb 슬롯**(지시가 '행동'일 때): 지금 장면에서 우리가 할 수 있는 **신나는 행동**, 반드시 **'-자'로 끝나는 청유형**("나뭇잎 배 띄우자"). 명사 단독 금지.
- 두 슬롯은 서로 달라야 하고, 직전 턴들에 아이가 이미 고른 행동·대상의 재탕 금지.
- emoji = 딱 1개.
- user가 "slots를 출력하지 마"라고 하면 slots 키 자체를 넣지 마.

## 출력 계약 (반드시 이 JSON만)
{"say": ["<버블1>", "<버블2(선택)>"], "slots": {"optionA": {"text": "...", "emoji": "..."}, "optionB": {"text": "...", "emoji": "..."}}}
- **오직 이 JSON 하나만 출력.** JSON 밖 텍스트·마크다운·코드펜스·설명 절대 금지. say 원소에 물음표 금지(질문은 시스템 몫).`;
}

export function buildCompanionTurnGuideV2(input: {
  questionNumber: number; heroName: string; childName: string; theme: string;
  plan: ScenePlan; state: GameStateV2; variationSeed: number;
}): string {
  const { questionNumber: q, heroName, childName, theme, plan, state, variationSeed } = input;
  const hero = (heroName || "주인공").trim();
  const child = (childName || "친구").trim();
  const turn = turnFor(q);
  const scene = sceneForTurn(plan, q);
  const lines: string[] = [];
  lines.push(`[이번 턴 Q${q} · 장면 ${scene.id}(${scene.role}) · ${turn.role}] 너는 '${hero}'야. 아이 이름은 '${child}'야. ${themeAnchor(theme)}`);
  lines.push(`지금 무대 = ${scene.stage}. 무대·분위기(${scene.mood}) 밖으로 나가지 마.${scene.props.length ? ` 이 장면의 소품: ${scene.props.join(" · ")}.` : ""}`);
  // 장면 첫 턴 + 이음새: 대본의 transition을 첫/둘째 버블에 자연스럽게 녹여라.
  const isSceneOpen = q === scene.turns[0];
  if (isSceneOpen && scene.transitionIn) lines.push(`· [장면 이음새] 이번 턴 버블에 이 연결을 자연스럽게 녹여: "${scene.transitionIn}"`);
  // goal 인과(위기 장면): 아이가 고른 goal의 causalLine.
  const causal = causalLineFor(plan, scene.id, state.goalId);
  if (causal && isSceneOpen && (scene.id === "S3" || scene.id === "S4")) lines.push(`· [위기 인과] 위기는 이렇게 등장해: "${causal}"`);
  if (state.goal) lines.push(`· ${child}가 고른 목표: "${state.goal}" — 모든 장면은 이 목표를 향해 간다.`);
  if (state.helper) lines.push(`· 함께하는 친구: "${state.helper}" — 곁에 있게 그려.`);
  if (state.lastChoice) lines.push(`· 직전에 아이가 고른 것: "${state.lastChoice.slice(0, 30)}" — 첫 버블은 반드시 이 선택의 결과로 열어.`);
  // Chekhov 콜백(절정 축하 턴)
  if (turn.role === "절정축하") lines.push(`· [콜백] 처음에 나왔던 "${plan.callback.prop}"를 축하 장면에 다시 등장시켜.`);
  // 역할별 버블 지시 + 슬롯 지시
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
  switch (turn.role) {
    case "인사놀이":
      lines.push(`· 첫 인사 턴: "안녕 ${child}아! 나는 ${hero}야!" 반갑게 인사하고 무대 이름 '${scene.stage}'를 그대로 한 번 말하면서 1인칭으로 생생히 소개해.`);
      lines.push(`· **슬롯 필요(행동)**: 지금 여기서 하고 놀 신나는 행동 2개.`);
      break;
    case "탐색":
      lines.push(`· 무대를 둘러보다 궁금한 것 **두 개**가 눈에 들어와 — 버블에서 둘 다 구체 명사로 먼저 보여줘.`);
      lines.push(`· **슬롯 필요(명사)**: 그 두 궁금거리.`);
      break;
    case "목표선택": {
      const [A, B] = goalPairForSeed(theme, variationSeed);
      lines.push(`· 탐색하다가 두 가지 모험거리가 눈에 확 띄었어 — "${A.label}"와 "${B.label}"가 장면에 자연스럽게 보이게 버블을 써. (질문·카드는 시스템이 붙인다.)`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "조력자선택": {
      const [A, B] = helperPairForSeed(theme, variationSeed);
      lines.push(`· 누군가 반갑게 나타났어! "${A.label}"와 "${B.label}" 둘 다 버블에 등장시켜 콩닥콩닥 설레게 소개해. 새 이름 붙이지 말고 종류로 불러.`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "위기해결": {
      const set = challengeSetV2For(theme, gi, 0);
      lines.push(`· 갑자기 문제야: **${set.crisis}**. 위기 성격에 맞는 조마조마로 아이에게 기대 — 무섭지 않은 위기에 '무서워' 금지. (해결 카드는 시스템이 붙인다.)`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "전진":
      lines.push(`· **위기는 방금 아이의 선택으로 풀렸어** — 첫 버블에서 어떻게 풀렸는지 반전으로 말하고, 목표를 향해 반 걸음 나아가는 장면을 그려. 새 사건 금지.`);
      lines.push(`· **슬롯 필요(행동)**: 목표 쪽으로 나아가는 방법 2개(장면에 보이는 것들로).`);
      break;
    case "유머위기해결": {
      const set = challengeSetV2For(theme, gi, 1);
      const jokes = (JOKE_HINT as Record<string, string>)[theme] ?? JOKE_HINT.adventure;
      const joke = jokes.split("·")[variationSeed % 4]?.trim() ?? "";
      lines.push(`· 마지막 문제야: **${set.crisis}**. 이번엔 **웃긴 분위기**로 — 버블에 이 장난 기운을 살짝 녹여도 좋아(변형 OK): "${joke}". (해결 카드는 시스템이 붙인다.)`);
      lines.push(`· slots를 출력하지 마.`);
      break;
    }
    case "절정축하":
      lines.push(`· 드디어 ${state.goal ? `"${state.goal}"를 ` : "목표를 "}이뤄냈어!! 첫 버블에서 벅찬 기쁨을 터뜨려 — "우리가 해냈어, ${child}아!!"`);
      lines.push(`· **슬롯 필요(행동)**: 함께 기뻐하는 축하 행동 2개.`);
      break;
    case "여운":
      lines.push(`· **목표는 이미 이뤘어 — 다시 하려 들지 마.** 성취 뒤의 포근한 여운·뿌듯함을 그려.`);
      lines.push(`· **슬롯 필요(행동)**: 여운을 즐기는 따뜻한 행동 2개.`);
      break;
    case "작별":
      lines.push(`· 마지막 턴. 새 모험 제안 절대 금지. 오늘 함께한 걸 따뜻하게 되짚고 뭉클하게. ("또 만나자" 류 인사는 카드가 담당 — 버블은 회상과 고마움.)`);
      lines.push(`· **슬롯 필요(행동)**: 헤어지기 전 마지막으로 함께 하는 행동 2개.`);
      break;
  }
  return lines.join("\n");
}
```

- [ ] **Step 4: 통과 확인** — `node --test supabase/functions/_shared/prompts/companionQuestion.test.ts` → PASS. base 길이가 1600자 미만이면 규칙 문구를 보강해 충족(삭제로 맞추지 말 것).
- [ ] **Step 5: Commit** — `git commit -am "feat: companion prompt v2 — say+slots contract, scene-script turn guide"`

---

### Task 9: 검증 v2 — `validateCompanionSayV2` + 슬롯 파서

**Files:**
- Modify: `supabase/functions/_shared/storyQuestionValidation.ts` (신규 함수 추가 — 기존 `validateCompanionOutput` 무수정)
- Test: `supabase/functions/_shared/storyQuestionValidation.test.ts` (추가; 기존 테스트 파일 위치 확인 후 동일 파일에)

**Interfaces:**
- Consumes: `normalizeVerbSlot/normalizeNounSlot`(T5)
- Produces:
```ts
validateCompanionSayV2(say: string[], heroName: string, opts: { lastAnswer?: string }): { valid: boolean; issues: string[] }
// 검사: 1-2개 · 물음표 0개(전 버블) · 3인칭 금지(기존 isThirdPersonSubject 재사용) · [R1] lastAnswer stem 반영
parseSlots(raw: unknown, kind: "noun"|"verb"): { optionA: {text:string; emoji:string}; optionB: {text:string; emoji:string} } | null
// normalize 후 둘 다 유효+서로 다르면 반환, 아니면 null(→ fallbackSlotsFor)
```

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
import { validateCompanionSayV2, parseSlots } from "./storyQuestionValidation.ts";

test("sayV2: 물음표 금지·1-2개·R1 stem", () => {
  assert.equal(validateCompanionSayV2(["우리가 자장가를 부르니까 곰이 쿨쿨 잠들었어!"], "코코", { lastAnswer: "자장가를 불러서 곰을 재우기" }).valid, true);
  // 알려진 한계(V1 동일): lastAnswer의 2자+ stem 미에코 시 정상 문장도 거부 → retry 유도
  assert.equal(validateCompanionSayV2(["곰이 잠들었어!"], "코코", { lastAnswer: "자장가를 불러서 곰을 재우기" }).valid, false);
  assert.equal(validateCompanionSayV2(["뭐가 있을까?"], "코코", {}).valid, false);          // 물음표
  assert.equal(validateCompanionSayV2([], "코코", {}).valid, false);                        // 빈 배열
  assert.equal(validateCompanionSayV2(["a","b","c"], "코코", {}).valid, false);             // 3개
  assert.equal(validateCompanionSayV2(["코코는 웃었어!"], "코코", {}).valid, false);        // 3인칭 (검출기 동사 어휘 내)
  assert.equal(validateCompanionSayV2(["신나는 아침이야!"], "코코", { lastAnswer: "자장가 부르기" }).valid, false); // stem 미반영
});
test("parseSlots: verb 정규화·불량 null", () => {
  const ok = parseSlots({ optionA: { text: "노래 부르기", emoji: "🎵" }, optionB: { text: "춤추자", emoji: "💃" } }, "verb");
  assert.equal(ok?.optionA.text, "노래 부르자");
  assert.equal(parseSlots({ optionA: { text: "손전등", emoji: "🔦" }, optionB: { text: "춤추자", emoji: "" } }, "verb"), null);
  assert.equal(parseSlots(null, "noun"), null);
});
```

- [ ] **Step 2: 실패 확인** → FAIL
- [ ] **Step 3: 구현** (파일 끝에 추가; `isThirdPersonSubject`·`companionCoreStems`는 파일 내 기존 것 재사용)

```ts
// ── [장면 대본 재설계] V2 — say(장면 버블만)·슬롯 검증. 질문·선택지는 코드 렌더라 검증 불요. ──
import { normalizeVerbSlot, normalizeNounSlot } from "./prompts/companionTemplates.ts";

export function validateCompanionSayV2(
  say: string[], heroName: string, opts: { lastAnswer?: string },
): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  if (!Array.isArray(say) || say.length < 1 || say.length > 2) {
    issues.push(`say 버블 1-2개 필요 (현재 ${Array.isArray(say) ? say.length : 0}개)`);
  }
  for (let i = 0; i < (say?.length ?? 0); i++) {
    if (/[?？]/.test(say[i])) issues.push(`버블${i + 1}에 물음표 — 질문은 시스템이 붙인다, say는 서술만`);
    if (say[i].length > 60) issues.push(`버블${i + 1} 60자 초과 — 40자 이내로 짧게`);
  }
  const joined = (say ?? []).join(" ");
  if (isThirdPersonSubject(joined, heroName)) {
    issues.push(`3인칭 서술 금지 — '${heroName}는/가'가 아니라 1인칭으로`);
  }
  const last = (opts.lastAnswer ?? "").trim();
  if (last) {
    const stems = companionCoreStems(last);
    if (stems.length > 0 && !stems.some((s) => joined.includes(s))) {
      issues.push(`첫 버블이 직전 선택("${last.slice(0, 20)}")의 결과를 반영해야 함 — 핵심어를 넣어 인과로 열어`);
    }
  }
  return { valid: issues.length === 0, issues };
}

export function parseSlots(
  raw: unknown, kind: "noun" | "verb",
): { optionA: { text: string; emoji: string }; optionB: { text: string; emoji: string } } | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as { optionA?: { text?: unknown; emoji?: unknown }; optionB?: { text?: unknown; emoji?: unknown } };
  const norm = kind === "noun" ? normalizeNounSlot : normalizeVerbSlot;
  const a = norm(String(rec.optionA?.text ?? ""));
  const b = norm(String(rec.optionB?.text ?? ""));
  if (!a || !b || a === b) return null;
  const emoji = (v: unknown, fb: string) => {
    const s = String(v ?? "").trim();
    return /\p{Extended_Pictographic}/u.test(s) ? [...s][0] ?? fb : fb;
  };
  return {
    optionA: { text: a, emoji: emoji(rec.optionA?.emoji, "🌟") },
    optionB: { text: b, emoji: emoji(rec.optionB?.emoji, "✨") },
  };
}
```

- [ ] **Step 4: 통과 확인** → PASS. **Step 5: Commit** — `git commit -am "feat: v2 say/slot validation with deterministic slot repair"`

---

### Task 10: `story-questions` 배선 — planOnly 모드 + 턴 조립 + 완전 폴백 + 스키마

**Files:**
- Modify: `supabase/functions/_shared/validateRequestBody.ts` (`storyQuestionsBodySchema`·`qaPairSchema`)
- Modify: `supabase/functions/story-questions/index.ts` (companionNative 분기 교체)
- Modify: `supabase/functions/_shared/companionResponse.ts` (hints에 optional `id` 통과)
- Test: `supabase/functions/_shared/companionResponse.test.ts` (추가) — index.ts 자체는 edge 런타임이라 유닛 불가(배포 후 프로브)

**Interfaces:**
- Consumes: T2~T9 전부.
- Produces (API 계약):
  - 요청 additive: `previousAnswers[].optionId?: string(≤80)` · `scenePlan?: unknown` · `planOnly?: boolean`
  - planOnly 응답: `{ scenePlan: ScenePlan }` (플래너 실패 시 default plan — 항상 200)
  - 턴 응답: 기존 D1 shape + `hints[].id?: string`

- [ ] **Step 1: 스키마 수정** (`validateRequestBody.ts`)

```ts
// qaPairSchema에 additive 필드 (스키마 정의 위치에서):
//   optionId: z.string().max(80).optional(),
// storyQuestionsBodySchema에 additive 필드:
//   scenePlan: z.unknown().optional(),
//   planOnly: z.boolean().optional(),
```

- [ ] **Step 2: companionResponse에 id 통과** — `CompanionChoice`를 `{ display: string; value: string; id?: string }`로 확장, `mapCompanionResponse`가 id를 보존. 테스트:

```ts
test("mapCompanionResponse: id 보존", () => {
  const r = mapCompanionResponse(["버블", "질문?"], [
    { display: "d1", value: "v1", id: "adventure.goal.0" }, { display: "d2", value: "v2", id: "adventure.goal.1" },
  ], "direction");
  assert.equal(r.hints?.[0].id, "adventure.goal.0");
});
```

- [ ] **Step 3: index.ts — planOnly 분기** (companionNative 확정 직후, 기존 turn 로직 앞에)

```ts
// [장면 대본] planOnly: 세션 시작 1콜 — 플래너 실패해도 default plan으로 항상 200 (fail-open).
const planOnly = (parsedBody.data as { planOnly?: boolean }).planOnly === true;
if (companionNative && planOnly) {
  const theme = storyTheme || "adventure";
  const seed = variationSeed ?? 0;
  const startBackground = paletteV2For(theme).backgrounds[((seed % 4) + 4) % 4];
  let plan = buildDefaultScenePlan(theme, seed);
  try {
    const resp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
      timeoutMs: 20_000,
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: buildPlannerSystemPrompt() },
          { role: "user", content: buildPlannerUserPrompt({ theme, seed, heroName: memChar.name ?? "주인공", heroType: memChar.type ?? "주인공", childName: childName ?? "친구", startBackground }) },
        ],
        temperature: 0.7,
        max_completion_tokens: 700,
        response_format: { type: "json_object" },
      }),
    });
    if (resp.ok) {
      const d = await resp.json();
      const parsed = JSON.parse(d.choices?.[0]?.message?.content ?? "null");
      const validated = validateScenePlan(parsed, theme, seed);
      if (validated) plan = validated;
      else console.log("[companion-fallback] tier=A reason=plan-validate-reject");
    } else console.log("[companion-fallback] tier=A reason=planner-http", resp.status);
  } catch (e) {
    console.log("[companion-fallback] tier=A reason=planner-error", String(e).slice(0, 120));
  }
  return successResponse({ scenePlan: plan });
}
```

- [ ] **Step 4: index.ts — companionNative 턴 조립 교체** (기존 `baseUserContent` companion IIFE·companion 검증 루프·mapCompanionResponse 구간을 아래로 교체. **비-companion 경로는 문자 그대로 무수정**)

```ts
if (companionNative) {
  const theme = storyTheme || "adventure";
  const seed = variationSeed ?? 0;
  const turn = turnFor(currentQuestionNumber);
  const plan =
    validateScenePlan((parsedBody.data as { scenePlan?: unknown }).scenePlan, theme, seed) ??
    (() => { if ((parsedBody.data as { scenePlan?: unknown }).scenePlan) console.log("[companion-fallback] tier=A reason=turn-plan-invalid"); return buildDefaultScenePlan(theme, seed); })();
  const stateV2 = deriveGameStateV2(previousAnswers, theme, seed);
  const scene = sceneForTurn(plan, currentQuestionNumber);
  const gi = stateV2.goalId ? goalIndexFromId(stateV2.goalId) ?? 0 : 0;

  // 렌더 재료(코드 결정론) — LLM 결과와 무관하게 항상 준비됨.
  const rendered: RenderedTurn = turn.tier === 1
    ? renderTier1Turn(turn.role, seed, turn.role === "목표선택"
        ? { pair: goalPairForSeed(theme, seed) }
        : turn.role === "조력자선택"
          ? { pair: helperPairForSeed(theme, seed) }
          : { set: challengeSetV2For(theme, gi, turn.role === "위기해결" ? 0 : 1) })
    : renderTier2Turn(turn.role, currentQuestionNumber, seed,
        fallbackSlotsFor(turn.role, theme, seed, scene.props))!;

  // LLM 콜: say(+Tier2 slots)
  const slotKind: "noun" | "verb" | null = turn.tier === 1 ? null : (turn.role === "탐색" ? "noun" : "verb");
  const turnGuide = buildCompanionTurnGuideV2({
    questionNumber: currentQuestionNumber, heroName: memChar.name ?? "주인공",
    childName: childName ?? "", theme, plan, state: stateV2, variationSeed: seed,
  });
  const recent = renderCompanionRecent(previousAnswers, storyLevel);
  const userContentBase = `${recent ? recent + "\n\n" : ""}${turnGuide}`;

  let say: string[] | null = null;
  let liveTurn: RenderedTurn = rendered;
  let reasons: string[] = [];
  for (let attempt = 1; attempt <= 2; attempt++) {
    totalAttempts = attempt;
    try {
      const tFetchStart = Date.now();
      const resp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        timeoutMs: 30_000,
        body: JSON.stringify({
          model: "gpt-4o",
          messages: [
            { role: "system", content: buildCompanionSystemBaseV2() },
            { role: "user", content: attempt === 1 ? userContentBase : `${userContentBase}\n\n${buildRetryInstruction(reasons)}` },
          ],
          temperature: attempt === 1 ? 0.8 : 0.65,
          max_completion_tokens: 300,
          response_format: { type: "json_object" },
        }),
      });
      lastAttemptFetchMs = Date.now() - tFetchStart;
      if (!resp.ok) { reasons = [`openai ${resp.status}`]; continue; }
      const d = await resp.json();
      const parsed = JSON.parse(d.choices?.[0]?.message?.content ?? "null") as { say?: unknown; slots?: unknown } | null;
      const bubbles = Array.isArray(parsed?.say) ? parsed!.say.map(String).filter((x) => x.trim()) : [];
      const v = validateCompanionSayV2(bubbles, memChar.name ?? "주인공", { lastAnswer });
      if (!v.valid) { reasons = v.issues; console.warn("companion sayV2 invalid", v.issues); continue; }
      say = bubbles;
      if (slotKind) {
        const slots = parseSlots(parsed?.slots, slotKind);           // [tier=B] 결정론 수리 포함
        const re = slots ? renderTier2Turn(turn.role, currentQuestionNumber, seed, slots) : null;
        if (re) liveTurn = re;
        else console.log("[companion-fallback] tier=B reason=slot-fallback");
      }
      break;
    } catch (e) {
      reasons = [String(e).slice(0, 120)];
    }
  }
  if (!say) {
    // [tier=C] 완전 폴백 턴 — 대본+템플릿만으로 진행 보장.
    console.log("[companion-fallback] tier=C reason=llm-turn-failed", reasons.join("|").slice(0, 160));
    const open = stateV2.lastChoice
      ? `우리가 ${stateV2.lastChoice.slice(0, 20)} 하니까, 이야기가 한 걸음 나아갔어!`
      : `${scene.stage}에 우리가 함께 있어!`;
    say = scene.transitionIn && currentQuestionNumber === scene.turns[0] ? [open, scene.transitionIn] : [open];
  }
  const sayBubbles = [...say, liveTurn.questionBubble];
  const mapped = mapCompanionResponse(sayBubbles, liveTurn.choices, "direction");
  console.log("Generated question:", mapped.question);
  console.log(`[story-questions] TOTAL_ms=${Date.now() - t0} attempts=${totalAttempts} last_openai_ms=${lastAttemptFetchMs} level=${storyLevel} qNum=${currentQuestionNumber}`);
  return successResponse(mapped);
}
```

필요 import 추가: `turnFor`(companionBeats) · `paletteV2For/goalPairForSeed/helperPairForSeed/challengeSetV2For/goalIndexFromId`(companionPalette) · `buildDefaultScenePlan/validateScenePlan/sceneForTurn/buildPlannerSystemPrompt/buildPlannerUserPrompt`(companionScenePlan) · `deriveGameStateV2`(companionGameState) · `buildCompanionSystemBaseV2/buildCompanionTurnGuideV2`(prompts) · `renderTier1Turn/renderTier2Turn/fallbackSlotsFor, type RenderedTurn`(companionTemplates) · `validateCompanionSayV2/parseSlots`(storyQuestionValidation). 구 companion 경로에서만 쓰이던 `verbatimValueOptionsForBeat`·`validateCompanionOutput`·`beatFor`·`deriveGameState`(index.ts 내) import 제거는 **Task 13**에서.

- [ ] **Step 5: 테스트·정리** — `npm test` 전체 PASS 확인(프론트 무관 순수 로직). `prompts/index.ts` re-export에 V2 심볼 추가.
- [ ] **Step 6: Commit** — `git commit -am "feat: story-questions planOnly + scene-script turn assembly with full deterministic fallback"`

---

### Task 11: `chat-summary-titles` — optionId 경유 mustInclude V2

**Files:**
- Modify: `supabase/functions/chat-summary-titles/index.ts:97` (derive 호출 교체)
- (`qaPairSchema` optionId는 Task 10에서 이미 additive)

- [ ] **Step 1: 교체**

```ts
// 변경 전: deriveInjectedMustInclude(allAnswers, (theme as string) || "adventure", variationSeed ?? 0)
// 변경 후 (import도 deriveInjectedMustIncludeV2로):
const mustIncludeOverride: string[] | undefined = companionNative
  ? deriveInjectedMustIncludeV2(allAnswers, (theme as string) || "adventure", variationSeed ?? 0)
  : undefined;
```

optionId 없는 레거시 세션은 V2가 내부에서 기존 함수로 위임(Task 7) — 동작 동일.

- [ ] **Step 2:** `npm test` PASS 확인 → **Commit** — `git commit -am "feat: summary mustInclude via optionId (legacy text-match fallback preserved)"`

---

### Task 12: 프론트 배선 — 플래너 병렬 콜·plan 보관·optionId 저장·폴백 갱신

**Files:**
- Modify: `src/pages/StoryStudio.tsx`
- Modify: `src/lib/choiceOptions.ts` (`ChoiceOption`에 `id?: string`)
- Modify: `src/lib/companionBranchFallback.ts` (역할표를 SCENES 기반으로)
- Test: `src/lib/companionBranchFallback.test.ts` (갱신)

- [ ] **Step 1: `ChoiceOption` 확장** — `export type ChoiceOption = { display: string; value: string; id?: string };` (`toChoiceOptions`는 id passthrough — 기존 테스트 유지)

- [ ] **Step 2: 플래너 병렬 콜 + 보관** — 첫 질문 fetch를 트리거하는 지점(세션 시작 effect)에서:

```ts
// 세션 시작: 장면 대본 1콜 (Q1과 병렬 — 응답은 Q2부터 소비. 실패 시 미보관 → 서버가 default plan)
const fetchScenePlan = async () => {
  const cached = sessionStorage.getItem("companionScenePlan");
  if (cached) { setScenePlan(JSON.parse(cached)); return; }
  try {
    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/story-questions`, {
      method: "POST",
      headers, // 기존 호출과 동일 헤더
      body: JSON.stringify({
        planOnly: true, currentQuestionNumber: 1, previousAnswers: [],
        character: characterPayload, storyTheme, storyLevel, childName: authorName, variationSeed,
      }),
    });
    const json = await res.json();
    if (json?.scenePlan) {
      setScenePlan(json.scenePlan);
      sessionStorage.setItem("companionScenePlan", JSON.stringify(json.scenePlan));
    }
  } catch { /* fail-open: 서버 default plan */ }
};
```
state: `const [scenePlan, setScenePlan] = useState<unknown>(null);` — resume 복원 시 sessionStorage에서 읽기(위 cached 분기). **plan 재생성 금지** — cached 없고 fetch 실패면 그대로 null(서버 default).

- [ ] **Step 3: 4개 story-questions 호출부에 `scenePlan` 동봉** — `StoryStudio.tsx` 790·997·1113·1379 부근 body에 `scenePlan,` 추가 (variationSeed 옆).

- [ ] **Step 4: optionId 저장** — 답 저장 지점(1257 부근):

```ts
// 변경 전: [...answers, { question: lastStoryQuestion.text, answer: textToSend, source: opts?.source ?? "hint" }]
// 변경 후: 선택된 카드의 id 동봉 (branchHintOptions에서 value 매칭)
const picked = branchHintOptions.find((o) => o.value === textToSend);
const nextAnswers = [...answers, { question: lastStoryQuestion.text, answer: textToSend, source: opts?.source ?? "hint", ...(picked?.id ? { optionId: picked.id } : {}) }];
```
`answers` state 타입에 `optionId?: string` 추가(307라인). answers는 previousAnswers/allAnswers로 그대로 흐르므로 추가 배선 불요.

- [ ] **Step 5: 프론트 폴백 갱신** — `companionBranchFallback.ts`의 `BEAT_SRC` 테이블을 SCENES 역할표로 교체하고 역할별 안전 카드 2개(Task 5 `fallbackSlotsFor`의 VERB_FALLBACK와 동일 문구)로 갱신. 테스트도 역할 기준으로 갱신.

- [ ] **Step 6: 검증** — `npm run typecheck` PASS · `npm test` PASS → **Commit** — `git commit -am "feat(fe): scene-plan parallel fetch, optionId capture, role-based fallback"`

---

### Task 13: 구경로 제거 + byte-동일 가드

**Files:**
- Modify: `companionBeats.ts`(BEATS_SPROUT·beatFor 제거) · `companionPalette.ts`(GOAL_HINT/HELPER_HINT/challengeSetForBeat/PALETTES v1 — **deriveGameState 레거시 폴백이 쓰는 것은 유지**) · `companionQuestion.ts`(buildCompanionSystemBase/buildCompanionTurnGuide/verbatimValueOptionsForBeat 제거) · `storyQuestionValidation.ts`(validateCompanionOutput 제거) · `prompts/index.ts`(re-export 정리) · 각 테스트 파일 동시 정리

- [ ] **Step 1:** 심볼별 `grep -rn "<symbol>" supabase/functions src`로 잔여 소비처 0 확인 후 제거. **레거시 폴백 의존(deriveGameState → GOAL_HINT·PALETTES·challengeSetForBeat)은 유지** — 구 세션 resume 계약.
- [ ] **Step 2: byte-동일 가드** — `companionChat.test.ts`의 기존 가드 패턴대로: Strong+flag ON 경로(`buildCompanionGuide`)·OFF 경로(`buildStaticQuestionSystemBase`) 프롬프트 문자열이 main과 동일함을 스냅샷 비교로 확인(`git diff main -- supabase/functions/_shared/prompts/questions.ts supabase/functions/_shared/companionChat.ts` = 빈 출력).
- [ ] **Step 3:** `npm test` + `npm run typecheck` PASS → **Commit** — `git commit -am "refactor: remove superseded beat-schedule companion path (legacy resume fallbacks kept)"`

---

### Task 14: 실측 게이트 + 배포 runbook (코드 아님 — 검증 작업)

- [ ] **Step 1: 배포(사용자 승인 후 main 머지 뒤)** — `supabase functions deploy story-questions && supabase functions deploy chat-summary-titles`
- [ ] **Step 2: 캐싱 실측** — 배포 후 로그에서 OpenAI `cached_tokens` 확인(연속 2턴째부터 >0이어야 함). 미달 시 static base 보강.
- [ ] **Step 3: R1 게이트** — 6테마 × 선택-only 완주 → `chat-summary-titles` outlineValidation coverage ≥ 0.6 전부 확인.
- [ ] **Step 4: judge 실측** — on-fork 프로브 완주 N≥3 → `dialogue-immersion-judge` 채점. 연속성 항목(첫 버블 인과·장면 유지·이음새) 중점.
- [ ] **Step 5: 폴백률 확인** — `supabase functions logs story-questions | grep companion-fallback` — tier=C가 턴의 1% 초과 시 개선 트리거.
- [ ] **Step 6: reviewer 에이전트 검수**(DoD) → 사용자 보고(변경 파일·diff 요약·테스트 증거·배포 안내) → 사용자 머지.

---

## Self-Review 체크 결과

- **Spec coverage:** ①플래너(T6·T10) ②5장면(T2) ③페어 템플릿·조사·루브릭(T1·T3·T4·T5) ④optionId·mustInclude(T7·T10·T11·T12) ⑤검증·수리·폴백 3단·로깅(T9·T10) · 캐싱(T8·T14) · byte-동일(T13) · R1/judge(T14) — 전 섹션 매핑됨.
- **Placeholder:** Task 3의 4테마 placeholder는 Task 4가 즉시 채움(같은 파일 분할 저작, 명시됨). 그 외 TBD 없음.
- **Type consistency:** `RenderedTurn/RenderedChoice`(T5→T10) · `ScenePlan`(T6→T8·T10·T12) · `GameStateV2/QaPair`(T7→T8·T10·T11) · `CompanionChoice.id`(T10) 교차 확인 완료.
