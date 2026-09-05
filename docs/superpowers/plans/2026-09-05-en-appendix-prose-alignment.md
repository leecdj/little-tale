# 영어 부록 낱말 정합 — 구현 계획

> **For agentic workers:** 이 계획은 **한 단계씩** 실행한다. 각 Phase는 독립적으로 되돌릴 수 있고, Phase가 끝날 때마다 `reviewer` 검수를 통과해야 다음으로 간다. 진행 표시는 체크박스(`- [ ]`).

**Goal:** 영어책 부록이 아이에게 주는 낱말 다섯이 **전부 그 책에 실제로 있게** 만든다 — 한국어가 2026-09-01에 한 것과 같은 구조로.

**Architecture:** 한국어의 처방을 그대로 옮긴다. ①「어느 책에나 있겠지」라고 가정하는 **범용 칸을 없애고** ②살아남은 정서·태도 낱말은 **그 책 산문에 실제로 나오는 배경 풀에만** 꽂는다. 영어에만 있는 축이 하나 더 붙는다 — 3장이 «운 모으기»라 **다섯 중 하나는 운 가족을 가져야** 한다. 새 그림은 만들지 않는다: 영어 사전은 한국어와 **id를 공유**하므로, 고치는 방법은 «새 낱말 추가»가 아니라 **기존 id에 붙은 영어 낱말을 그 그림이 여전히 보여 주는 다른 낱말로 다시 매기는 것**이다.

**Tech Stack:** TypeScript · `node --test`(로직) · vitest(컴포넌트) · 결정론 선택기(해시, `Math.random` 금지)

**Spec:** 이 문서 §0(측정)이 스펙이다. 원 검수 = 2026-09-05 세션, 아티팩트 「영어 낱말이 어긋난 자리」.

---

## Global Constraints

- **새 그림 0장.** 영어 표제어는 반드시 **기존 한국어 id**에 붙는다(`/assets/appendix/{id}.webp` 재사용). 새 id를 만들면 그 낱말은 그림 없이 나간다.
- **낱말을 바꾸면 그 그림을 열어 본다.** id의 그림이 새 영어 낱말을 여전히 보여 주는지 눈으로 확인한다. 뜻만 맞추면 그림이 어긋난다(`wordDictionaryEn.ts` 머리 규율).
- **표제어는 교육부 초등 권장 어휘 안**이거나 그림책 사물·소리말이어야 한다(ADR-0040).
- **산문을 고치지 않는다.** 이 계획은 사전만 만진다. 책 본문을 바꾸면 48권 재검수가 딸려 온다.
- **결정론 유지**: 선택기에 `Math.random`·`Date.now` 금지(불변식 5).
- **`gloss`는 한 문장·그 낱말보다 쉬운 말·대시(—) 금지.** 낱말 자신을 뜻풀이에 쓰지 않는다.
- **판정 산문은 «배포본»이다** — `supabase/functions/_shared/prompts/companionBookProse.en.ts`. 후보 JSON이 아니다(런타임이 읽는 것이 배포본이다).
- 한 Phase = 한 브랜치 = 한 PR. `main` 직접 커밋 금지. 커밋 전 브랜치 확인(별도 호출로).

---

## §0. 측정 (스펙)

전수 실측 2026-09-05 · 배포 산문 기준 · 48경로 × 낱말 5 = 240개.

| | 그 책에 없는 낱말 | 어긋난 경로 |
|---|---|---|
| 한국어 | **0 / 240 (0.0%)** | 0 / 48 |
| 영어 | **43 / 240 (17.9%)** | **21 / 48** |

원인 분해: **범용어 30건(70%)** · 고유어 13건(30%).
별개 결함: **2경로는 3장이 빈 장**(다섯 중 운 가족이 0 → `RhymeCollect`가 `null` 반환).

**처방 시뮬레이션** — 범용 칸을 없애고 «그 책에 있는 것만»으로 좁히면 **34/48이 그것만으로 성립**하고, 남는 **14경로**는 표제어를 다시 매겨야 한다. 그 14경로는 **전부 기존 id 재매핑으로 해결 가능**(새 그림 0장, 실측 확인).

🔴 **두 결함은 묶여 있다.** 지금은 «그 책에 없는 범용어»가 운을 대신 채워 3장을 살려 두고 있다. 낱말을 정직하게 고치면 그 구조대가 사라져 **운 결손이 2 → 7경로로 드러난다.** 그래서 Phase 1만 하고 멈추면 안 된다.

### 손봐야 할 14경로

**A군 — 낱말이 다섯을 못 채운다 (7)**

| 경로 | 배경 | 살아있음 | 부족 |
|---|---|---|---|
| `nature/s1A` | 꽃밭 | 3/5 | 2 (운도 0) |
| `nature/s3A` | 단풍 언덕 | 3/5 | 2 |
| `nature/s3B` | 단풍 언덕 | 4/5 | 1 |
| `magic/s1A` | 마법사 탑 | 3/5 | 2 |
| `magic/s1B` | 마법사 탑 | 4/5 | 1 |
| `magic/s3A` | 하늘 사탕성 | 3/5 | 2 |
| `growth/s0A` | 도서관 | 3/5 | 2 |

**B군 — 낱말은 충분한데 운이 없다 (7)**

| 경로 | 배경 | 살아있음 | 운 |
|---|---|---|---|
| `nature/s0A` | 시냇가 | 5/5 | 0 |
| `nature/s2A` | 큰 나무 | 6/5 | 0 |
| `family/s0A` | 거실 소파 | 5/5 | 0 |
| `family/s0B` | 거실 소파 | 5/5 | 0 |
| `family/s1B` | 고소한 부엌 | 8/5 | 0 |
| `friendship/s1A` | 나무 아지트 | 7/5 | 0 |
| `friendship/s2B` | 잔디 운동장 | 9/5 | 0 |

B군 실현 가능성 확인: 각 책 산문에 은행(`RIME_BANK`)의 운 가족에 걸리는 낱말이 **47~73개씩** 있다. 다만 대부분이 굴절형(`-ed`·`-ing`·`-y`)이라 표제어로 못 쓴다 — 쓸 수 있는 것은 구체 명사·소리말이다(`ball` · `hug` · `smell` · `top` · `tap` · `pop` · `small` · `wall` · `big` · `thump`).

---

## 파일 구조

| 파일 | 책임 | Phase |
|---|---|---|
| `src/lib/appendix/wordDictionaryEn.test.ts` | **신설** — 영어 사전의 산문 실재·다섯 보장·운 보장 게이트 | 0 |
| `scripts/appendix_pool_repair.ts` | `--lang en` 갈래 추가 — 지시서 산출 + `--check` | 0 |
| `src/lib/appendix/selectAppendixWords.ts` | `EN_UNIVERSAL_COUNT` 폐지 · 운 보정이 «그 책에 있는 것»만 쓰게 | 1 |
| `src/lib/appendix/wordDictionaryEn.ts` | 범용 배열 해체 → 배경 풀에 편입 · 14경로 표제어 재매핑 | 1·2 |
| `src/lib/appendixDemoBeats.en.ts` | 랜딩 시연 다섯의 재선정(선택기 출력과 정합) | 3 |

---

## Phase 0 — 자를 먼저 세운다

> **왜 먼저인가**: 이 리포가 언어 전환에서 검증한 순서다 — 「게이트를 **먼저** 세워 빨갛게 돌리고, 그 빨강을 끄는 것으로 진행을 잰다」. 자가 없으면 «고쳤다»가 의견이 된다.

**성공기준:** `npm test`에서 **새 게이트가 빨갛고, 빨간 건수가 §0의 측정과 일치**한다(21경로 / 43낱말 / 운 없음 2). 다른 테스트는 전부 그대로 초록.

**Files:**
- Create: `src/lib/appendix/wordDictionaryEn.test.ts`
- Modify: `scripts/appendix_pool_repair.ts`

**Interfaces:**
- Produces: `enLiveProse(theme: string, bg: string, seed: number, branch: 0|1): string | null` — 배포 영어 산문 전문(p1+p2+p3~). Phase 2의 저작 도구가 같은 함수를 쓴다. ⚠️ `bg`를 받는 이유: `introProseFor`·`playProseFor`가 배경 이름으로 시드를 되찾는다(`seedOfBackground`).

- [ ] **Step 1: 게이트 파일을 만든다 (빨갛게 나야 정상)**

`src/lib/appendix/wordDictionaryEn.test.ts`:

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendixThemes, appendixBackgroundsFor } from "./wordDictionary.ts";
import { enDistinctiveWordsFor, EN_UNIVERSAL } from "./wordDictionaryEn.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import { isPlayableRime } from "./rimeBank.ts";
import {
  introProseFor, playProseFor, bookBodyProseFor,
} from "../../../supabase/functions/_shared/prompts/companionBookProse.en.ts";

/** 배포되는 영어 산문 전문 — 런타임(`PreviewStory`)이 아이에게 보여주는 그 글이다. */
export function enLiveProse(theme: string, bg: string, seed: number, branch: 0 | 1): string | null {
  const body = bookBodyProseFor(theme, seed, branch);
  if (!body) return null;
  return [introProseFor(theme, bg, branch) ?? "", playProseFor(theme, bg, branch) ?? "", ...body].join(" ");
}

function eachPath(fn: (theme: string, bg: string, seed: number, branch: 0 | 1, prose: string) => void) {
  for (const theme of appendixThemes()) {
    const bgs = appendixBackgroundsFor(theme);
    for (let seed = 0; seed < bgs.length; seed++) {
      for (const branch of [0, 1] as const) {
        const prose = enLiveProse(theme, bgs[seed], seed, branch);
        if (prose) fn(theme, bgs[seed], seed, branch, prose);
      }
    }
  }
}

test("[EN] 「범용」 칸이 없다 — 어느 책에나 있다는 가정은 한국어가 이미 반증했다", () => {
  const universal = EN_UNIVERSAL.filter((e) => e.role === "universal");
  assert.deepEqual(universal.map((e) => e.id), [], "영어에 아직 범용 표제어가 남아 있다");
});

test("[EN] 표제어는 그 배경 책의 산문에 실제로 나온다", () => {
  const bad: string[] = [];
  eachPath((theme, bg, seed, branch, prose) => {
    for (const e of enDistinctiveWordsFor(theme, bg, branch)) {
      if (!prose.includes(e.word)) bad.push(`${theme}/s${seed}${branch ? "B" : "A"}: "${e.word}"`);
    }
  });
  assert.deepEqual(bad, [], `산문에 없는 표제어 ${bad.length}건`);
});

test("[EN] 아이가 받는 다섯이 전부 그 책에 있다 — 선택기까지 통과한 최종 확인", () => {
  const bad: string[] = [];
  eachPath((theme, bg, seed, branch, prose) => {
    const set = selectAppendixWords({ theme, background: bg, branch, language: "en", prose });
    assert.ok(set, `${theme}/s${seed}: 세트가 없다`);
    for (const w of set!.all) {
      if (!prose.includes(w.word)) bad.push(`${theme}/s${seed}${branch ? "B" : "A"}: "${w.word}"`);
    }
  });
  assert.deepEqual(bad, [], `아이가 받는 낱말 중 그 책에 없는 것 ${bad.length}개`);
});

test("[EN] 모든 경로가 운 가족을 가진 낱말을 하나 이상 준다 — 3장(운 모으기) 성립 조건", () => {
  const bad: string[] = [];
  eachPath((theme, bg, seed, branch, prose) => {
    const set = selectAppendixWords({ theme, background: bg, branch, language: "en", prose });
    if (set && !set.all.some((w) => isPlayableRime(w.rime))) {
      bad.push(`${theme}/s${seed}${branch ? "B" : "A"}`);
    }
  });
  assert.deepEqual(bad, [], `3장이 빈 장이 되는 경로 ${bad.length}개`);
});
```

- [ ] **Step 2: 돌려서 «§0과 같은 숫자로» 빨간지 확인**

```bash
npx tsx --test src/lib/appendix/wordDictionaryEn.test.ts
```

기대: **4건 중 3건 이상 FAIL.** 실패 메시지의 건수가 §0과 맞아야 한다 —
「아이가 받는 낱말 중 그 책에 없는 것 **43개**」 · 「3장이 빈 장이 되는 경로 **2개**」.
⚠️ 숫자가 다르면 **여기서 멈춘다.** 자가 측정과 안 맞으면 그 자로 진행을 잴 수 없다.

- [ ] **Step 3: `--lang en` 갈래를 붙인다 (지시서 산출기)**

`scripts/appendix_pool_repair.ts`에 영어 갈래를 더한다. 한국어 갈래와 **같은 출력 형식**(배경별 keep/drop/add)이되 산문 원본만 영어를 본다. `--check`는 «영어 48경로 성립» 문자열을 출력하고 종료코드로 갈린다.

⚠️ 지금은 `--lang`을 **조용히 무시**해서 영어를 한 번도 안 보고 `✅ 48경로 전부 성립`으로 끝난다(거짓 초록 — 2026-09-05 검수 지적).

- [ ] **Step 4: 지시서가 14경로를 지목하는지 확인**

```bash
node scripts/appendix_pool_repair.ts --lang en | tail -40
node scripts/appendix_pool_repair.ts --check --lang en ; echo "exit=$?"
```

기대: 지시서가 §0의 14경로를 지목하고, `--check`는 **exit 1**.

- [ ] **Step 5: 커밋 + reviewer**

```bash
git add src/lib/appendix/wordDictionaryEn.test.ts scripts/appendix_pool_repair.ts
git commit -m "test(부록): 영어 낱말 정합 게이트를 먼저 세운다 — 빨간 건수 43낱말·21경로·운없음 2"
```

reviewer에 물을 것: **게이트가 계약인가 프록시인가**(자기 자신을 확인할 뿐인 자는 아닌가) · 빨간 건수가 측정과 일치하는가.

---

## Phase 1 — 「범용 칸」 폐지

**성공기준:** Phase 0의 게이트 중 **「아이가 받는 다섯이 전부 그 책에 있다」가 34/48 통과**(빨강 43낱말 → 14경로분만 남음). 「범용 칸이 없다」 게이트는 **초록**. 다른 테스트 회귀 0.

⚠️ 이 Phase가 끝나면 **운 결손이 2 → 7경로로 늘어난다.** 정상이다(§0의 커플링). Phase 2에서 닫는다.

**Files:**
- Modify: `src/lib/appendix/selectAppendixWords.ts:21` (`EN_UNIVERSAL_COUNT`)
- Modify: `src/lib/appendix/wordDictionaryEn.ts` (`UNIVERSAL_EN` 해체)

- [ ] **Step 1: 범용 표제어가 어느 배경에서 살아 있는지 산출**

한국어 A′와 같은 방식이다 — 없애는 게 아니라 **그 책에 실제로 나오는 배경 풀에만 꽂는다.**

```bash
node scripts/appendix_pool_repair.ts --lang en | grep -A3 "sh("
```

- [ ] **Step 2: 살아 있는 범용 표제어를 배경 풀로 옮긴다**

`wordDictionaryEn.ts`에서 `UNIVERSAL_EN`의 각 항목을 **살아 있는 배경 배열로 이동**하고 `role`을 `"distinctive"`로 바꾼다. 한 낱말이 여러 배경에서 살아 있으면 **각 배경에 하나씩** 둔다(id 중복은 배경이 다르면 허용 — 한 책에서 만나지 않는다).

- [ ] **Step 3: 선택기에서 범용 칸을 없앤다**

```ts
// src/lib/appendix/selectAppendixWords.ts
/**
 * 🔴 **영어의 「범용 칸」을 없앴다**(2026-09-05 · 한국어 A′와 같은 처방).
 * «어느 책에나 있겠지»라는 가정이 실측에서 반증됐다 — 아이가 받는 240개 중 43개가
 * 그 책에 없었고 그중 30개가 이 칸에서 나왔다. 살아남은 정서·태도 낱말은 배열이 아니라
 * **그 책 산문에 실제로 나오는 배경 풀**에 꽂혀 있다(`wordDictionaryEn.ts`).
 */
const EN_UNIVERSAL_COUNT = 0;
```

- [ ] **Step 4: 운 보정도 「그 책에 있는 것」만 쓰게 한다**

지금 운 보정은 `universalPool`에서 뽑는데, 그 풀이 사라진다. 대신 **`distinctivePool`(이미 `inThisBook`으로 걸러진 것)**에서 운 있는 것을 찾아 바꾼다. 못 찾으면 바꾸지 않는다 — Phase 2가 데이터로 닫을 몫이다.

- [ ] **Step 5: 게이트를 돌려 34/48을 확인**

```bash
npx tsx --test src/lib/appendix/wordDictionaryEn.test.ts
npm run typecheck
```

기대: 「범용 칸이 없다」 **PASS** · 「다섯이 전부 그 책에 있다」가 **14경로분만 빨강** · 「운」 게이트가 **7경로 빨강**(2 → 7로 늘어난 것이 정상).

- [ ] **Step 6: 커밋 + reviewer**

```bash
git commit -m "refactor(부록): 영어 「범용 낱말」 칸 폐지 — 한국어 A′와 같은 처방"
```

reviewer에 물을 것: 범용 id를 배경으로 옮기며 **잃은 것이 없는가**(어느 배경에도 안 꽂힌 id가 있는가) · 운 보정 변경이 결정론을 깨지 않는가.

---

## Phase 2 — 14경로 표제어 재매핑

> 이 Phase만 **저작**이다. 코드가 아니라 판단이 든다. **한 경로 = 한 커밋**으로 쪼개, 어느 판단이 문제였는지 나중에 짚을 수 있게 한다.

**성공기준:** `npx tsx --test src/lib/appendix/wordDictionaryEn.test.ts` **4/4 PASS** = 240낱말 전부 그 책에 있고, 48경로 전부 3장이 선다.

**Files:**
- Modify: `src/lib/appendix/wordDictionaryEn.ts` (14경로가 쓰는 배경 풀)

**작업 규칙 (모든 경로 공통)**

1. `node scripts/appendix_pool_repair.ts --lang en`으로 그 경로의 **죽은 id 목록**을 받는다.
2. 그 책 산문에서 후보 낱말을 고른다 — 4~8세 어휘 · 구체 명사/소리말(굴절형 `-ed`·`-ing` 금지).
3. 🔴 **그 id의 그림을 연다**(`public/assets/appendix/{id}.webp`). 그림이 새 낱말을 여전히 보여 주면 채택, 아니면 다른 id로.
4. `gloss`를 쓴다 — 한 문장 · 그 낱말보다 쉬운 말 · 낱말 자신을 쓰지 않는다.
5. `rime`을 채운다(은행에 가족이 4개 이상 있는 어미만. 없으면 빈 문자열).
6. `partnerIds`가 실재하는 id를 가리키는지 확인.

- [ ] **Step 1: A군 7경로 — 낱말 채우기**

순서: `nature/s1A`(2) → `nature/s3A`(2) → `nature/s3B`(1) → `magic/s1A`(2) → `magic/s1B`(1) → `magic/s3A`(2) → `growth/s0A`(2). 한 경로 끝날 때마다 게이트를 돌려 빨강이 그만큼 줄었는지 본다.

⚠️ `nature/s1A`는 **낱말도 운도 없다** — 채우는 둘 중 하나를 운 있는 낱말로 고르면 두 결함이 한 번에 닫힌다.

- [ ] **Step 2: B군 7경로 — 운 한 자리 만들기**

`nature/s0A` · `nature/s2A` · `family/s0A` · `family/s0B` · `family/s1B` · `friendship/s1A` · `friendship/s2B`.

낱말 수는 충분하므로 **한 자리만** 운 있는 낱말로 바꾼다. 각 책 산문에서 확인된 후보(실측):

| 경로 | 산문에 있는 운 후보 |
|---|---|
| `nature/s0A` | `thump`(-ump) · `small`(-all) · `light`(-ight) |
| `nature/s2A` | `big`(-ig) · `snow`(-ow) |
| `family/s0A` | `big`(-ig) · `wall`(-all) · `make`(-ake) |
| `family/s0B` | `gate`(-ate) · `long`(-ong) · `all`(-all) |
| `family/s1B` | `top`(-op) · `sat`(-at) |
| `friendship/s1A` | `tap`(-ap) · `pop`(-op) · `small`(-all) · `seashell`(-ell) |
| `friendship/s2B` | `ball`(-all) · `sun`(-un) · `hug`(-ug) · `smell`(-ell) |

- [ ] **Step 3: 전체 게이트 통과 확인**

```bash
npx tsx --test src/lib/appendix/wordDictionaryEn.test.ts
node scripts/appendix_pool_repair.ts --check --lang en ; echo "exit=$?"
npm run verify
```

기대: 게이트 **4/4 PASS** · `--check` **exit 0** · `npm run verify` **exit 0**.

- [ ] **Step 4: 그림 대조 시트 (사람 눈)**

재매핑한 낱말마다 **그림 ↔ 새 낱말**을 나란히 놓은 대조표를 아티팩트로 낸다. 편집장이 «이 그림이 이 낱말을 보여 주나»만 판정하면 되게. **이 판정 전에는 머지하지 않는다.**

- [ ] **Step 5: 경로별 커밋 + reviewer 1회**

reviewer에 물을 것: 재매핑이 **그림 계약**을 지켰는가(id의 그림이 새 낱말을 보여 주는가는 사람 몫이지만, **어떤 id를 건드렸는지 전수**는 기계가 볼 수 있다) · `gloss` 규율 · 결정론.

---

## Phase 3 — 랜딩 시연 정합 복구

> **선행 조건: PR #1448 머지.** `appendixDemoBeats.en.ts`가 거기서 태어난다. 안 머지됐으면 이 Phase를 건너뛰고 Phase 4로 간다(시연은 그때 따로 맞춘다).

**성공기준:** `npx tsx --test src/lib/appendixDemoBeats.en.test.ts` **PASS**.

**왜 필요한가:** 랜딩 시연의 무대 다섯에 범용 id 둘(`u-dugeun` · `u-jumeok`)이 들어 있다. 범용 칸이 사라지면 **그 다섯은 선택기가 만들 수 없는 세트**가 된다 — 시연이 제품 구조와 다른 물건을 보여주게 된다(2026-08-06에 한 번 겪은 사고).

- [ ] **Step 1: 선택기를 실제로 돌려 새 다섯을 받는다**

`scripts/print_demo_set.ts`를 만들어 돌린다(임시 스크립트가 아니라 리포에 남긴다 — 시연이 낡을 때마다 다시 쓸 물건이다):

```ts
/** 랜딩 시연이 쓰는 그 경로의 다섯을 실제 선택기로 뽑아 찍는다. */
import { selectAppendixWords } from "../src/lib/appendix/selectAppendixWords.ts";
import { enLiveProse } from "../src/lib/appendix/wordDictionaryEn.test.ts";
import { promptForWordEn, talkQuestionForEn } from "../src/lib/appendix/parentTalkEn.ts";
import { buildRhymeRound } from "../src/lib/appendix/rhymeCollect.ts";

const [theme, bg, seed, branch] = ["adventure", "숲속 산책길", 0, 0] as const;
const prose = enLiveProse(theme, bg, seed, branch)!;
const set = selectAppendixWords({ theme, background: bg, branch, language: "en", prose })!;
console.log("다섯:", set.all.map((w) => w.word).join(" · "));
for (const w of set.all) {
  const pr = promptForWordEn(w);
  console.log(`  ${w.word.padEnd(12)} [${pr.kind}] ${talkQuestionForEn(pr, "", w)}`);
}
console.log("운 판:", JSON.stringify(buildRhymeRound(set, "/3", 0)));
```

```bash
npx tsx scripts/print_demo_set.ts
```

- [ ] **Step 2: `appendixDemoBeats.en.ts`의 다섯·보기·질문을 그 출력으로 교체**

값은 **전부 실제 생성기 출력**이어야 한다. 지어내면 시연이 아니라 광고다.

- [ ] **Step 3: 계약 테스트 + 브라우저 실측**

```bash
npx tsx --test src/lib/appendixDemoBeats.en.test.ts
```
그리고 랜딩에서 English 토글 → 네 장이 새 낱말로 도는지 눈으로.

- [ ] **Step 4: 커밋 + reviewer**

---

## Phase 4 — 종결

**성공기준:** 아래가 전부 참.

- [ ] `npm run verify` **exit 0**
- [ ] `npx tsx --test src/lib/appendix/wordDictionaryEn.test.ts` **4/4 PASS**
- [ ] `node scripts/appendix_pool_repair.ts --check --lang en` **exit 0**
- [ ] 재측정: 영어 **0 / 240 (0.0%)** · 어긋난 경로 **0 / 48** · 운 없음 **0**
- [ ] 편집장 그림 대조 판정 완료(Phase 2 Step 4)
- [ ] `docs/BACKLOG.md`의 「영어 산문↔부록 사전」 항목을 **완료로 닫고 확인법을 초록으로** 교체
- [ ] `docs/DEV-LESSONS.md`에 한 줄: **«한 언어에서 반증된 가정은 다른 언어에도 반증된 것으로 취급한다»** — 한국어가 2026-09-01에 버린 「범용어」 가정을 영어가 넉 달 더 썼고, 그 사이 그것을 재는 자가 없었다.

---

## 되돌리기

| Phase | 되돌리는 법 | 비용 |
|---|---|---|
| 0 | 게이트 파일 삭제 | 없음(제품 무변경) |
| 1 | `EN_UNIVERSAL_COUNT`를 2로, 배열 복원 | 쉬움(한 커밋 revert) |
| 2 | 경로별 커밋을 골라 revert | 쉬움 — 그래서 경로당 한 커밋이다 |
| 3 | 시연 스냅샷만 되돌림 | 쉬움 |

---

## 이 계획이 틀렸을 시나리오

**가장 유력한 것:** Phase 2에서 «산문에 있고 · 그림이 보여 주고 · 4~8세 어휘이고 · 운까지 있는» 낱말이 어떤 경로에서 **하나도 안 나오는** 경우. 그러면 그 경로는 산문을 고치거나(비쌈) 3장을 포기해야 한다.

**가장 싼 확인:** Phase 2 Step 1을 **`growth/s0A` 한 경로로 먼저** 해 본다 — 살아있음 3/5로 가장 빡빡한 경로다. 여기가 되면 나머지도 된다. 안 되면 그 자리에서 계획을 다시 짠다.
