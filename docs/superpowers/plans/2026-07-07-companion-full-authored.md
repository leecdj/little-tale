# Companion 완전 저작(Full-Authored) 구조 라운드 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sprout companion 챗의 모든 문장을 사전 저작물에서 결정론 조립 — 챗 턴 LLM 0콜(기본), 마법 테마 저작 콘텐츠 선탑재.

**Architecture:** 선택지가 저작 `result`(결과문)를 들고 다니고, 다음 턴 첫 버블이 그 문장으로 나간다. 질문·카드·장면 문장 전부 팔레트(저작물)에서 조립. LLM은 `COMPANION_LLM` 플래그(기본 OFF)의 additive 양념 버블 1개로 강등. 미저작 테마(마법 외 5개)는 결정론 변환 폴백으로 동작하되 후속 시트 라운드에서 저작으로 대체.

**Tech Stack:** Deno Edge Functions(supabase/functions), 순수 로직은 node:test(`npm test` = `node --test`), 타입 게이트는 `npm run typecheck`(= tsc -p tsconfig.app.json).

**Spec:** `docs/superpowers/specs/2026-07-07-companion-full-authored-design.md`

## Global Constraints

- **OFF/Strong byte-동일**: `companionNative`(= `COMPANION_CHAT=on` && sprout) 분기 내부만 변경. non-companion 경로 코드 무변경.
- **응답 계약 무변경**: `mapCompanionResponse` shape(`question`/`sayBubbles`/`hints`/`hintType`) 그대로 — 프론트 렌더·TTS·book-gen 입력 보존.
- **금지어** (아이에게 나가는 모든 저작 문장): 무서운 표현, "선택"/"골라"(시스템 단어), "안도감" 등 추상 감정어. 화법은 ADR-0004(우리/네 덕분이야, 3인칭 금지, 아이 탓 금지).
- **naming 주의**: 기존 `*V2` 식별자(`paletteV2For`, `deriveGameStateV2`, `ThemePaletteV2` 등)는 **유지** — 스펙의 "V3"는 콘텐츠 계약 명칭이며, 식별자 전면 rename은 무의미한 churn이라 in-place 확장한다 (스펙 §① 의도 동일, 각 타입에 spec 주석으로 표기).
- 커밋마다 `npm test` 통과(husky pre-commit이 강제). Task 완료 시 `npm run typecheck`.
- 브랜치: `feat/companion-full-authored`. main 직접 커밋 금지, 배포 없음(머지는 6테마 저작 완료 후 사용자가).
- gpt-4o 호출부는 **줄어드는** 방향만 허용 — Task 10에서 `grep -rEn "['\"]gpt-" supabase/functions/` 전후 비교.

---

### Task 1: koreanJosa — "이네/네" 조사 + 어미 변환 유틸

**Files:**
- Modify: `supabase/functions/_shared/koreanJosa.ts`
- Test: `supabase/functions/_shared/koreanJosa.test.ts` (기존 파일에 추가; 없으면 생성)

**Interfaces:**
- Produces: `josa(word, "이네/네")` — 발견 시퀀스 "{A}네!" 렌더용. `endingToLkka(phrase): string | null` — "-기"/"-자" 종결구 → "-ㄹ까" 청유 의문("빠져나오기"→"빠져나올까", "잡기"→"잡을까", "열기"→"열까"). `kiToNikka(phrase): string | null` — "-기" 종결구 → "-니까" 인과절("함께 가기"→"함께 가니까"). 둘 다 비해당 입력이면 null.

- [ ] **Step 1: 실패하는 테스트 작성**

```ts
// koreanJosa.test.ts에 추가
import { test } from "node:test";
import assert from "node:assert/strict";
import { josa, endingToLkka, kiToNikka } from "./koreanJosa.ts";

test("josa 이네/네 — 받침 유무", () => {
  assert.equal(josa("빛나는 보석", "이네/네"), "빛나는 보석이네"); // ㄱ받침
  assert.equal(josa("하얀 나비", "이네/네"), "하얀 나비네");       // 무받침
});

test("endingToLkka — 기/자 종결 → ㄹ까", () => {
  assert.equal(endingToLkka("영차 빠져나오기"), "영차 빠져나올까"); // 무받침 → +ㄹ+까
  assert.equal(endingToLkka("밧줄을 꽉 잡기"), "밧줄을 꽉 잡을까"); // 받침 → +을까
  assert.equal(endingToLkka("커다란 문을 열기"), "커다란 문을 열까"); // ㄹ받침 → +까
  assert.equal(endingToLkka("숨바꼭질하자"), "숨바꼭질할까");        // -자도 처리
  assert.equal(endingToLkka("보석"), null);                          // 비해당 → null
});

test("kiToNikka — 기 종결 → 니까 (구 tier-C 비문 케이스)", () => {
  assert.equal(kiToNikka("날개 달린 꼬마 요정이랑 함께 가기"), "날개 달린 꼬마 요정이랑 함께 가니까");
  assert.equal(kiToNikka("발을 쿵쿵 구르기"), "발을 쿵쿵 구르니까");
  assert.equal(kiToNikka("보석"), null);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test supabase/functions/_shared/koreanJosa.test.ts` → Expected: FAIL (`이네/네` pair 없음 / export 없음)

- [ ] **Step 3: 구현**

```ts
// koreanJosa.ts — JosaPair에 "이네/네" 추가:
export type JosaPair = "이/가" | "을/를" | "은/는" | "과/와" | "이랑/랑" | "으로/로" | "아/야" | "이네/네";
// josa()는 기존 fc===0 분기 로직 그대로 통과("이네/네"는 일반 케이스) — 코드 수정 불필요, 타입만 확장.

/** "-기"/"-자" 종결구 → "-ㄹ까" 청유 의문. 비해당 → null. [완전저작 spec 2026-07-07 §③] */
export function endingToLkka(phrase: string): string | null {
  const t = phrase.trim();
  if (!/[기자]$/.test(t) || t.length < 2) return null;
  const stem = t.slice(0, -1);
  const last = stem.charCodeAt(stem.length - 1);
  if (last < 0xac00 || last > 0xd7a3) return null;
  const fc = (last - 0xac00) % 28;
  if (fc === 0) return stem.slice(0, -1) + String.fromCharCode(last + 8) + "까"; // +ㄹ받침(8)
  if (fc === 8) return stem + "까";   // ㄹ받침
  return stem + "을까";               // 그 외 받침
}

/** "-기" 종결구 → "-니까" 인과절. 비해당 → null. */
export function kiToNikka(phrase: string): string | null {
  const t = phrase.trim();
  if (!/기$/.test(t) || t.length < 2) return null;
  return t.slice(0, -1) + "니까";
}
```

- [ ] **Step 4: 통과 확인** — Run: `node --test supabase/functions/_shared/koreanJosa.test.ts` → Expected: PASS 전부
- [ ] **Step 5: Commit** — `git add supabase/functions/_shared/koreanJosa.ts supabase/functions/_shared/koreanJosa.test.ts && git commit -m "feat(fa): korean ending converters + 이네/네 josa"`

---

### Task 2: 팔레트 확장 — 저작 필드(옵셔널) + 접근자 + 결정론 폴백

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionPalette.ts`
- Test: `supabase/functions/_shared/prompts/companionPalette.test.ts` (추가)

**Interfaces:**
- Consumes: Task 1의 `endingToLkka`, `kiToNikka`, `josa`.
- Produces (렌더러 Task 4가 소비하는 유일한 콘텐츠 API):
  - 타입 확장: `AuthoredOption`에 `qFrag?: string; result?: string` 추가. `AuthoredSolution`에 `result?: string` 추가. `ChallengeSetV2`에 `crisisIntro?: string` 추가. `ThemePaletteV2`에 `greetings?: string[]; playActions?: AuthoredOption[]; explorePairs?: ExplorePair[]; advanceActions?: AuthoredOption[]; celebrateActions?: AuthoredOption[]; restActions?: AuthoredOption[]; farewellActions?: AuthoredOption[]; transitions?: { S3: string; S4: string; S5: string }; climaxByGoal?: string[]; farewellByGoal?: string[]` 추가.
  - `export type ExploreNoun = { id: string; noun: string; display: string; value: string; result?: string }`
  - `export type ExplorePair = { a: ExploreNoun; b: ExploreNoun }`
  - 접근자 (전부 저작 있으면 저작, 없으면 결정론 폴백 — **null 반환 없음**):
    - `qFragOf(o: AuthoredOption): string` — `o.qFrag ?? endingToLkka(o.value) ?? o.label + " 할까"`
    - `resultOf(o: { value: string; result?: string }): string` — `o.result ?? "우리가 " + (kiToNikka(o.value) ?? o.value + " 하니까") + ", 이야기가 두근두근 나아갔어!"`
    - `greetingFor(theme, seed): string` — 저작 `greetings[seedIdx]` ?? `` `안녕 {이름}! 나는 {주인공}이야! 여긴 ${josa(bg, "이야/야")} — 오늘 여기서 신나는 모험을 하자!` `` (⚠️ `"이야/야"` pair도 JosaPair에 추가: fc===0 → "야", 그 외 → "이야")
    - `poolFor(theme, kind: "play"|"advance"|"celebrate"|"rest"|"farewell"): AuthoredOption[]` — 저작 풀 ?? 아래 GENERIC_POOLS
    - `explorePairFor(theme, seed): ExplorePair` — 저작 `explorePairs[seedIdx]` ?? backgrounds 로테이션에서 기계 생성(구 fallbackSlotsFor와 동일 발상): `{ a: mkExplore(theme, seedIdx, "a", bgs[(s+1)%n]), b: mkExplore(..., "b", bgs[(s+2)%n]) }`, display=`👀 ${noun} 쪽으로 뛰어가자!`, value=`${noun} 쪽으로 뛰어가기`
    - `crisisIntroFor(set: ChallengeSetV2): string | undefined` — 저작만, 없으면 undefined(버블 생략)
    - `transitionFor(theme, sceneId: "S3"|"S4"|"S5"): string` — 저작 ?? S3/S4=`"한 걸음 한 걸음, 목적지가 가까워지고 있었어. 바로 그때!"`, S5=`"모험을 마친 우리는 처음 만난 곳으로 돌아왔어."`
    - `climaxLineFor(theme, goalIndex): string` — 저작 `climaxByGoal[gi]` ?? `"드디어 해냈어! 온 세상이 반짝반짝 우리를 축하해 줬어!"`
    - `farewellLineFor(theme, goalIndex): string` — 저작 ?? `"오늘 우리 모험 정말 최고였어. {이름}, 네 덕분이야. 정말 고마워!"`
  - `optionById(id)` 확장: 신규 풀(`play`/`advance`/`celebrate`/`rest`/`farewell`/`explore`)도 검색. explore id 규칙: `${theme}.explore.${i}.${a|b}`, 풀 id 규칙: `${theme}.play.${i}` 등.
  - GENERIC_POOLS (테마 공통 기계 풀 — id는 호출 시 `${theme}.${kind}.${i}`로 스탬프):

```ts
const GENERIC_VERBS: Record<string, Array<[emoji: string, ja: string]>> = {
  play:      [["🌈","신나게 둘러보자"],["🙈","숨바꼭질하자"],["🐸","폴짝폴짝 뛰어보자"],["🎵","신나는 노래를 부르자"]],
  advance:   [["🤫","살금살금 가 보자"],["🐸","폴짝폴짝 뛰어가자"],["🏃","씩씩하게 걸어가자"],["🎵","노래 부르며 가자"]],
  celebrate: [["💃","신나게 춤추자"],["🙌","만세 부르자"],["🤝","손잡고 빙글빙글 돌자"],["🖐️","하이파이브를 하자"]],
  rest:      [["🪑","잠깐 앉아서 쉬자"],["☁️","하늘을 올려다보자"],["🌼","손잡고 천천히 걷자"],["😴","기지개를 쭉 켜자"]],
  farewell:  [["🌈","또 만나자고 약속하자"],["🤗","꼬옥 안아 주자"]],
};
// mkGeneric(theme, kind, i): "-자" 문구에서 display=`${emoji} ${ja}!`, value=ja.replace(/자$/,"기"),
//   qFrag=endingToLkka(ja)!, result는 resultOf 폴백에 위임(필드 미설정).
```

- [ ] **Step 1: 실패하는 테스트 작성** — `companionPalette.test.ts`에 추가:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { qFragOf, resultOf, greetingFor, poolFor, explorePairFor, transitionFor, climaxLineFor, farewellLineFor, optionById, paletteV2For } from "./companionPalette.ts";

test("qFragOf — 저작 없으면 value에서 결정론 변환", () => {
  const g = paletteV2For("adventure").goals[0]; // value "반짝이는 보물을 찾으러 가기"
  assert.equal(qFragOf(g), "반짝이는 보물을 찾으러 갈까");
});
test("resultOf — 폴백은 -기→-니까 인과문 (비문 없음)", () => {
  const h = paletteV2For("magic").helpers[0]; // value "날개 달린 꼬마 요정이랑 함께 가기"
  assert.match(resultOf({ value: h.value }), /함께 가니까/);
  assert.doesNotMatch(resultOf({ value: h.value }), /가기 하니까/); // 구 tier-C 비문 재발 방지
});
test("poolFor — 미저작 테마는 GENERIC, 4개, id 스탬프", () => {
  const pool = poolFor("adventure", "play");
  assert.equal(pool.length, 4);
  assert.equal(pool[0].id, "adventure.play.0");
  assert.match(pool[0].qFrag ?? qFragOf(pool[0]), /까$/);
});
test("explorePairFor — 미저작 테마는 배경 로테이션, a≠b", () => {
  const p = explorePairFor("adventure", 0);
  assert.notEqual(p.a.noun, p.b.noun);
  assert.equal(p.a.id, "adventure.explore.0.a");
});
test("greetingFor/transitionFor/climaxLineFor/farewellLineFor — 항상 비어있지 않은 문자열", () => {
  for (const f of [greetingFor("adventure", 0), transitionFor("adventure", "S3"), climaxLineFor("adventure", 0), farewellLineFor("adventure", 0)]) {
    assert.ok(f.length > 0);
  }
});
test("optionById — 신규 풀 id 조회", () => {
  assert.ok(optionById("adventure.play.0"));
  assert.ok(optionById("adventure.explore.0.a"));
});
```

- [ ] **Step 2: 실패 확인** — `node --test supabase/functions/_shared/prompts/companionPalette.test.ts` → FAIL (export 없음)
- [ ] **Step 3: 구현** — 위 Interfaces 블록대로 타입 확장 + 접근자 + GENERIC_POOLS. `optionById`는 기존 순회에 `poolFor(theme,kind)` 결과가 아니라 **저작 필드와 GENERIC 스탬프 모두** 조회 가능해야 하므로, id 파싱형으로 재구현: `const m = /^([a-z]+)\.(goal|helper|play|advance|celebrate|rest|farewell)\.(\d)$/.exec(id)` → 해당 풀 인덱스 반환; `/^([a-z]+)\.cs(\d)\.s([01])$/` → solutions; `/^([a-z]+)\.explore\.(\d)\.([ab])$/` → explorePairFor. 기존 시그니처 `optionById(id): AuthoredOption | AuthoredSolution | undefined`는 `| ExploreNoun` 추가.
- [ ] **Step 4: 통과 확인** — 같은 명령 PASS + `npm test` 전체 회귀 무. (참고: 기존 `optionById` 소비처는 `companionGameState.ts` goal/helper/cs 경로뿐 — 반환 타입 확장은 additive)
- [ ] **Step 5: Commit** — `git commit -m "feat(fa): palette authored fields + accessors + deterministic fallbacks"`

---

### Task 3: 마법 테마 저작 콘텐츠 탑재 + 루브릭 테스트

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionPalette.ts` (PALETTES_V2.magic 확장)
- Test: `supabase/functions/_shared/prompts/companionPalette.test.ts` (루브릭 추가)

**Interfaces:**
- Produces: `PALETTES_V2.magic`이 저작 필드 **전부** 채워진 첫 테마. `{이름}`/`{주인공}` 토큰은 렌더러(Task 4)가 치환.

- [ ] **Step 1: 루브릭 테스트 작성 (실패 예상)**

```ts
test("magic 테마 — 저작 완전성 루브릭", () => {
  const p = paletteV2For("magic");
  assert.equal(p.greetings?.length, 4);
  for (const pool of [p.playActions, p.advanceActions, p.celebrateActions, p.restActions]) {
    assert.equal(pool?.length, 4);
    for (const o of pool!) {
      assert.match(o.qFrag!, /까$/);
      assert.ok(o.result!.length > 0 && o.result!.length <= 90);
      assert.match(o.display, /^\p{Extended_Pictographic}/u);
      assert.ok([...o.display.replace(/^\S+\s/, "")].length <= 18);
      assert.match(o.value, /기$/);
    }
  }
  assert.equal(p.farewellActions?.length, 2);
  assert.equal(p.explorePairs?.length, 4);
  for (const { a, b } of p.explorePairs!) for (const n of [a, b]) {
    assert.ok(n.result!.length > 0);
    assert.match(n.value, /기$/);
  }
  for (const g of p.goals) { assert.match(g.qFrag!, /까$/); assert.ok(g.result!.length > 0); }
  for (const h of p.helpers) { assert.match(h.qFrag!, /까$/); assert.ok(h.result!.length > 0); }
  for (const cs of p.challengeSets) {
    assert.ok(cs.crisisIntro!.length > 0);
    assert.match(cs.crisisQuestion, /지\?$|까\?$/);
    for (const s of cs.solutions) assert.ok(s.result!.length > 0);
  }
  assert.ok(p.transitions?.S3 && p.transitions?.S4 && p.transitions?.S5);
  assert.equal(p.climaxByGoal?.length, 4);
  assert.equal(p.farewellByGoal?.length, 4);
  // 금지어 전수
  const all = JSON.stringify(p);
  for (const banned of ["선택", "골라", "무서", "안도감"]) assert.ok(!all.includes(banned), banned);
});
```

- [ ] **Step 2: 실패 확인** — `node --test .../companionPalette.test.ts` → FAIL
- [ ] **Step 3: magic 콘텐츠 작성** — `PALETTES_V2.magic`에 아래 전량 추가 (확정 톤: 발견 시퀀스·현장 비명·감정 선언 — spec §확정 톤 테이블):

```ts
greetings: [ // backgrounds와 같은 인덱스(시드 정렬)
  "안녕 {이름}! 나는 {주인공}이야! 여긴 마법 숲이야 — 쉿, 들려? 나무들이 반짝반짝 노래하고 있어!",
  "안녕 {이름}! 나는 {주인공}이야! 여긴 마법사 탑이야 — 우와, 계단이 빙글빙글 하늘까지 이어져 있어!",
  "안녕 {이름}! 나는 {주인공}이야! 여긴 반짝 연못이야 — 물방울이 통통 튀면서 반짝여!",
  "안녕 {이름}! 나는 {주인공}이야! 여긴 하늘 사탕성이야 — 킁킁, 달콤한 냄새가 나!",
],
playActions: [
  { id: "magic.play.0", label: "지팡이 붕붕", qFrag: "지팡이를 붕붕 흔들까", display: "🪄 지팡이를 붕붕 흔들자!", value: "마법 지팡이를 붕붕 흔들기",
    result: "우리가 지팡이를 붕붕 흔드니까 — 파앗! 반짝이는 별가루가 휘날렸어! 어, 저기… 뭔가 있는 것 같아!" },
  { id: "magic.play.1", label: "발 쿵쿵", qFrag: "발을 쿵쿵 굴러 볼까", display: "👣 발을 쿵쿵 굴러 보자!", value: "발을 쿵쿵 구르기",
    result: "우리가 발을 쿵쿵 구르니까 — 두둥! 땅에서 반짝 가루가 폴폴 피어올랐어! 어? 저기 뭔가 보여!" },
  { id: "magic.play.2", label: "주문 흉내", qFrag: "수리수리 주문을 외워 볼까", display: "✨ 수리수리 주문을 외자!", value: "수리수리 주문을 외우기",
    result: "우리가 수리수리 주문을 외우니까 — 팟! 공중에 작은 불꽃이 반짝했어! 어, 그런데 저기… 뭔가 있어!" },
  { id: "magic.play.3", label: "빙글빙글", qFrag: "빙글빙글 돌아 볼까", display: "🌀 빙글빙글 돌아 보자!", value: "빙글빙글 돌기",
    result: "우리가 빙글빙글 도니까 — 슝! 사방에서 별빛이 촤르르 쏟아졌어! 어? 저쪽에 뭔가 반짝여!" },
],
explorePairs: [
  { a: { id: "magic.explore.0.a", noun: "빛나는 보석", display: "💎 빛나는 보석한테 뛰어가자!", value: "빛나는 보석한테 뛰어가기",
         result: "우리가 보석한테 뛰어가니까, 보석이 반짝! 하고 인사했어!" },
    b: { id: "magic.explore.0.b", noun: "둥실둥실 하얀 꽃", display: "🌼 하얀 꽃한테 뛰어가자!", value: "둥실둥실 하얀 꽃한테 뛰어가기",
         result: "우리가 하얀 꽃한테 뛰어가니까, 꽃잎이 사르르 열리며 반짝 빛났어!" } },
  { a: { id: "magic.explore.1.a", noun: "반짝이는 발자국", display: "👣 반짝 발자국을 따라가자!", value: "반짝이는 발자국을 따라가기",
         result: "우리가 발자국을 따라가니까, 발자국이 폴짝폴짝 앞장서서 빛났어!" },
    b: { id: "magic.explore.1.b", noun: "노래하는 버섯", display: "🍄 노래하는 버섯한테 가자!", value: "노래하는 버섯한테 뛰어가기",
         result: "우리가 버섯한테 다가가니까, 버섯이 도레미~ 하고 노래를 불러 줬어!" } },
  { a: { id: "magic.explore.2.a", noun: "두근두근 상자", display: "🎁 두근두근 상자를 열어 보자!", value: "두근두근 상자를 열어 보기",
         result: "우리가 상자를 살짝 여니까 — 팡! 반짝 가루가 튀어나왔어!" },
    b: { id: "magic.explore.2.b", noun: "꼬마 무지개", display: "🌈 꼬마 무지개한테 뛰어가자!", value: "꼬마 무지개한테 뛰어가기",
         result: "우리가 무지개한테 뛰어가니까, 무지개가 우리 머리 위에 살포시 걸렸어!" } },
  { a: { id: "magic.explore.3.a", noun: "속닥이는 나무", display: "🌳 속닥이는 나무한테 가자!", value: "속닥이는 나무한테 뛰어가기",
         result: "우리가 나무에 귀를 대니까, 나무가 소곤소곤 비밀을 알려 줬어!" },
    b: { id: "magic.explore.3.b", noun: "반짝 문고리", display: "🚪 반짝 문고리를 잡아 보자!", value: "반짝 문고리를 잡아 보기",
         result: "우리가 문고리를 잡으니까, 문고리가 따뜻하게 반짝 빛났어!" } },
],
// goals — 기존 4개에 qFrag·result 필드 추가:
//   goal0: qFrag "깜깜한 별빛을 반짝 켜 줄까", result "좋아, 별빛을 켜러 가자! 우리가 나서니까 하늘이 두근두근 설레는 것 같아!"
//   goal1: qFrag "훌쩍훌쩍 우는 요정을 웃게 해 줄까", result "좋아, 요정을 웃게 해 주자! 우리가 마음먹으니까 어디선가 훌쩍이는 소리가 가까워졌어!"
//   goal2: qFrag "잠자는 소원 꽃을 활짝 깨워 줄까", result "좋아, 소원 꽃을 깨우러 가자! 우리가 걸음을 떼니까 달콤한 꽃향기가 살랑 불어왔어!"
//   goal3: qFrag "꽁꽁 잠긴 커다란 문을 열어 볼까", result "좋아, 커다란 문을 열러 가자! 우리가 다가가니까 문이 반짝반짝 두근거렸어!"
// helpers — 기존 4개에 추가:
//   h0: qFrag "꼬마 요정이랑 팔랑팔랑 날아갈까", result "꼬마 요정이 팔랑! 우리 어깨에 앉았어. 셋이 가니까 발걸음이 신난다!"
//   h1: qFrag "부엉이랑 부엉부엉 노래하며 갈까", result "부엉이가 푸드덕 날아와 앞장섰어! 부엉부엉 노래하니까 길이 즐거워!"
//   h2: qFrag "아기 별이랑 반짝반짝 빛나며 갈까", result "아기 별이 포로롱 내려와 길을 밝혀 줬어! 반짝반짝, 길이 환해졌어!"
//   h3: qFrag "마법사 할머니 빗자루 타고 두둥실 날아갈까", result "마법사 할머니가 빗자루를 태워 줬어! 두둥실~ 배가 간질간질해!"
// challengeSets — 기존 4세트에 crisisIntro 추가 + crisisQuestion 교체 + solutions result 추가:
//   cs0: crisisIntro "가는 길인데 — 치익! 갑자기 지팡이 불빛이 꺼져 버렸어! 앞이 깜깜해!"
//        crisisQuestion "앗! 깜깜한데 어떻게 지팡이를 다시 켜지?"
//        s0.result "우리가 주문을 외우니까 — 파앗! 지팡이가 다시 켜졌어! 네 덕분이야!"
//        s1.result "우리가 별가루를 솔솔 뿌리니까 — 반짝! 지팡이가 기지개를 켜며 깨어났어!"
//   cs1: crisisIntro "그런데 — 출렁! 바닥이 몽땅 말랑말랑 젤리로 변했어! 발이 푹푹 빠져!"
//        crisisQuestion "으악, 발이 푹푹 빠져! 말랑말랑 젤리 바닥, 어떻게 건너가지?"
//        s0.result "우리가 커다란 비눗방울을 타니까 — 둥둥! 젤리 바닥 위로 사뿐히 떠올랐어!"
//        s1.result "우리가 커다란 사탕을 퐁퐁 놓으니까, 달콤한 징검다리가 생겼어!"
//   cs2: crisisIntro "어어? 갑자기 물건들이 쑥쑥 커지고 있어! 조약돌이 바위만 해졌어!"
//        crisisQuestion "우와앗, 다 커져 버렸어! 어떻게 다시 작게 만들지?"
//        s0.result "우리가 요술 거울로 비추니까 — 쓩! 물건들이 도로 작아졌어!"
//        s1.result "우리가 반대 주문을 외우니까 — 뿅! 전부 원래 크기로 돌아왔어!"
//   cs3: crisisIntro "앗, 저기! 마법 열쇠가 포르르 날개를 펴더니 하늘로 날아가 버려!"
//        crisisQuestion "앗, 열쇠가 도망가! 어떻게 다시 붙잡지?"
//        s0.result "우리가 별가루를 뿌리니까, 열쇠가 사뿐… 우리 손에 내려앉았어!"
//        s1.result "우리가 비눗방울로 폭 감싸니까, 열쇠가 방울 안에서 동동 돌아왔어!"
advanceActions: [
  { id: "magic.advance.0", label: "반짝이는 길", qFrag: "반짝이는 길을 따라갈까", display: "✨ 반짝이는 길을 따라가자!", value: "반짝이는 길을 따라가기",
    result: "우리가 반짝이는 길을 따라가니까, 저 멀리 목적지가 점점 가까워졌어!" },
  { id: "magic.advance.1", label: "징검 바위", qFrag: "징검 바위를 폴짝폴짝 건널까", display: "🪨 바위를 폴짝폴짝 건너자!", value: "징검 바위를 폴짝폴짝 건너기",
    result: "폴짝, 폴짝! 바위를 건널 때마다 별가루가 통통 튀었어!" },
  { id: "magic.advance.2", label: "살금살금", qFrag: "살금살금 지름길로 갈까", display: "🤫 살금살금 지름길로 가자!", value: "살금살금 지름길로 가기",
    result: "우리가 살금살금 걸으니까, 어느새 지름길 끝이 보였어!" },
  { id: "magic.advance.3", label: "노래하며", qFrag: "신나는 노래 부르며 갈까", display: "🎵 노래 부르며 가자!", value: "신나는 노래를 부르며 가기",
    result: "우리가 노래를 부르니까, 발걸음이 깃털처럼 가벼워졌어!" },
],
celebrateActions: [
  { id: "magic.celebrate.0", label: "엉덩이 춤", qFrag: "엉덩이 춤을 출까", display: "🍑 엉덩이 춤을 추자!", value: "엉덩이 춤을 추기",
    result: "우리가 엉덩이를 씰룩씰룩 흔드니까, 별들도 따라서 춤췄어! 킥킥!" },
  { id: "magic.celebrate.1", label: "만세 점프", qFrag: "폴짝폴짝 만세 점프를 할까", display: "🙌 만세 점프를 하자!", value: "폴짝폴짝 만세 점프하기",
    result: "만세! 폴짝 뛰어오르니까 별가루가 팡팡 터졌어!" },
  { id: "magic.celebrate.2", label: "빙글빙글", qFrag: "손잡고 빙글빙글 돌까", display: "🤝 손잡고 빙글빙글 돌자!", value: "손잡고 빙글빙글 돌기",
    result: "우리가 손잡고 빙글빙글 도니까, 웃음이 멈추지 않았어!" },
  { id: "magic.celebrate.3", label: "하이파이브", qFrag: "짝! 하이파이브를 할까", display: "🖐️ 하이파이브를 하자!", value: "짝 소리 나게 하이파이브하기",
    result: "짝! 하이파이브 소리에 온 세상이 반짝 웃었어!" },
],
restActions: [
  { id: "magic.rest.0", label: "별빛 아래", qFrag: "별빛 아래 잠깐 누울까", display: "🌙 별빛 아래 누워 쉬자!", value: "별빛 아래 누워 쉬기",
    result: "별빛 아래 누우니까, 포근한 이불을 덮은 것 같아…" },
  { id: "magic.rest.1", label: "손잡고 걷기", qFrag: "손잡고 천천히 걸을까", display: "🌼 손잡고 천천히 걷자!", value: "손잡고 천천히 걷기",
    result: "우리가 손잡고 걸으니까, 온 세상이 따뜻하게 반짝였어…" },
  { id: "magic.rest.2", label: "별꿀차", qFrag: "따뜻한 별꿀차를 마실까", display: "🍵 별꿀차를 호록 마시자!", value: "따뜻한 별꿀차를 마시기",
    result: "호록… 달콤한 별꿀차에 몸이 사르르 녹았어…" },
  { id: "magic.rest.3", label: "구름 방석", qFrag: "폭신 구름 방석에 앉을까", display: "☁️ 구름 방석에 앉자!", value: "폭신한 구름 방석에 앉기",
    result: "구름 방석에 앉으니까, 몸이 두둥실 떠오를 것 같아…" },
],
farewellActions: [
  { id: "magic.farewell.0", label: "약속", display: "🌈 또 만나자고 약속하자!", value: "또 만나자고 약속하기" },
  { id: "magic.farewell.1", label: "포옹", display: "🤗 꼬옥 안아 주자!", value: "꼬옥 안아 주기" },
],
transitions: {
  S3: "한 걸음 한 걸음, 목적지가 점점 가까워지고 있었어. 바로 그때!",
  S4: "이제 거의 다 왔어! 마지막 고개를 넘는데 — 어라?",
  S5: "모험을 마친 우리는 처음 만난 곳으로 돌아왔어.",
},
climaxByGoal: [
  "마지막 별빛이 반짝! 온 하늘의 별이 다 켜졌어! 우리 지팡이도 신나서 반짝반짝 춤췄어!",
  "꼬마 요정이 눈물을 쓱 닦더니 — 까르르! 활짝 웃었어! 요정 웃음소리에 온 숲이 반짝였어!",
  "소원 꽃이 기지개를 켜더니 — 활짝! 무지개빛으로 피어났어! 달콤한 향기가 팡팡 터졌어!",
  "철컥! 커다란 문이 스르르 열렸어! 문 너머에서 눈부신 빛이 쏟아져 나왔어!",
],
farewellByGoal: [
  "깜깜했던 하늘이 지금은 온통 반짝여. {이름}, 네가 켜 준 빛이야. 정말 고마워!",
  "저기 봐, 요정이 아직도 방글방글 웃고 있어. {이름} 덕분이야. 정말 고마워!",
  "활짝 핀 소원 꽃이 우리한테 손을 흔들어. {이름}, 네가 깨워 준 꽃이야. 고마워!",
  "열린 문틈으로 반짝이는 빛이 계속 흘러나와. {이름}, 네가 열어 준 문이야. 고마워!",
],
```

(goals/helpers/challengeSets는 위 주석의 문장을 기존 객체 리터럴에 필드로 삽입 — label/display/value/item은 무변경.)

- [ ] **Step 4: 통과 확인** — `node --test .../companionPalette.test.ts` PASS. (⚠️ 루브릭 display 길이 검사와 실제 문구 충돌 시 문구를 줄인다 — 루브릭이 계약)
- [ ] **Step 5: Commit** — `git commit -m "content(fa): magic theme full-authored palette (pilot)"`

---

### Task 4: renderAuthoredTurn — 결정론 턴 렌더러

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionTemplates.ts`
- Test: `supabase/functions/_shared/prompts/companionTemplates.test.ts` (추가)

**Interfaces:**
- Consumes: Task 2/3 접근자 전부, `josa`/`endingToLkka`/`kiToNikka`(Task 1), `goalPairForSeed`/`helperPairForSeed`/`challengeSetV2For`/`goalIndexFromId`/`optionById`(기존), `turnFor`(companionBeats), `GameStateV2`(Task 5에서 `lastOptionId` 추가 — 이 Task에서는 input 타입에 옵셔널로 선언).
- Produces (index.ts가 소비):

```ts
export type AuthoredTurnInput = {
  q: number; theme: string; seed: number;
  childName: string; heroName: string;
  state: { goalId?: string; lastChoice?: string; lastOptionId?: string };
};
export type AuthoredTurn = { say: string[]; questionBubble: string; choices: [RenderedChoice, RenderedChoice] };
export function renderAuthoredTurn(input: AuthoredTurnInput): AuthoredTurn;
```

**렌더 계약 (스펙 §② 소스 맵 그대로):**

| q | say[0] | say[1] (있으면) | questionBubble | choices |
|---|---|---|---|---|
| 1 | greetingFor(theme,seed) | — | `${josa(이름,"아/야")}! 우리 여기서 신나게 놀자! ${qA}, ${qB}?` | play pair |
| 2 | 직전 result | — | `어, 뭐지? ${josa(a.noun,"이네/네")}! ${b.noun}도 있어! 우리 어디로 먼저 뛰어갈까?` | explore pair |
| 3 | 직전 result | — | `${josa(이름,"아/야")}, 우리 ${qA}, ${qB}?` | goal pair |
| 4 | 직전 result | — | `${qA}, ${qB}?` | helper pair |
| 5 | 직전 result | transitionFor(S3) (+개행 없이 별도 버블로 crisisIntro 존재 시 say[2]) | crisisQuestion(위기1) | solutions |
| 6 | 직전 result | — | `자, 출발! ${qA}, ${qB}?` | advance pair |
| 7 | 직전 result | transitionFor(S4) / crisisIntro(위기2) | crisisQuestion(위기2) | solutions |
| 8 | 직전 result | climaxLineFor(gi) | `우리가 해냈어! ${이름} 너 덕분이야! 너무 행복해! ${qA}, ${qB}?` | celebrate pair |
| 9 | 직전 result | transitionFor(S5) | `휴우, 신나게 모험했더니 조금 졸려… ${qA}, ${qB}?` | rest pair |
| 10 | 직전 result | farewellLineFor(gi) | `벌써 갈 시간이야? 너무 아쉽다! 헤어지기 전에 우리 뭘 할까?` | farewell 2개 |

- 직전 result 해석: `state.lastOptionId` → `optionById` → `resultOf(...)`; 조회 실패(레거시) 시 `state.lastChoice`로 `` `우리가 ${kiToNikka(lastChoice) ?? lastChoice + " 하니까"}, 이야기가 한 걸음 나아갔어!` ``; q=1은 result 없음(greeting이 say[0]).
- pair 선택: `rotatedPairV2` 재사용 — play/advance/celebrate/rest는 `rotatedPair(poolFor(theme,kind), seed)`, explore는 `explorePairFor(theme, seed)`, goal/helper는 기존 `goalPairForSeed`/`helperPairForSeed`, 위기 solutions는 `challengeSetV2For(theme, gi, which)` (gi = `goalIndexFromId(state.goalId) ?? 0`).
- qFrag: `qFragOf(option)`. choices: `{ display, value, id }` 저작 그대로.
- 토큰 치환: 렌더 마지막에 모든 문자열에서 `{이름}`→childName, `{주인공}`→heroName 치환 (question·say·choices 전부).
- `rotatedPairV2`는 현재 파일-로컬 — companionPalette.ts에서 `export`로 변경.

- [ ] **Step 1: 실패하는 테스트 작성** — `companionTemplates.test.ts`에 추가:

```ts
import { renderAuthoredTurn } from "./companionTemplates.ts";

const base = { theme: "magic", seed: 0, childName: "민준", heroName: "별이" };

test("Q1 — greeting + 낭독형 질문 + play 카드", () => {
  const t = renderAuthoredTurn({ ...base, q: 1, state: {} });
  assert.match(t.say[0], /^안녕 민준!/);
  assert.match(t.say[0], /별이/);
  assert.match(t.questionBubble, /^민준아! 우리 여기서 신나게 놀자! .+까, .+까\?$/);
  assert.equal(t.choices.length, 2);
  assert.match(t.choices[0].id, /^magic\.play\./);
});

test("Q2 — 직전 result + 발견 시퀀스(이네/네 조사)", () => {
  const t = renderAuthoredTurn({ ...base, q: 2, state: { lastOptionId: "magic.play.0", lastChoice: "마법 지팡이를 붕붕 흔들기" } });
  assert.match(t.say[0], /지팡이를 붕붕 흔드니까/);       // 저작 result
  assert.match(t.questionBubble, /^어, 뭐지? .+네! .+도 있어! 우리 어디로 먼저 뛰어갈까\?$/);
});

test("Q5 — 위기: result + transition + crisisIntro + 비명 질문", () => {
  const t = renderAuthoredTurn({ ...base, q: 5, state: { goalId: "magic.goal.0", lastOptionId: "magic.helper.0", lastChoice: "날개 달린 꼬마 요정이랑 함께 가기" } });
  assert.ok(t.say.length >= 2);                            // result + (transition·intro)
  assert.match(t.say.join(" "), /치익|깜깜/);              // cs0 intro
  assert.equal(t.questionBubble, "앗! 깜깜한데 어떻게 지팡이를 다시 켜지?");
  assert.match(t.choices[0].id, /^magic\.cs0\./);
});

test("레거시(optionId 없음) — 비문 없는 -니까 변환", () => {
  const t = renderAuthoredTurn({ ...base, q: 6, state: { lastChoice: "날개 달린 꼬마 요정이랑 함께 가기" } });
  assert.match(t.say[0], /함께 가니까/);
  assert.doesNotMatch(t.say[0], /가기 하니까/);
});

test("Q8 — 감정 선언 + climaxByGoal + 콜백", () => {
  const t = renderAuthoredTurn({ ...base, q: 8, state: { goalId: "magic.goal.0", lastOptionId: "magic.cs1.s0", lastChoice: "커다란 비눗방울을 타고 둥둥 건너가기" } });
  assert.match(t.questionBubble, /^우리가 해냈어! 민준 너 덕분이야!/);
  assert.match(t.say.join(" "), /지팡이/);                 // climaxByGoal[0]의 콜백 소품
});

test("Q10 — farewellByGoal + 고정 열린 질문 + 결정론", () => {
  const input = { ...base, q: 10, state: { goalId: "magic.goal.1", lastOptionId: "magic.rest.0", lastChoice: "별빛 아래 누워 쉬기" } };
  const t1 = renderAuthoredTurn(input), t2 = renderAuthoredTurn(input);
  assert.deepEqual(t1, t2);                                // 같은 입력 = 같은 출력
  assert.match(t1.say.join(" "), /민준/);                  // {이름} 치환 완료
  assert.ok(!JSON.stringify(t1).includes("{이름}") && !JSON.stringify(t1).includes("{주인공}"));
  assert.equal(t1.questionBubble, "벌써 갈 시간이야? 너무 아쉽다! 헤어지기 전에 우리 뭘 할까?");
});

test("미저작 테마(adventure)도 전 턴 렌더 가능(폴백)", () => {
  for (let q = 1; q <= 10; q++) {
    const t = renderAuthoredTurn({ theme: "adventure", seed: 2, childName: "지은", heroName: "루비", q, state: { goalId: "adventure.goal.2", lastOptionId: q > 1 ? "adventure.goal.2" : undefined, lastChoice: "무지개 폭포를 찾아가기" } });
    assert.ok(t.questionBubble.length > 0 && t.choices[0].display !== t.choices[1].display);
  }
});
```

- [ ] **Step 2: 실패 확인** — `node --test .../companionTemplates.test.ts` → FAIL
- [ ] **Step 3: 구현** — 위 렌더 계약표대로. 골자:

```ts
export function renderAuthoredTurn(input: AuthoredTurnInput): AuthoredTurn {
  const { q, theme, seed, childName, heroName, state } = input;
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
  const say: string[] = [];
  if (q === 1) say.push(greetingFor(theme, seed));
  else say.push(resultBubble(state));
  let questionBubble = ""; let choices: [RenderedChoice, RenderedChoice];
  switch (q) {
    case 1: { const [A, B] = rotatedPairV2(poolFor(theme, "play"), seed);
      questionBubble = `${josa("{이름}", "아/야")}! 우리 여기서 신나게 놀자! ${qFragOf(A)}, ${qFragOf(B)}?`;
      choices = pairChoices(A, B); break; }
    case 2: { const { a, b } = explorePairFor(theme, seed);
      questionBubble = `어, 뭐지? ${josa(a.noun, "이네/네")}! ${b.noun}도 있어! 우리 어디로 먼저 뛰어갈까?`;
      choices = [nounChoice(a), nounChoice(b)]; break; }
    // case 3(goalPairForSeed)·4(helperPairForSeed): 낭독형 — 계약표 문형
    case 5: case 7: { const set = challengeSetV2For(theme, gi, q === 5 ? 0 : 1);
      say.push(transitionFor(theme, q === 5 ? "S3" : "S4"));
      const intro = crisisIntroFor(set); if (intro) say.push(intro);
      questionBubble = set.crisisQuestion;
      choices = [solChoice(set.solutions[0]), solChoice(set.solutions[1])]; break; }
    case 8: { say.push(climaxLineFor(theme, gi));
      const [A, B] = rotatedPairV2(poolFor(theme, "celebrate"), seed);
      questionBubble = `우리가 해냈어! {이름} 너 덕분이야! 너무 행복해! ${qFragOf(A)}, ${qFragOf(B)}?`;
      choices = pairChoices(A, B); break; }
    // case 6(advance, "자, 출발!")·9(rest + transitionFor S5, "휴우…")·10(farewell + farewellLineFor) 동일 패턴
  }
  const sub = (s: string) => s.replaceAll("{이름}", childName).replaceAll("{주인공}", heroName);
  return { say: say.map(sub), questionBubble: sub(questionBubble),
           choices: choices.map(c => ({ ...c, display: sub(c.display), value: sub(c.value) })) as [RenderedChoice, RenderedChoice] };
}
// resultBubble: optionById(state.lastOptionId) → resultOf(...) / 폴백 `우리가 ${kiToNikka(lastChoice) ?? ...}, 이야기가 한 걸음 나아갔어!`
// ⚠️ josa("{이름}","아/야")는 토큰이라 받침 판정 불가 → Q1/Q3 호격은 치환 후 처리:
//   질문 스켈레톤에 "{이름:호격}" 토큰을 쓰고 sub()에서 josa(childName,"아/야")로 치환한다.
```

(주의: 호격은 위 코드 주석대로 `{이름:호격}` 토큰 방식으로 구현 — 치환 전 josa 호출 금지. 테스트의 "민준아" 기대값이 이를 검증.)

- [ ] **Step 4: 통과 확인** — `node --test .../companionTemplates.test.ts` PASS + `npm test` 회귀 무
- [ ] **Step 5: Commit** — `git commit -m "feat(fa): renderAuthoredTurn deterministic turn renderer"`

---

### Task 5: 상태·플래그·Edge 배선 — LLM 콜 소멸

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionGameState.ts` (lastOptionId)
- Modify: `supabase/functions/_shared/featureFlags.ts` (isCompanionLlmEnabled)
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` (buildGarnishPrompts 추가)
- Modify: `supabase/functions/story-questions/index.ts:143-264` (companion 블록 교체)
- Test: `supabase/functions/_shared/prompts/companionGameState.test.ts` (추가)

**Interfaces:**
- Produces: `GameStateV2`에 `lastOptionId?: string` 추가 — previousAnswers 마지막 원소의 optionId(형식 무관, 존재하면). `isCompanionLlmEnabled(env?)` — env `COMPANION_LLM`, 기존 readFlag 패턴. `buildGarnishPrompts({ heroName, childName, theme, recentBlock, lastResultBubble }): { system: string; user: string }`.

- [ ] **Step 1: gameState 테스트 작성 (실패 예상)**

```ts
test("deriveGameStateV2 — lastOptionId는 마지막 답의 optionId (풀 종류 무관)", () => {
  const s = deriveGameStateV2([
    { question: "q1", answer: "a1", optionId: "magic.play.0" },
    { question: "q2", answer: "a2", optionId: "magic.explore.0.a" },
  ], "magic", 0);
  assert.equal(s.lastOptionId, "magic.explore.0.a");
});
test("deriveGameStateV2 — optionId 없으면 lastOptionId undefined", () => {
  const s = deriveGameStateV2([{ question: "q", answer: "a" }], "magic", 0);
  assert.equal(s.lastOptionId, undefined);
});
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현** — `GameStateV2 = GameState & { goalId?; helperId?; solutionIds; lastOptionId? }`; deriveGameStateV2 return에 `lastOptionId: String(previousAnswers[previousAnswers.length - 1]?.optionId ?? "") || undefined` 추가. featureFlags에 기존 패턴대로:

```ts
/** companion 완전 저작 위 LLM 양념 버블(additive). OFF(기본) = 챗 턴 외부 콜 0. env COMPANION_LLM=on. */
export function isCompanionLlmEnabled(env?: EnvLike): boolean {
  return readFlag(env, "COMPANION_LLM");
}
```

companionQuestion.ts에 (buildCompanionSystemBaseV2/TurnGuideV2는 Task 7에서 삭제 — 여기선 추가만):

```ts
/** [완전저작 §⑥] COMPANION_LLM=on 전용 — 저작 버블 뒤에 얹는 감정 한 스푼(additive). */
export function buildGarnishPrompts(i: { heroName: string; childName: string; theme: string; recentBlock: string; lastResultBubble: string }): { system: string; user: string } {
  return {
    system: `너는 이야기 속 주인공 '${i.heroName}' 1인칭이야. 방금 일어난 일에 대한 **감정 감탄 한 마디**(30자 이내, 반말, 물음표 금지, 의성어 1개, 3인칭 금지, 새 사건·인물·장소 발명 금지)를 JSON {"say": ["<한 마디>"]}로만 출력해.`,
    user: `${i.recentBlock}\n\n${themeAnchor(i.theme)}\n방금 일어난 일: "${i.lastResultBubble}"\n아이 이름: ${i.childName}`,
  };
}
```

- [ ] **Step 4: index.ts 교체** — `story-questions/index.ts`의 두 블록:

planOnly 블록(145-177) → LLM 콜 제거, 순수 응답만 (구버전 프론트 호환 유지):

```ts
if (companionNative && planOnly) {
  const theme = storyTheme || "adventure";
  return successResponse({ scenePlan: buildDefaultScenePlan(theme, variationSeed ?? 0) });
}
```

companion 턴 블록(180-264) → 전체 교체:

```ts
// [완전저작] companion 턴 — 저작 팔레트에서 결정론 조립. 챗 턴 LLM 0콜(COMPANION_LLM=on 시 양념 1콜).
if (companionNative) {
  const theme = storyTheme || "adventure";
  const seed = variationSeed ?? 0;
  const stateV2 = deriveGameStateV2(previousAnswers, theme, seed);
  const turn = renderAuthoredTurn({
    q: currentQuestionNumber, theme, seed,
    childName: childName ?? "친구", heroName: memChar.name ?? "주인공",
    state: stateV2,
  });
  let say = turn.say;
  if (isCompanionLlmEnabled()) {
    try {
      const { system, user } = buildGarnishPrompts({
        heroName: memChar.name ?? "주인공", childName: childName ?? "친구", theme,
        recentBlock: renderCompanionRecent(previousAnswers, storyLevel), lastResultBubble: say[0] ?? "",
      });
      const resp = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${OPENAI_API_KEY}`, "Content-Type": "application/json" },
        timeoutMs: 8_000,
        body: JSON.stringify({ model: "gpt-4o", messages: [{ role: "system", content: system }, { role: "user", content: user }], temperature: 0.8, max_completion_tokens: 60, response_format: { type: "json_object" } }),
      });
      if (resp.ok) {
        const d = await resp.json();
        const g = JSON.parse(d.choices?.[0]?.message?.content ?? "null")?.say?.[0];
        if (typeof g === "string" && validateCompanionSayV2([g], memChar.name ?? "주인공", { lastAnswer }).valid) say = [...say, g];
      }
    } catch { /* additive — 실패 시 조용히 생략 */ }
  }
  const sayBubbles = [...say, turn.questionBubble];
  const mapped = mapCompanionResponse(sayBubbles, turn.choices, "direction");
  console.log("Generated question:", mapped.question);
  console.log(`[story-questions] TOTAL_ms=${Date.now() - t0} authored=1 level=${storyLevel} qNum=${currentQuestionNumber}`);
  return successResponse(mapped);
}
```

import 정리: `renderAuthoredTurn`(companionTemplates)·`isCompanionLlmEnabled`·`buildGarnishPrompts` 추가; `buildCompanionSystemBaseV2`/`buildCompanionTurnGuideV2`/`turnFor`/`parseSlots`/`buildRetryInstruction`/`validateScenePlan`/`sceneForTurn`/`goalPairForSeed`/`helperPairForSeed`/`challengeSetV2For`/`fallbackSlotsFor`/`renderTier1Turn`/`renderTier2Turn`/`buildPlannerSystemPrompt`/`buildPlannerUserPrompt`/`paletteV2For` 등 미사용이 되는 import 제거 (`goalIndexFromId`는 렌더러 내부로 이동해 index에서 불필요). `lastAttemptFetchMs`/`totalAttempts` 선언(139-141)은 non-companion 경로가 참조하는지 grep 후 — companion 전용이면 함께 제거.

- [ ] **Step 5: 검증** — `npm run typecheck` 클린 + `npm test` 전부 PASS. `grep -n "gpt-4o" supabase/functions/story-questions/index.ts` → companion 경로에는 garnish 1곳만 남아야 함(플래너·턴 2attempt 소멸).
- [ ] **Step 6: Commit** — `git commit -m "feat(fa): authored turn wiring — chat-turn LLM calls removed (COMPANION_LLM garnish flag)"`

---

### Task 6: 프론트 정리 — planOnly fetch·scenePlan 전달 제거

**Files:**
- Modify: `src/pages/StoryStudio.tsx` (401, 817, 890, 1029, 1116-1149, 1187, ~1280, 1494)

**Interfaces:**
- Consumes: 백엔드가 scenePlan을 더 이상 읽지 않음(Task 5) — 전달은 무해하지만 죽은 배선.
- Produces: scenePlan state·planOnly fetch·sessionStorage("companionScenePlan") 제거. `companionFallbackChoices` 안전망은 **유지**.

- [ ] **Step 1: 제거** — `const [scenePlan, setScenePlan] = useState<unknown>(null)`(401) 삭제; 요청 body의 `scenePlan,` 필드(817·890·1029·1187·1494) 삭제; planOnly fetch 함수(1116-1149)와 fire 지점(~1280) 삭제; `sessionStorage` companionScenePlan 정리 코드 삭제(복원 로직 포함 — grep `companionScenePlan`으로 전수).
- [ ] **Step 2: 검증** — `npm run typecheck` 클린; `grep -rn "scenePlan\|planOnly" src/` → 0건; `npm test` PASS(companionBranchFallback.test.ts 포함 — VERB_FALLBACK 미삭제라 통과해야 함).
- [ ] **Step 3: Commit** — `git commit -m "refactor(fa): drop scenePlan/planOnly frontend wiring (server authored-only)"`

---

### Task 7: dead code 정리 — 플래너·검증기·슬롯 스택 삭제

**Files:**
- Modify: `supabase/functions/_shared/prompts/companionScenePlan.ts` — `buildPlannerSystemPrompt`·`buildPlannerUserPrompt`·`validateScenePlan`·`sceneForTurn`·`causalLineFor` 삭제 (`buildDefaultScenePlan`만 잔존 — planOnly 호환 응답용)
- Modify: `supabase/functions/_shared/prompts/companionTemplates.ts` — `renderTier1Turn`·`renderTier2Turn`·`normalizeVerbSlot`·`normalizeNounSlot`·`NOUN_JA_BLOCKLIST`·`fallbackSlotsFor`·`TIER2_Q`·`TIER1_Q` 삭제 (**`VERB_FALLBACK`은 유지** — GENERIC_POOLS 원천 + 프론트 companionBranchFallback drift 가드가 import)
- Modify: `supabase/functions/_shared/prompts/companionQuestion.ts` — `buildCompanionSystemBaseV2`·`buildCompanionTurnGuideV2` 삭제 (`themeAnchor`·`renderCompanionRecent`·`buildGarnishPrompts` 유지)
- Modify: `supabase/functions/_shared/storyQuestionValidation.ts` — `parseSlots`·`buildRetryInstruction` 삭제 (`validateCompanionSayV2` 유지 — garnish 검증)
- Test: 삭제 심볼의 테스트 케이스 제거 — `companionScenePlan.test.ts`(validateScenePlan 케이스)·`companionTemplates.test.ts`(normalize/renderTier 케이스)·`storyQuestionValidation.test.ts`(parseSlots 케이스)·`companionQuestion.test.ts`(systemBase/turnGuide 케이스)

- [ ] **Step 1: 소비처 전수 확인 (삭제 전 필수 — 작업계약 영향도 분석)** — 각 심볼에 대해 `grep -rn "<symbol>" supabase/ src/ --include="*.ts" --include="*.tsx"` 실행. 테스트 파일 외 소비처 0건 확인 후에만 삭제. 1건이라도 남으면 삭제하지 말고 보고.
- [ ] **Step 2: 삭제 + 해당 테스트 케이스 제거**
- [ ] **Step 3: 검증** — `npm run typecheck` 클린 + `npm test` PASS + `grep -rEn "['\"]gpt-" supabase/functions/ | wc -l` 기록(감소 확인용, Task 10에서 대조)
- [ ] **Step 4: Commit** — `git commit -m "refactor(fa): remove planner/validator/slot stack superseded by authored path"`

---

### Task 8: 전수 스냅샷 테스트 — 6테마 × 시드 4 × 완주 시뮬레이션

**Files:**
- Create: `supabase/functions/_shared/prompts/companionAuthoredRun.test.ts`

**Interfaces:**
- Consumes: `renderAuthoredTurn`, `deriveGameStateV2`.

- [ ] **Step 1: 테스트 작성** (구현이 이미 있으므로 바로 PASS가 목표 — 실패하면 구현 버그):

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";

const THEMES = ["adventure", "magic", "family", "friendship", "growth", "nature"];
const BANNED = ["선택", "골라", "무서", "안도감", "{이름}", "{주인공}", "undefined", "null"];

function playThrough(theme: string, seed: number, pick: 0 | 1) {
  const answers: QaPair[] = [];
  const turns = [];
  for (let q = 1; q <= 10; q++) {
    const state = deriveGameStateV2(answers, theme, seed);
    const t = renderAuthoredTurn({ q, theme, seed, childName: "민준", heroName: "별이", state });
    turns.push(t);
    const c = t.choices[pick];
    answers.push({ question: t.questionBubble, answer: c.value, optionId: c.id });
  }
  return turns;
}

test("전수: 6테마 × 시드 0-3 × A/B 경로 — 조립 무결", () => {
  for (const theme of THEMES) for (let seed = 0; seed < 4; seed++) for (const pick of [0, 1] as const) {
    const turns = playThrough(theme, seed, pick);
    const all = JSON.stringify(turns);
    for (const b of BANNED) assert.ok(!all.includes(b), `${theme}/s${seed}/${pick}: 금지어 "${b}"`);
    for (const [i, t] of turns.entries()) {
      assert.ok(t.questionBubble.trim().length > 0, `${theme} q${i + 1} 질문 없음`);
      assert.match(t.questionBubble, /\?$/);
      assert.equal(t.choices.length, 2);
      assert.notEqual(t.choices[0].display, t.choices[1].display);
      assert.ok(t.say.length >= 1 && t.say.every(s => s.trim().length > 0));
      if (i > 0) assert.ok(t.say[0].length > 0, "직전 result 버블 누락");
    }
    // 위기 턴(Q5·Q7)은 질문 전에 위기 서술이 반드시 존재 (2026-07-07 실측 결함 가드)
    for (const qi of [4, 6]) assert.ok(turns[qi].say.length >= 2, `${theme} q${qi + 1} 위기 서술 없음`);
  }
});

test("결정론: 같은 (테마,시드,경로) 두 번 = 동일 출력", () => {
  assert.deepEqual(playThrough("magic", 1, 0), playThrough("magic", 1, 0));
});
```

- [ ] **Step 2: 실행·수정 루프** — `node --test .../companionAuthoredRun.test.ts` → 실패 나오는 테마/턴은 접근자·GENERIC 폴백을 수정해 전부 PASS로.
- [ ] **Step 3: Commit** — `git commit -m "test(fa): exhaustive 6-theme × 4-seed authored run snapshot"`

---

### Task 9: 마법 시트 생성 + 시트↔코드 가드

**Files:**
- Create: `supabase/functions/_shared/prompts/companionSheet.ts` (시트 마크다운 빌더 — 순수 함수)
- Create: `scripts/gen_companion_sheet.ts` (파일 쓰기 스크립트)
- Create: `docs/content/companion-script-magic.md` (생성 결과물 — 사용자 편집 실물)
- Test: `supabase/functions/_shared/prompts/companionSheet.test.ts`

**Interfaces:**
- Produces: `buildCompanionSheet(theme: string): string` — 팔레트에서 마크다운 시트 생성. 시트 구성: ① 편집 규칙 헤더(스펙 §⑧의 저작 규칙 그대로) ② 턴 시트(Q1-Q10: say 소스·질문 골격·카드 예시 — 시드 0 기준 렌더 예시 포함) ③ 팔레트 표(전 항목: id | qFrag | display | value | result | crisisIntro | crisisQuestion | transitions | climaxByGoal | farewellByGoal).
- 동기화 계약: **코드(팔레트)가 단일 진실** — 시트는 생성물. 사용자가 시트를 고치면 AI가 팔레트에 반영 후 `node scripts/gen_companion_sheet.ts magic`으로 재생성 → 가드 테스트는 "파일 == buildCompanionSheet(theme)" 일치를 검사해 미동기 편집을 fail로 잡는다.

- [ ] **Step 1: 가드 테스트 작성**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCompanionSheet } from "./companionSheet.ts";

test("magic 시트 == 팔레트 생성물 (편집분 미동기 시 실패)", () => {
  const onDisk = readFileSync("docs/content/companion-script-magic.md", "utf8");
  assert.equal(onDisk, buildCompanionSheet("magic"),
    "시트와 팔레트가 어긋남 — 팔레트 반영 후 `node scripts/gen_companion_sheet.ts magic` 재실행");
});
```

- [ ] **Step 2: 실패 확인** (파일 없음) → **Step 3: 구현** — `buildCompanionSheet`: 팔레트 순회로 위 3부 구성 문자열 생성(렌더 예시는 `renderAuthoredTurn` 시드 0·경로 A 호출 결과 인용). `scripts/gen_companion_sheet.ts`:

```ts
import { writeFileSync } from "node:fs";
import { buildCompanionSheet } from "../supabase/functions/_shared/prompts/companionSheet.ts";
const theme = process.argv[2] ?? "magic";
writeFileSync(`docs/content/companion-script-${theme}.md`, buildCompanionSheet(theme));
console.log(`docs/content/companion-script-${theme}.md written`);
```

Run: `node scripts/gen_companion_sheet.ts magic` → 파일 생성.

- [ ] **Step 4: 통과 확인** — `node --test .../companionSheet.test.ts` PASS
- [ ] **Step 5: Commit** — `git commit -m "feat(fa): magic script sheet + sheet↔palette sync guard"`

---

### Task 10: 최종 검증 + 문서 갱신

**Files:**
- Modify: `docs/BACKLOG.md` (완전 저작 라운드 상태 갱신)
- Modify: `CLAUDE.md` (companion 완전 저작 전환 반영 — Sprint 현황 한 줄 + `COMPANION_LLM` 플래그)

- [ ] **Step 1: 전체 게이트** — `npm run typecheck` 클린 출력 첨부 + `npm test` 전체 PASS 출력 첨부.
- [ ] **Step 2: gpt- 인벤토리 (절대룰 #2 확인)** — `grep -rEn "['\"]gpt-" supabase/functions/` 실행, 결과가 시작 시점 대비 **감소**(story-questions에서 플래너·2attempt 소멸, garnish 1곳 잔존)했는지 대조. 모델 문자열 변경 0건 확인.
- [ ] **Step 3: OFF/Strong 불변 확인** — `git diff main -- supabase/functions/story-questions/index.ts`에서 변경이 `companionNative` 분기 내부(및 그 import)로 한정되는지 육안 검증. non-companion 경로 diff 0.
- [ ] **Step 4: 문서 갱신 + Commit** — BACKLOG: "완전 저작 구조 라운드 ✅ / 다음: 마법 시트 사용자 검수 → 5테마 저작". CLAUDE.md 해당 절 갱신. `git commit -m "docs: full-authored round status + COMPANION_LLM flag"`
- [ ] **Step 5: 최종 보고** — 형식: [변경 내용] · [영향 분석] · [검증 완료(증거)] · [검증 못한 것: Edge 런타임 실동작(배포는 6테마 저작 후)·garnish ON 경로 실측] · [남은 위험: 미저작 5테마는 기계 폴백 품질(머지 전 시트 라운드로 해소)]. **reviewer 에이전트 호출**(DoD 채점) 후 사용자 검수 대기 — 머지·배포 없음.

---

## Self-Review 결과

- **스펙 커버리지**: §①팔레트(T2·T3) §②소스맵(T4) §③렌더러(T4) §④상태(T5) §⑤소멸(T5·T7) §⑥플래그(T5) §⑦배선(T5·T6) §⑧시트(T9) 검증게이트 1·2·3(T1-T8·T10), 4(실플레이)·5(book-gen coverage)는 배포 후 라운드 — 플랜 범위 밖(스펙 §구현 순서 2·4).
- **의도적 편차 2건**: ① V2 식별자 유지(Global Constraints에 명시) ② transitions는 S3/S4/S5만(S2는 소스 맵상 소비처 없음 — 스펙 §①의 Record에서 축소).
- **타입 일관성**: `RenderedChoice`(기존 유지)·`AuthoredTurn`·`QaPair`·접근자 시그니처를 태스크 간 동일 표기로 검수 완료.
