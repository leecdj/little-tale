# 부록 Phase 2a — 단어 사전 + 선택기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `factPack` 하나로 그 아이 책의 목표 낱말 5개(고유 3 + 범용 2)를 **결정론으로** 뽑는 순수 계층을 만들고, nature 테마 시드 사전을 저작한다.

**Architecture:** 사전은 `${theme}/${background}` 키의 고유어 테이블 + 테마 무관 범용 풀 두 갈래다. 선택기는 `factPack.keyLocations[0]`(= 배경)으로 고유어 테이블에 도달하고, 부족분을 범용 풀에서 채운다. **UI·DOM·이미지·본문 페이지 수 의존 0.**

**Tech Stack:** TypeScript(순수 모듈) · `node --test` · 저작물은 코드 안 테이블(레포 선례 = `companionBookProse.ts`)

## Global Constraints

- **스펙 원본**: `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` — 이 계획은 그 스펙의 **Phase 2 중 데이터 계층(2a)**이다. 화면(무대·슬롯 1·지도 CTA)은 **2b 별도 계획서**.
- **결정론**: `Math.random`·`Date.now` 금지. 같은 입력 → byte-동일 출력(S2).
- **불변식 1**: 모든 표제어에 **gloss(뜻풀이) 한 줄**이 있어야 한다 — 없으면 테스트 실패(S4).
- **불변식 6 / S11**: 부록 코드는 **본문 페이지 수를 참조하지 않는다**(`STORYBOOK_PAGE_COUNT` import 0건).
- **S3**: 사전에 없는 낱말이 문항에 나오지 않는다.
- **낱말 구성(D11)**: 5 = **고유어 3 + 범용 Tier 2 2**.
- **시드 테마(D15)**: **nature만** 저작한다. 나머지 5테마는 이 계획 범위 밖.
- **저작 분담**: gloss 초안은 **AI가 쓰고 사람이 검수**(`CLAUDE.md` 분담 조항).
- **어투**: 아이가 듣는 문장은 `docs/content/voice-bible.md`를 따른다 — **대시(—) 금지 · 문어체(사뿐히·살포시류) 금지 · 존댓말**.
- **브랜치**: `feat/appendix-dictionary` (main에서 분기). main 직접 커밋·본인 머지 금지(절대룰 #9).
- **검증 명령**: `npm run verify` (= `npm test` + `npm run typecheck` + `npm run docs-lint`). `tsc -p tsconfig.json` 금지.

## 확정된 사실 (실측 — 이 계획의 전제)

| # | 사실 | 근거 |
|---|---|---|
| P1 | `factPack.keyLocations[0]`이 **배경**이다 | `companionBook.ts:359` `keyLocations: [state.background]` |
| P2 | **시드 ↔ 배경이 1:1** | nature s0=시냇가 · s1=꽃밭 · s2=큰 나무 · s3=단풍 언덕 (실행 확인) |
| P3 | 그래서 `${theme}/${background}` = 시드 식별자. 분기 A·B는 **같은 배경을 공유**한다 | P1+P2 |
| P4 | 배경은 테마당 4개 → **배경 4 × 고유어 10 = 40** = 결정 3의 테마당 40 | `PALETTES[theme].backgrounds` |
| P5 | nature 고유어 후보 **51개**(6테마 중 최소) · 교육용 범용 풀 **67개** | `scripts/appendix_word_scan.ts` |
| P6 | 경로당 범용 가용 **최소 14** → 2개 뽑기가 48/48 성립 | 같은 도구 |

⚠️ **P3의 귀결**: 같은 배경을 쓰는 A·B 두 권은 **같은 고유어 10개 풀**에서 뽑는다. 3개씩이므로 분기로 오프셋을 주어 겹침을 줄인다(Task 3).

## File Structure

| 파일 | 책임 |
|---|---|
| `src/lib/appendix/appendixTypes.ts` (신규) | `WordEntry`·`WordRole`·`AppendixWordSet` 타입만. 로직 0 |
| `src/lib/appendix/wordDictionary.ts` (신규) | **저작물** — `${theme}/${background}` → 고유어 테이블 + 범용 풀. 조회 함수 2개 |
| `src/lib/appendix/wordDictionary.test.ts` (신규) | 스키마 게이트 — gloss 누락·음절 불일치·id 중복·범용 부족을 **기계가** 잡는다 |
| `src/lib/appendix/selectAppendixWords.ts` (신규) | `factPack` → `WordEntry[5]`. 순수·결정론 |
| `src/lib/appendix/selectAppendixWords.test.ts` (신규) | 결정론·구성비·nature 8경로 전수 |

---

### Task 1: 타입 + 사전 스키마 게이트 (사전은 아직 비어 있다)

먼저 **게이트를 세우고** 저작을 그 안에 붓는다. 반대로 하면 저작 60건을 다 쓴 뒤에야 규칙 위반을 안다.

**Files:**
- Create: `src/lib/appendix/appendixTypes.ts`
- Create: `src/lib/appendix/wordDictionary.ts`
- Test: `src/lib/appendix/wordDictionary.test.ts`

**Interfaces:**
- Consumes: 없음 (첫 태스크)
- Produces — Task 2·3이 이 이름 그대로 쓴다:
  - `type WordRole = "distinctive" | "universal"`
  - `interface WordEntry { id; word; role; pos; gloss; syllables; onsetKey; partnerIds; }`
  - `distinctiveWordsFor(theme: string, background: string): WordEntry[]`
  - `universalWords(): WordEntry[]`
  - `allWordEntries(): WordEntry[]`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/appendix/wordDictionary.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { allWordEntries, distinctiveWordsFor, universalWords } from "./wordDictionary.ts";

const NATURE_BACKGROUNDS = ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"];

test("불변식 1: 모든 표제어에 gloss가 있다 — 없으면 그냥 또 하나의 유아 게임이다", () => {
  const missing = allWordEntries().filter((e) => !e.gloss || e.gloss.trim().length < 4);
  assert.deepEqual(missing.map((e) => e.id), [], "gloss 없는 표제어");
});

test("id가 중복되지 않는다 — 중복되면 선택기가 같은 낱말을 두 번 낸다", () => {
  const ids = allWordEntries().map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("syllables를 이으면 word와 같다 — 조각 게임(슬롯 3)이 이걸 쓴다", () => {
  for (const e of allWordEntries()) {
    assert.equal(e.syllables.join(""), e.word, `${e.id}: 음절 분해 불일치`);
  }
});

test("onsetKey는 word의 첫 글자다 — 첫소리 찾기(활동 ⑥)가 이걸 쓴다", () => {
  for (const e of allWordEntries()) assert.equal(e.onsetKey, e.word[0], `${e.id}: 첫소리 불일치`);
});

test("partnerIds는 실재하는 id만 가리킨다", () => {
  const ids = new Set(allWordEntries().map((e) => e.id));
  for (const e of allWordEntries()) {
    for (const p of e.partnerIds) assert.ok(ids.has(p), `${e.id} → 없는 짝꿍 ${p}`);
  }
});

test("voice-bible: gloss에 대시(—)가 없다", () => {
  const bad = allWordEntries().filter((e) => e.gloss.includes("—"));
  assert.deepEqual(bad.map((e) => e.id), []);
});

test("nature 배경 4곳 모두 고유어를 10개씩 갖는다 (배경4 × 10 = 테마당 40)", () => {
  for (const bg of NATURE_BACKGROUNDS) {
    const ws = distinctiveWordsFor("nature", bg);
    assert.equal(ws.length, 10, `nature/${bg} 고유어 수`);
    for (const w of ws) assert.equal(w.role, "distinctive");
  }
});

test("범용 풀이 20개 이상이다 — 경로당 2개를 뽑아도 카탈로그가 반복되지 않게", () => {
  const u = universalWords();
  assert.ok(u.length >= 20, `범용 풀 ${u.length}개`);
  for (const w of u) assert.equal(w.role, "universal");
});

test("고유어와 범용어의 id 공간이 겹치지 않는다", () => {
  const uni = new Set(universalWords().map((e) => e.id));
  for (const bg of NATURE_BACKGROUNDS) {
    for (const w of distinctiveWordsFor("nature", bg)) {
      assert.ok(!uni.has(w.id), `${w.id}가 양쪽에 있다`);
    }
  }
});

test("없는 키는 빈 배열 — 미저작 테마가 예외를 던지지 않는다", () => {
  assert.deepEqual(distinctiveWordsFor("magic", "마법 숲"), []);
  assert.deepEqual(distinctiveWordsFor("nature", "없는배경"), []);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test src/lib/appendix/wordDictionary.test.ts`
Expected: FAIL — `Cannot find module './wordDictionary.ts'`

- [ ] **Step 3: 타입을 쓴다**

`src/lib/appendix/appendixTypes.ts`:

```ts
/**
 * 부록 단어 사전 타입.
 *
 * ⚠️ 이 계층은 **본문 페이지 수를 모른다**(스펙 불변식 6 · S11).
 *    본문이 20장이든 15장이든 부록은 같다.
 */

/** 고유어 = 그 책의 색이 있는 낱말 / 범용 = 여러 책에 걸친 교육용 Tier 2 */
export type WordRole = "distinctive" | "universal";

export interface WordEntry {
  /** 안정 키. TTS 클립 파일명도 이 값을 쓴다(별도 audioId를 두지 않는다 — 항상 같은 값이라 중복이다). */
  id: string;
  word: string;
  role: WordRole;
  /** "의태어" | "명사" | "동사" | "형용사" | "부사" */
  pos: string;
  /** 정답 순간에 읽어주는 확장 발화(PEER-E). **불변식 1 — 비면 테스트가 실패한다.** */
  gloss: string;
  /** 슬롯 3 조각 게임용. 이으면 word가 되어야 한다. */
  syllables: string[];
  /** 첫소리 찾기(활동 ⑥)용. word의 첫 글자. */
  onsetKey: string;
  /** 짝꿍말 찾기(활동 ④)용. 같은 사전 안의 id만. */
  partnerIds: string[];
}

/** 한 책의 목표 낱말 5개 — 고유 3 + 범용 2(스펙 D11) */
export interface AppendixWordSet {
  distinctive: WordEntry[];
  universal: WordEntry[];
  all: WordEntry[];
}
```

- [ ] **Step 4: 빈 사전 + 조회 함수를 쓴다**

`src/lib/appendix/wordDictionary.ts` — 이 단계에서는 **테이블이 비어 있다**. Task 2가 채운다.

```ts
import type { WordEntry } from "./appendixTypes.ts";

/**
 * 부록 단어 사전 — **저작물**.
 *
 * 키가 `${theme}/${background}`인 이유: 런타임에 오는 것은 `factPack`이고
 * 거기에 배경이 그대로 실린다(`companionBook.ts:359` `keyLocations: [state.background]`).
 * 그리고 시드 ↔ 배경이 1:1이라 이 키 하나로 시드가 특정된다.
 *
 * ⚠️ 분기 A·B는 **같은 배경을 공유**한다 → 같은 10개 풀에서 3개씩 뽑는다.
 *    겹침을 줄이는 것은 선택기의 몫이다(`selectAppendixWords`).
 */
const DISTINCTIVE: Record<string, WordEntry[]> = {};

/** 테마를 가리지 않는 교육용 Tier 2 풀. 여러 책에 반복돼도 좋다 — 목적이 소유감이 아니라 학습이다. */
const UNIVERSAL: WordEntry[] = [];

export function distinctiveWordsFor(theme: string, background: string): WordEntry[] {
  return DISTINCTIVE[`${theme}/${background}`] ?? [];
}

export function universalWords(): WordEntry[] {
  return UNIVERSAL;
}

export function allWordEntries(): WordEntry[] {
  return [...Object.values(DISTINCTIVE).flat(), ...UNIVERSAL];
}
```

- [ ] **Step 5: 실패가 "빈 사전" 때문인지 확인한다**

Run: `node --test src/lib/appendix/wordDictionary.test.ts 2>&1 | grep -E "^(✔|✖)"`
Expected: 스키마 테스트(gloss·id중복·음절·첫소리·짝꿍·대시)는 **통과**(빈 배열이라 위반 0), 개수 테스트 3건(`nature 배경 4곳`·`범용 풀 20개 이상`·없는 키는 통과)은 **실패**.

이게 정상이다 — 게이트가 서 있고 저작만 비었다.

- [ ] **Step 6: 타입 확인 후 커밋**

```bash
npm run typecheck
git checkout -b feat/appendix-dictionary
git add src/lib/appendix/appendixTypes.ts src/lib/appendix/wordDictionary.ts src/lib/appendix/wordDictionary.test.ts
git commit -m "feat(appendix): 단어 사전 타입 + 스키마 게이트 (사전은 비어 있음)

저작을 붓기 전에 게이트를 먼저 세운다 — 반대로 하면 60건을 다 쓴
뒤에야 규칙 위반을 안다. gloss 누락(불변식 1)·음절 불일치·id 중복·
짝꿍 참조·대시 금지를 기계가 잡는다.

사전 키 = \${theme}/\${background}. 런타임에 오는 factPack이 배경을
그대로 싣고(companionBook.ts:359) 시드↔배경이 1:1이라 이 키로
시드가 특정된다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: nature 시드 사전 저작 (고유 40 + 범용 20)

**Files:**
- Modify: `src/lib/appendix/wordDictionary.ts` (`DISTINCTIVE`·`UNIVERSAL` 테이블을 채운다)

**Interfaces:**
- Consumes (Task 1): `WordEntry` · `DISTINCTIVE` · `UNIVERSAL`
- Produces: Task 3이 `distinctiveWordsFor("nature", bg)`로 10개씩, `universalWords()`로 20개 이상을 받는다

- [ ] **Step 1: 후보를 뽑는다**

Run: `node scripts/appendix_word_scan.ts > /tmp/appendix-candidates.json`

그리고 nature 경로별 고유어 후보를 본다:

```bash
node -e "
const r=require('/tmp/appendix-candidates.json');
console.log('범용 풀 후보:', r.eduPoolTop.join(' '));
"
```

⚠️ 후보에는 **활용형 조각이 섞여 있다**(`가라앉`·`즈음`·`웃던`). 형태소 분석기가 없어서 생기는 알려진 한계이고, **거르는 게 이 태스크의 일**이다(스펙 D12 "사람이 확정").

- [ ] **Step 2: 배경별 고유어 10개씩을 고른다 — 고르는 규칙**

각 배경(`시냇가`·`꽃밭`·`큰 나무`·`단풍 언덕`)마다 **정확히 10개**. 아래를 **전부** 만족하는 것만:

1. **그 배경의 산문에 실제로 나온다** — 확인: `node -e "const {bookBodyProseFor}=require('./supabase/functions/_shared/prompts/companionBookProse.ts'); console.log(bookBodyProseFor('nature',0,0).join('\n'))"` (시드 0 = 시냇가, 1 = 꽃밭, 2 = 큰 나무, 3 = 단풍 언덕)
2. **표제어 꼴이다** — 활용형·연결어미 금지(`웃던`✗ `가라앉`✗). 명사는 기본형, 용언은 `~하다`/`~다` 기본형으로 적되 `word`는 **책에 나온 형태**를 쓴다
3. **4~8세가 뜻을 물을 만한 낱말이다** — 이미 아는 말(`나무`·`친구`·`하늘`)은 뺀다
4. **2음절 이상**

각 항목은 이 꼴로 쓴다(실제 예 — nature/시냇가):

```ts
const NATURE_STREAM: WordEntry[] = [
  {
    id: "n-stream-joljol",
    word: "졸졸졸",
    role: "distinctive",
    pos: "의태어",
    gloss: "물이 가늘게 이어서 흐르는 소리예요.",
    syllables: ["졸", "졸", "졸"],
    onsetKey: "졸",
    partnerIds: ["n-stream-sinaetmul"],
  },
  {
    id: "n-stream-sinaetmul",
    word: "시냇물",
    role: "distinctive",
    pos: "명사",
    gloss: "들이나 산에서 조그맣게 흐르는 물이에요.",
    syllables: ["시", "냇", "물"],
    onsetKey: "시",
    partnerIds: ["n-stream-joljol"],
  },
  // … 같은 꼴로 8개 더
];
```

**gloss 쓰는 법** (`voice-bible.md` + 스펙 §3.4):
- **존댓말 종결**(`~예요`/`~해요`). 반말 0
- **한 문장**. 그 낱말보다 쉬운 말로만 설명한다
- **대시(—) 금지 · 문어체(사뿐히·살포시류) 금지**
- 낱말 자신을 뜻풀이에 쓰지 않는다(`졸졸졸은 졸졸졸 흐르는…` ✗)

- [ ] **Step 3: 범용 풀 20개를 고른다**

`eduPoolTop`에서 고른다. 활용형 조각을 빼고 나면 이런 것들이 남는다 — `쿵쾅쿵쾅`·`몽글몽글`·`뿌듯하게`·`다급하게`·`우뚝`·`한창`·`도무지`·`노을`·`포근하게`·`깜짝`·`걸음`·`마주`.

```ts
const UNIVERSAL: WordEntry[] = [
  {
    id: "u-kungkwang",
    word: "쿵쾅쿵쾅",
    role: "universal",
    pos: "의태어",
    gloss: "가슴이 크게 뛰거나 무거운 것이 울리는 소리예요.",
    syllables: ["쿵", "쾅", "쿵", "쾅"],
    onsetKey: "쿵",
    partnerIds: ["u-ppudeus"],
  },
  {
    id: "u-ppudeus",
    word: "뿌듯하게",
    role: "universal",
    pos: "부사",
    gloss: "마음이 가득 차서 기분이 좋은 모습이에요.",
    syllables: ["뿌", "듯", "하", "게"],
    onsetKey: "뿌",
    partnerIds: ["u-kungkwang"],
  },
  // … 같은 꼴로 18개 더
];
```

- [ ] **Step 4: 테이블을 배선한다**

```ts
const DISTINCTIVE: Record<string, WordEntry[]> = {
  "nature/시냇가": NATURE_STREAM,
  "nature/꽃밭": NATURE_FLOWERS,
  "nature/큰 나무": NATURE_BIGTREE,
  "nature/단풍 언덕": NATURE_AUTUMN,
};
```

⚠️ **키의 배경 문자열은 `PALETTES.nature.backgrounds`와 글자까지 같아야 한다**(`"큰 나무"`의 공백 포함). 확인:
`node -e "const {PALETTES}=require('./supabase/functions/_shared/prompts/companionPalette.ts'); console.log(JSON.stringify(PALETTES.nature.backgrounds))"`

- [ ] **Step 5: 게이트를 통과시킨다**

Run: `node --test src/lib/appendix/wordDictionary.test.ts`
Expected: **10 passed / 0 failed**

실패하면 그 항목을 고친다 — 특히 `syllables` 이음과 `onsetKey`는 손으로 쓰다 어긋나기 쉽다.

- [ ] **Step 6: 산문 실재 검증 (이 태스크의 진짜 게이트)**

사전에 넣은 고유어가 **정말 그 배경의 책에 나오는지** 기계로 확인한다. `src/lib/appendix/wordDictionary.test.ts` 맨 아래에 추가:

```ts
import { bookBodyProseFor } from "../../../supabase/functions/_shared/prompts/companionBookProse.ts";

const SEED_BY_BACKGROUND: Record<string, number> = {
  "시냇가": 0, "꽃밭": 1, "큰 나무": 2, "단풍 언덕": 3,
};

test("고유어는 그 배경의 책 산문에 실제로 나온다 — '내 책 낱말'이라는 주장의 근거", () => {
  for (const [bg, seed] of Object.entries(SEED_BY_BACKGROUND)) {
    const prose = [0, 1].flatMap((br) => bookBodyProseFor("nature", seed, br) ?? []).join(" ");
    for (const e of distinctiveWordsFor("nature", bg)) {
      assert.ok(prose.includes(e.word), `nature/${bg}: "${e.word}"가 산문에 없다`);
    }
  }
});
```

Run: `node --test src/lib/appendix/wordDictionary.test.ts`
Expected: **11 passed / 0 failed**

- [ ] **Step 7: 커밋**

```bash
npm run verify
git add src/lib/appendix/wordDictionary.ts src/lib/appendix/wordDictionary.test.ts
git commit -m "feat(appendix): nature 시드 사전 저작 (고유 40 + 범용 20)

배경 4곳 × 고유어 10 + 테마 무관 범용 Tier2 20. gloss는 AI 초안이며
사람 검수 대상이다(커널 분담 조항).

게이트 하나를 더 붙였다: 고유어가 **그 배경의 책 산문에 실제로
나오는지**를 기계가 확인한다. '내 책에서 나온 낱말'이라는 CTA 주장의
근거가 코드에 잠긴다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: 선택기 — `factPack` → 낱말 5개

**Files:**
- Create: `src/lib/appendix/selectAppendixWords.ts`
- Test: `src/lib/appendix/selectAppendixWords.test.ts`

**Interfaces:**
- Consumes (Task 1·2): `WordEntry` · `AppendixWordSet` · `distinctiveWordsFor` · `universalWords`
- Produces — 2b가 이 시그니처를 쓴다:
  - `selectAppendixWords(input: { theme: string; background: string; branch: number }): AppendixWordSet | null`
  - `backgroundFromFactPack(factPack: { keyLocations?: unknown } | null | undefined): string | null`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

`src/lib/appendix/selectAppendixWords.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { backgroundFromFactPack, selectAppendixWords } from "./selectAppendixWords.ts";

const NATURE = [
  { bg: "시냇가", branch: 0 }, { bg: "시냇가", branch: 1 },
  { bg: "꽃밭", branch: 0 }, { bg: "꽃밭", branch: 1 },
  { bg: "큰 나무", branch: 0 }, { bg: "큰 나무", branch: 1 },
  { bg: "단풍 언덕", branch: 0 }, { bg: "단풍 언덕", branch: 1 },
];

test("nature 8경로 전수: 항상 5개 · 고유 3 + 범용 2", () => {
  for (const { bg, branch } of NATURE) {
    const set = selectAppendixWords({ theme: "nature", background: bg, branch });
    assert.ok(set, `${bg}/${branch} 결과 없음`);
    assert.equal(set!.all.length, 5, `${bg}/${branch} 총 개수`);
    assert.equal(set!.distinctive.length, 3);
    assert.equal(set!.universal.length, 2);
  }
});

test("결정론: 같은 입력 두 번은 완전히 같다", () => {
  const a = selectAppendixWords({ theme: "nature", background: "꽃밭", branch: 0 });
  const b = selectAppendixWords({ theme: "nature", background: "꽃밭", branch: 0 });
  assert.deepEqual(a, b);
});

test("한 세트 안에 같은 낱말이 두 번 들어가지 않는다", () => {
  for (const { bg, branch } of NATURE) {
    const set = selectAppendixWords({ theme: "nature", background: bg, branch })!;
    const ids = set.all.map((w) => w.id);
    assert.equal(new Set(ids).size, 5, `${bg}/${branch} 중복`);
  }
});

test("같은 배경의 A·B는 고유어가 완전히 같지 않다 — 분기 오프셋이 실제로 작동한다", () => {
  for (const bg of ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"]) {
    const a = selectAppendixWords({ theme: "nature", background: bg, branch: 0 })!;
    const b = selectAppendixWords({ theme: "nature", background: bg, branch: 1 })!;
    const same = a.distinctive.filter((w) => b.distinctive.some((x) => x.id === w.id));
    assert.ok(same.length < 3, `${bg}: A·B 고유어가 3개 모두 같다`);
  }
});

test("음성 대조: 미저작 테마는 null — 조용히 빈 세트를 내지 않는다", () => {
  assert.equal(selectAppendixWords({ theme: "magic", background: "마법 숲", branch: 0 }), null);
  assert.equal(selectAppendixWords({ theme: "nature", background: "없는배경", branch: 0 }), null);
});

test("모든 결과 낱말에 gloss가 있다 (S4를 선택기 출력에서도 잠근다)", () => {
  for (const { bg, branch } of NATURE) {
    for (const w of selectAppendixWords({ theme: "nature", background: bg, branch })!.all) {
      assert.ok(w.gloss.trim().length >= 4, `${w.id} gloss 없음`);
    }
  }
});

test("backgroundFromFactPack: keyLocations 첫 값을 읽는다", () => {
  assert.equal(backgroundFromFactPack({ keyLocations: ["시냇가"] }), "시냇가");
});

test("backgroundFromFactPack: 없거나 모양이 다르면 null — 구세션 복원에서 터지지 않는다", () => {
  assert.equal(backgroundFromFactPack(null), null);
  assert.equal(backgroundFromFactPack(undefined), null);
  assert.equal(backgroundFromFactPack({}), null);
  assert.equal(backgroundFromFactPack({ keyLocations: [] }), null);
  assert.equal(backgroundFromFactPack({ keyLocations: [123] }), null);
});
```

- [ ] **Step 2: 실패를 확인한다**

Run: `node --test src/lib/appendix/selectAppendixWords.test.ts`
Expected: FAIL — `Cannot find module './selectAppendixWords.ts'`

- [ ] **Step 3: 구현을 쓴다**

`src/lib/appendix/selectAppendixWords.ts`:

```ts
import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";
import { distinctiveWordsFor, universalWords } from "./wordDictionary.ts";

/** 스펙 D11 — 5낱말 = 고유 3 + 범용 2 */
const DISTINCTIVE_COUNT = 3;
const UNIVERSAL_COUNT = 2;

/**
 * 문자열 → 안정 해시. `Math.random` 없이 "골고루 흩어진 결정론"을 만든다.
 * (같은 입력이면 영원히 같은 값 — 스펙 불변식 5.)
 */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** 풀에서 n개를 결정론으로 고른다. 시작점을 seed로 옮기고 한 칸씩 건너뛴다. */
function pick(pool: WordEntry[], n: number, seed: string): WordEntry[] {
  if (pool.length === 0 || n <= 0) return [];
  const take = Math.min(n, pool.length);
  const start = hash(seed) % pool.length;
  // 보폭을 풀 크기와 서로소로 잡아야 같은 항목을 다시 밟지 않는다.
  let step = (hash(`${seed}#step`) % (pool.length - 1)) + 1;
  while (gcd(step, pool.length) !== 1) step = (step % (pool.length - 1)) + 1;
  const out: WordEntry[] = [];
  for (let i = 0; i < take; i++) out.push(pool[(start + i * step) % pool.length]);
  return out;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * 그 책의 목표 낱말 5개.
 *
 * ⚠️ 분기 A·B는 **같은 배경을 공유**하므로 같은 고유어 풀에서 뽑는다.
 *    seed에 branch를 넣어 시작점을 옮겨야 두 권이 같은 3개가 되지 않는다.
 *
 * 미저작 테마·배경이면 **null**을 낸다 — 빈 세트를 조용히 내면 부록이
 * 낱말 0개로 렌더돼 무엇이 잘못됐는지 안 보인다.
 */
export function selectAppendixWords(input: {
  theme: string;
  background: string;
  branch: number;
}): AppendixWordSet | null {
  const { theme, background, branch } = input;
  const distinctivePool = distinctiveWordsFor(theme, background);
  const universalPool = universalWords();
  if (distinctivePool.length < DISTINCTIVE_COUNT) return null;
  if (universalPool.length < UNIVERSAL_COUNT) return null;

  const key = `${theme}/${background}/${branch}`;
  const distinctive = pick(distinctivePool, DISTINCTIVE_COUNT, key);
  const universal = pick(universalPool, UNIVERSAL_COUNT, `${key}#u`);
  return { distinctive, universal, all: [...distinctive, ...universal] };
}

/**
 * `factPack`에서 배경을 꺼낸다.
 * 근거: `companionBook.ts:359` `keyLocations: [state.background]`.
 */
export function backgroundFromFactPack(
  factPack: { keyLocations?: unknown } | null | undefined,
): string | null {
  const loc = factPack?.keyLocations;
  if (!Array.isArray(loc) || loc.length === 0) return null;
  const first = loc[0];
  return typeof first === "string" && first.length > 0 ? first : null;
}
```

- [ ] **Step 4: 통과를 확인한다**

Run: `node --test src/lib/appendix/selectAppendixWords.test.ts`
Expected: **8 passed / 0 failed**

⚠️ `같은 배경의 A·B는 고유어가 완전히 같지 않다` 테스트가 실패하면 `pick`의 보폭이 A·B에서 같은 값이 됐다는 뜻이다 — `seed`에 branch가 들어갔는지 확인한다.

- [ ] **Step 5: 본문 결합 0 확인 (S11)**

Run: `grep -rn "STORYBOOK_PAGE_COUNT\|storyConstants" src/lib/appendix/`
Expected: **출력 0줄**

- [ ] **Step 6: 커밋 + PR**

```bash
npm run verify
git add src/lib/appendix/selectAppendixWords.ts src/lib/appendix/selectAppendixWords.test.ts
git commit -m "feat(appendix): factPack → 목표 낱말 5개 선택기

고유 3 + 범용 2(D11), 결정론(Math.random 0), nature 8경로 전수 테스트.
분기 A·B가 같은 배경을 공유하므로 seed에 branch를 넣어 두 권이 같은
고유어 3개가 되지 않게 한다.

미저작 테마는 빈 세트가 아니라 null — 조용히 비면 부록이 낱말 0개로
렌더돼 무엇이 잘못됐는지 안 보인다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
git push -u origin feat/appendix-dictionary
gh pr create --base main --title "feat(appendix): 단어 사전 + 선택기 (Phase 2a)"   --body "부록 Phase 2의 데이터 계층. UI 0 · 이미지 0 · 본문 페이지 수 의존 0.

## 무엇
- nature 시드 사전(배경 4 × 고유어 10 + 범용 Tier2 20)
- \`factPack\` → 목표 낱말 5개(고유 3 + 범용 2) 결정론 선택기

## 게이트
- 불변식 1: 모든 표제어에 gloss — 없으면 실패(S4)
- 고유어가 **그 배경의 책 산문에 실제로 나오는지** 기계 확인
- 결정론(S2) · nature 8경로 전수(S1) · 본문 결합 0(S11)

## 다음
2b(무대·슬롯 1·지도 CTA)가 이 계층을 소비한다. 나머지 5테마 저작은 별도 라운드."
```

---

## Self-Review 결과

**1. 스펙 커버리지 (Phase 2a 범위)**

| 스펙 요구 | 태스크 |
|---|---|
| §3.6 `WordEntry` 구조 | T1 — 단 `audioId`는 **제외**했다: 항상 `id`와 같은 값이라 중복이고, 파일명은 `id`로 만들면 된다 |
| §3.6 사전 키 = 팔레트 값 | T1 — `${theme}/${background}`, 근거는 P1·P2 |
| D11 고유 3 + 범용 2 | T3 `DISTINCTIVE_COUNT`/`UNIVERSAL_COUNT` |
| D13 테마당 40 | T2 — 배경 4 × 10, 테스트가 강제 |
| D15 시드 = nature | T2 — nature만 |
| 불변식 1 (gloss) / S4 | T1 스키마 테스트 + T3 출력 테스트 (이중) |
| 불변식 5 (결정론) / S2 | T3 — `hash` 기반, `Math.random` 0 |
| 불변식 6 / S11 | T3 Step 5 grep |
| S1 (항상 5개) | T3 — nature 8경로 전수 |
| S3 (사전 밖 낱말 0) | 구조적으로 성립 — 선택기가 사전 배열만 반환한다 |

**범위 밖(2b로)**: S5 지원강도 · S6 티저 동일성 · S10 SFX · S12 활동 조합 · §4 무대 · §6 시각 · §7 CTA.

**2. 플레이스홀더**: 없음. T2의 저작은 "10개 채우기"가 아니라 **고르는 규칙 4개 + 실제 예시 코드 + 기계 게이트**로 명세돼 있다.

**3. 타입 일관성**: `WordEntry` 필드명이 T1→T2→T3에서 동일. `distinctiveWordsFor(theme, background)`·`universalWords()`가 T1 정의 그대로 T3에서 소비된다. `AppendixWordSet`의 `distinctive`/`universal`/`all` 세 필드도 T1 정의와 T3 반환이 일치.

## 구현자에게: 알려진 함정

- **`"큰 나무"`에 공백이 있다.** 사전 키를 `"큰나무"`로 쓰면 조회가 조용히 빈 배열을 내고, Task 1의 개수 테스트에서만 잡힌다.
- **`syllables`·`onsetKey`는 손으로 쓰다 반드시 어긋난다.** 게이트가 잡아 주니 먼저 쓰고 테스트로 고치는 편이 빠르다.
- **`pick`의 보폭이 풀 크기와 서로소가 아니면** 같은 항목을 다시 밟아 중복이 난다. `gcd` 루프를 지우지 말 것.
