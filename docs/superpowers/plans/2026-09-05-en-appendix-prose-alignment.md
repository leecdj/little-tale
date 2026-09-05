# 영어 부록 낱말 정합 — 구현 계획 (v3)

> **For agentic workers:** **한 Phase씩** 실행한다. Phase가 끝날 때마다 `reviewer` 검수를 통과해야 다음으로 간다. 진행 표시는 체크박스(`- [ ]`).
>
> **v1·v2가 검수에서 각각 FAIL했다**(2026-09-05). v2가 고친 것: Phase 0 커밋 가능성 · 「새 그림 0장」 정의 · 순서 뒤집기 · 라이브 자 · 제거 작업 누락.
> **v3가 고치는 것**: ①**순서 뒤집기의 인과가 틀렸다** — `null`이 아니라 `isEnglishSet()` 실패로 **한국어 사전에 조용히 강등**된다(아래 §0) ②**Phase 1이 지금 초록인 `npm test` 게이트 셋을 깬다**(`rhymeCollect.test.ts` — 그 파일이 계획에 없었다) ③**한·영 거울 계약을 깨야 한다** — 그것이 이 계획의 진짜 one-way 결정이고 **Phase 1 전에 ADR로 박아야 한다** ④성공기준이 어느 «호출 경로»인지 안 적혀 있어 Phase 2의 48/48이 원리적으로 불가능했다.

**Goal:** 영어책 부록이 아이에게 주는 낱말 다섯이 **전부 그 책에 실제로 있게** 만든다 — 한국어가 2026-09-01에 한 것과 같은 구조로.

**Architecture:** 한국어 처방을 옮기되 **순서를 뒤집는다.** 한국어는 「제거 → 삽입」이었지만 영어는 **「삽입 → 재매핑 → 제거」**여야 한다. 영어 풀이 한국어보다 얇아서, 제거를 먼저 하면 분기 풀이 다섯 밑으로 내려가고 `isEnglishSet()`이 거짓이 되어 **그 영어책이 한국어 사전으로 조용히 강등된다**(§0 「순서가 안전인 이유」). 새 그림은 굽지 않는다 — 영어 사전은 한국어와 **id를 공유**하므로 고침은 「새 낱말 추가」가 아니라 **기존 id의 영어 낱말을 그 그림이 여전히 보여 주는 다른 낱말로 다시 매기는 것**이다.

**Tech Stack:** TypeScript · `node --test`(로직) · `node scripts/*.ts`(게이트 스크립트) · 결정론 선택기(해시)

**Spec:** 이 문서 §0(측정)이 스펙이다. 원 검수 = 2026-09-05, 아티팩트 「영어 낱말이 어긋난 자리」.

---

## Global Constraints

- **새 그림 0장 = 「EN 도달집합이 그림 있는 id 안에 머문다」.** 「새 id를 안 만든다」로는 부족하다 — 풀 크기가 바뀌면 `pick()`의 보폭이 바뀌어 **48경로의 다섯이 전부 다시 뽑히고**, 도달집합이 움직인다(v1이 놓친 것). 게다가 공유 id 268개 중 **10개는 애초에 그림이 없다**:
  `f-kitchen-taimeo` · `f-kitchen-julmunui` · `a-hill-chanchanhi` · `a-cave-meari` · `a-cave-eodukhan` · `g-stage-sojeol` · `g-bike-ultung` · `m-pond-josim` · `m-pond-munjigi` · `m-castle-pareureu`
  → **이 10개는 재매핑 대상에서 제외한다.** 판정자는 `src/lib/appendix/wordArt.test.ts`(기존 래칫)다.
- **낱말을 바꾸면 그 그림을 연다.** 그 id의 그림이 새 영어 낱말을 여전히 보여 주는지 눈으로 확인한다.
- **표제어는 교육부 초등 권장 어휘 안**이거나 그림책 사물·소리말이어야 한다(ADR-0040). ⚠️ **기계 자가 없다** — `check_en_word_level.ts`는 `--scope book|chat`뿐이고 부록 사전을 안 본다. 사람 판정으로 남기고 Phase 2의 대조 시트에 「어휘 등급」 칸을 둔다.
- **산문을 고치지 않는다.** 사전만 만진다.
- **결정론 유지**: `Math.random`·`Date.now` 금지(불변식 5).
- **`gloss`**: 한 문장 · 그 낱말보다 쉬운 말 · 대시(—) 금지 · 낱말 자신을 뜻풀이에 쓰지 않는다.
- **판정 산문은 배포본** — `companionBookProse.en.ts`의 **p1 + p2 + p3~ 전부**. 후보 JSON은 **쓰지 않는다**(§0 각주 참조).
- ⚠️ **게이트와 런타임의 대소문자 축이 다르다.** 게이트(`inBook`)는 대소문자를 무시하고
  (줄머리 대문자화를 흡수하려고), 런타임 매처 둘(`inThisBook`·`bookQuoteFor`)은 **구분한다.**
  그래서 「게이트 0/240인데 런타임이 못 찾는」 자리가 남을 수 있다 — 오늘 실측 **5건이고 전부
  범용어**(`thank you`)라 Phase 1에서 소멸한다. 「엄한 자를 만족시키면 런타임도 만족한다」는
  **경계 축에서만** 참이다.
- **실행 관례**: `node --test <파일>` · `node scripts/<이름>.ts`. `npx tsx`는 이 리포의 의존성이 아니다.
- 한 Phase = 한 브랜치 = 한 PR. `main` 직접 커밋 금지. 커밋 전 브랜치 확인(별도 호출로). **`--no-verify` 금지.**

---

## §0′. 편집장 결정 (2026-09-05 · 착수 승인판 회신)

| | 결정 | 결과 |
|---|---|---|
| ① 거울 계약 | **A — 좁힌다** | **ADR-0054** 발행 · 자 좁힘 완료(Phase 0.5) |
| ② 굴절형 | **B — 복수형·과거형은 같은 낱말로 본다** | 판정어 반영 · 기준선 재측정 |
| ③ 규모 | **확인함 — 30권+ 진행** | 실제 **37권** |

> ⚠️ **②의 실제 값을 정정한다.** 승인판에 「B = 52/240 · 27권」으로 적었는데, 그건
> `-ing`·`-ly`·`-er`까지 포함한 **느슨한** 값이었다. 편집장이 지정한 것은 **복수형·과거형
> 둘뿐**이라 실제는 **74/240 · 37권**이다(엄격 100/44와 느슨 52/27의 사이).
> 승인하신 「30권+」 안에는 들어온다.
>
> 이 규칙이 실제로 가르는 자리:
> **허용** `toes` · `whispered` · `footsteps` · `counted` · `dripped` · `sleeves`
> **불허** `muddy` · `crunchy` · `bumpy`(형용사화) · `crystal` · `ladybug` · `sandbox`(딴 낱말)

---

## §0. 측정 (스펙)

전수 실측 2026-09-05 · **배포 산문**(p1+p2+p3~) 기준 · 48경로 × 낱말 5 = 240개.

### 헤드라인은 «라이브 자»로 읽는다

`PreviewStory.tsx:1871`은 **언제나 `branch: 0`** 으로 선택기를 부른다(스키마에 분기가 없다). `pick()`이 키 해시라 B책도 A의 다섯을 받는다. 즉 아이가 실제로 받는 수는 아래 두 번째 줄이다.

| 자 | 그 책에 없는 낱말 | 어긋난 경로 | 운 없음 |
|---|---|---|---|
| **라이브 `branch:0` ← 헤드라인** | **74 / 240 (30.8%)** | **37 / 48** | 2 |
| 분기별 `branch:b` | 71 / 240 | 37 / 48 | 2 |
| 본문 없이 `branch:0` | 155 / 240 | 48 / 48 | 0 |
| *(참고) 경계만·굴절 불허* | *100 / 240* | *44 / 48* | *2* |
| *(참고) 옛 `includes`* | *47 / 240* | *21 / 48* | *2* |

⚠️ `SampleBookViewer.tsx:105`는 `book.branch`를 넘기는 **또 하나의 라이브 호출부**다. 게이트는 `wordArt.test.ts`처럼 **세 경로 전부**를 돌아야 한다: ①본문 없이 분기 0·1 ②`branch:0` + 그 책 본문(PreviewStory) ③`branch:b` + 그 책 본문(SampleBookViewer).

원인 분해: **범용어 30건(70%)** · 고유어 13건(30%).
별개 결함: **2경로는 3장이 빈 장**(다섯 중 운 가족이 0 → `RhymeCollect`가 `null`).

### 두 결함이 묶여 있다

오늘 **26경로가 운을 범용어에만 의존**하고 그중 **10경로는 그 범용어가 그 책에 없다**. 즉 «그 책에 없는 낱말»이 3장의 재료를 대신 대주고 있다. 낱말을 정직하게 고치면 그 구조대가 사라져 **운 결손이 2 → 7경로로 드러난다.** Phase 1만 하고 멈추면 안 되는 이유다.

### 제거해야 할 죽은 표제어

게이트 「표제어는 그 배경 책 산문에 실제로 나온다」 기준 위반: **126 표제어 · 46 / 48 경로**(경계 판정어 기준 — 느슨한 판정어로는 123·46이었다). 한국어는 0 / 461. 이것이 v1이 통째로 빠뜨린 작업이다.

### 🔴 순서가 안전인 이유 — 제거를 먼저 하면 «한국어로 강등»된다

v2는 인과를 「`selectAppendixWords`가 `null`을 내고 부록이 사라진다」로 적었는데 **틀렸다.**
그건 `isEnglishSet()` **위쪽의 낡은 주석**을 읽고 옮긴 것이다. 실제 기전:

```ts
function isEnglishSet(theme, background, branch, language) {
  if (!language || language === "ko") return false;
  return enDistinctiveWordsFor(theme, background, branch).length >= WORD_COUNT - EN_UNIVERSAL_COUNT
    && EN_UNIVERSAL.length >= EN_UNIVERSAL_COUNT;
}
```

Phase 1 후 `EN_UNIVERSAL_COUNT = 0`이므로 **분기 풀 ≥ 5**를 요구한다. 못 채우면 `useEn = false` →
**영어책에 한국어 낱말이 실리고 3장이 운 놀이 대신 글자 쌓기가 된다.** 부록이 사라지는 게 아니라
**조용히 언어가 갈린다** — 화면은 멀쩡해 보이고 아무 에러도 안 난다.
이건 `docs/BACKLOG.md`가 「영어 책을 읽다 낱말놀이에서 한국어를 만나는 자리」라며 닫은 바로 그 회귀다.

순서가 왜 그 순서인지가 숫자로 나온다(실측):

| 어느 시점에 제거하나 | 한국어로 강등되는 경로 |
|---|---|
| 삽입 **전에** 제거 | **24 / 48** |
| 삽입 후·재매핑 **전에** 제거 | **7 / 48** (A군) |
| 삽입 → 재매핑 **후에** 제거 | **0** |

### 게이트가 재는 「세 호출 경로」의 기준선

> 🔴 **[Phase 0에서 2차 정정 — 판정어가 틀렸다] 헤드라인이 47이 아니라 100/240이다.**
> §0 전체가 `prose.includes(word)`로 재졌는데 그 판정어는 **낱말 경계를 안 본다.**
> 한국어에선 옳았다(조사가 뒤에 붙으므로 「진흙탕」은 「진흙탕에」 안에서 온전하다).
> 영어에선 부분문자열이 **딴 낱말**을 문다 — 실측 8자리:
> `cry`⊂**crystal** · `bug`⊂**ladybug** · `toe`⊂**tiptoe** · `sand`⊂**sandbox** ·
> `mud`⊂muddy · `crunch`⊂crunchy · `bump`⊂bumpy · `drip`⊂dripped.
> **굴절형은 «없다»로 세되, 이건 갈림길이라 편집장에게 올린다**(Phase 0.5 브리프).
> 근거는 **오늘 일어나는 일**이다 — `bookQuoteFor`가 `content.includes(word)`라, 낱말 `mud`의
> «증거 문장»으로 **「The path across was all muddy.」**를 뽑고 `ListenAndFind.tsx:704`가 그것을
> 화면에 띄우며 `:301`이 읽어 준다(**언어 가드 없음**). 「네가 찾은 낱말이 여기 있었어」가
> 그 자리에서 거짓이 된다.
> ⚠️ 다만 굴절이 **다 나쁜 건 아니다** — `toe`의 증거 문장은 「A fish swam between …'s toes.」로
> 멀쩡하다. 그래서 이 축은 **작업량의 절반을 정하는 갈림길**이다: 굴절을 «있다»로 세면
> ⓑ 52/240·27경로, 안 세면 **100/240·44경로**. 엄한 쪽을 기본값으로 두되 편집장이 고른다.
> 💡 `clozeFor`의 「[mud]dy」 쪼개짐은 **미래형**이다 — 지금은 그 함수가 한글을 요구해
> 영어에서 언제나 `null`이라 빈칸 자체가 안 파인다. 그 가드를 고치는 날 실현된다.
>
> 🔴 **[1차 정정] ⓐ는 `branch:0`으로 잰다 — v1~v4가 적은 131은 라이브가 아닌 모양이었다.**
> 본문 없이 부르는 라이브 자리는 `PreviewStory`의 **로딩 중**이고 거기는 `branch: 0` 고정이다
> (`PreviewStory.tsx:1871`). 131은 `branch: b`로 잰 값인데 그 모양으로 부르는 곳은
> **`DesignPreview`(QA 하네스)뿐**이라 아이에게 닿지 않는다.
> 게이트를 세우고 첫 실행에서 숫자가 어긋나 잡았다 — 「숫자가 다르면 멈춘다」가 실제로 일했다.

경로 ⓐ(본문 없이 뽑기)는 `prose` 필터가 없어 **죽은 표제어가 풀에 남아 있는 한** 초록이 못 된다.
그래서 성공기준은 **어느 경로인지를 명시**해야 한다.

| 경로 | 지금 | 언제 초록이 되나 |
|---|---|---|
| ⓐ 본문 없이 (`branch:0`) | **155 / 240 · 48 / 48 경로 빨강** | **Phase 3**(제거)에서야 |
| ⓑ `branch:0`+본문 (PreviewStory) | **74 / 240 · 37 / 48** | Phase 2 |
| ⓒ `branch:b`+본문 (SampleBookViewer) | **71 / 240 · 37 / 48** | Phase 2 |

### 깨지는 계약 — 한·영 거울

`rhymeCollect.test.ts`가 「영어 사전의 id는 한국어판과 같아야 한다(분기 꼬리표까지)」를 강제한다.
**영어 산문 ≠ 한국어 산문**이므로 «살아 있는 배경»이 다르고, 이 계약은 구조적으로 유지될 수 없다.
범용어를 «영어가 살아 있는 배경»에 꽂는 시뮬 실측: **KO 배경 풀에 없는 편입 26건 · 분기 꼬리표 불일치 30건**.
→ 계약이 지키려던 것은 **그림 보장**이다. 그것만 남기고(«id가 KO 사전 어딘가에 있다») 배경·분기 일치는
   놓아야 한다. **이것이 이 계획의 진짜 one-way 결정이고, Phase 0.5의 ADR이 그것이다.**

### 🔴 재매핑 대상 목록은 **Phase 1 착수 시점에 다시 뽑는다**

아래 A군·B군 표는 **느슨한 판정어로 뽑은 것**이라 이제 과소평가다 — 어긋난 경로가 21에서
**37**로 늘었으므로 재매핑 대상도 14보다 많다. 표는 «모양»을 보여주는 참고로 남기고, 실제
목록은 Phase 1 첫 단계에서 `node scripts/check_en_appendix.ts`의 자 2·3 경로 목록으로 다시 뽑는다.

⚠️ **규모가 두 배가 됐다.** 편집장 승인 브리프(Phase 0.5)에 이 사실을 같이 올린다 —
「14경로 저작」으로 승인받고 30+경로를 하면 안 된다.

### (참고 · 느슨한 판정어 기준) 14경로

**A군 — 낱말이 다섯을 못 채운다 (7)** · 「재매핑 여유」 = 그 배경에서 죽어 있어 다시 매길 수 있는 id 수

| 경로 | 배경 | 살아있음 | 부족 | 재매핑 여유 |
|---|---|---|---|---|
| **`nature/s1A`** | 꽃밭 | 3/5 | 2 (**운도 0**) | **2 — 여유 0** |
| `nature/s3A` | 단풍 언덕 | 3/5 | 2 | 5 |
| `nature/s3B` | 단풍 언덕 | 4/5 | 1 | 5 |
| `magic/s1A` | 마법사 탑 | 3/5 | 2 | 4 |
| `magic/s1B` | 마법사 탑 | 4/5 | 1 | 4 |
| `magic/s3A` | 하늘 사탕성 | 3/5 | 2 | 3 |
| `growth/s0A` | 도서관 | 3/5 | 2 | 5 |

**B군 — 낱말은 충분한데 운이 없다 (7)**

| 경로 | 배경 | 살아있음 | 산문에 있는 운 후보(실측) |
|---|---|---|---|
| `nature/s0A` | 시냇가 | 5/5 | `thump`(-ump) · `small`(-all) · `light`(-ight) |
| `nature/s2A` | 큰 나무 | 6/5 | `big`(-ig) · `snow`(-ow) |
| `family/s0A` | 거실 소파 | 5/5 | `big`(-ig) · `wall`(-all) · `make`(-ake) |
| `family/s0B` | 거실 소파 | 5/5 | `gate`(-ate) · `long`(-ong) · `all`(-all) |
| **`family/s1B`** | 고소한 부엌 | 8/5 | **`top`(-op) 하나뿐** — `sat`은 굴절형이라 규칙 위반. B군에서 가장 얇다 |
| `friendship/s1A` | 나무 아지트 | 7/5 | `tap`(-ap) · `pop`(-op) · `small`(-all) · `seashell`(-ell) |
| `friendship/s2B` | 잔디 운동장 | 9/5 | `ball`(-all) · `sun`(-un) · `hug`(-ug) · `smell`(-ell) |

각 책에 운 후보가 47~73개씩 있으나 대부분 굴절형(`-ed`·`-ing`·`-y`)이라 표제어로 못 쓴다. 위 표는 **쓸 수 있는 것만** 추린 것이고, 20개 전부 그 책 산문에 실재함을 확인했다.

> **각주 — 후보 JSON을 안 쓰는 이유.** `docs/content/book-prose-candidates/en/`은 adventure·family·friendship만 16개(10p+15p)고 **growth·magic·nature는 10p 8개뿐**이다. `appendix_pool_repair.ts`의 `aliveIn`은 `COUNTS.every([15,10])`이라 15p가 없으면 그 테마 전 낱말을 «죽음»으로 본다 — 지시서가 14가 아니라 ~24경로를 지목하게 된다.

---

## 파일 구조

| 파일 | 책임 | Phase |
|---|---|---|
| `src/lib/appendix/enProse.ts` | **신설** — `enLiveProse()` 한 곳. 게이트·스크립트가 공유(테스트 파일에서 import하면 `node:test`가 부작용으로 돈다) | 0 |
| `scripts/check_en_appendix.ts` | **신설** — 게이트 본체. `npm test`가 안 줍는 이름이라 **빨간 채로 커밋된다** | 0 |
| `src/lib/appendix/selectAppendixWords.ts` | `EN_UNIVERSAL_COUNT` 폐지 · 운 보정이 「그 책에 있는 것」만 쓰게 | 1 |
| `src/lib/appendix/wordDictionaryEn.ts` | 범용 배열 해체→배경 편입(1) · 14경로 재매핑(2) · 죽은 표제어 제거(3) | 1·2·3 |
| `src/lib/appendix/wordArt.test.ts` | **기존 래칫** — 도달집합이 움직이면 붉어진다. Phase 1·2·3마다 돌린다 | 1·2·3 |
| `src/lib/appendix/rhymeCollect.test.ts` | **기존 게이트(현재 17/17 초록)** — Phase 1이 셋을 깬다: ⑴한·영 거울(id·분기 꼬리표) ⑵「어느 책이든 3장이 선다」 ⑶「뽑는 낱말에 그림이 실재한다」. ⑴은 ADR로 완화, ⑵⑶은 Phase 2가 닫는다 | 0.5·1·2 |
| `docs/decisions/00NN-en-appendix-is-not-a-mirror.md` | **신설** — 거울 계약 파기 | **0.5** |
| `src/lib/appendixDemoBeats.en.ts` | 랜딩 시연 다섯 재선정 | 4 |
| `src/lib/appendix/wordDictionaryEn.test.ts` | **신설(마지막)** — 초록이 된 뒤 `npm test`로 승격 | 5 |
| `scripts/appendix_pool_repair.ts` | `--lang en` 갈래 | 3 |

---

## Phase 0 — 자를 먼저 세운다

> **왜 스크립트인가**(v1 FAIL 지점): `.husky/pre-commit`이 `npm test`를 돌리고 `node --test`는 `**/*.test.ts`를 자동으로 줍는다. 게이트를 `*.test.ts`로 만들면 **빨간 채로는 커밋이 안 되고**, `--no-verify`는 금지다. 이 리포엔 이미 선례가 있다 — `scripts/check_child_korean.ts`가 그렇게 빨갛게 태어나 초록이 된 뒤 `npm run verify`에 편입됐다. 같은 길로 간다.

**성공기준:** `node scripts/check_en_appendix.ts`가 **exit 1**이고, 출력 숫자가 §0과 **정확히** 일치한다 —
`ⓐ 155/240·48경로 · ⓑ 74/240·37경로 · ⓒ 71/240·37경로 · 운 없음 ⓐ0·ⓑ2·ⓒ2 · 제거 대상 126표제어/46경로 · 강등 0`.
⚠️ **세 경로를 다 박는다.** v2는 ⓑ만 적었는데, 세 경로를 재라 해 놓고 한 경로 숫자만 못박으면
「숫자가 다르면 멈춘다」가 부분만 재는 자가 된다.
`npm run verify`는 **여전히 exit 0**(이 스크립트는 아직 verify에 안 넣는다).

**Files:** Create `src/lib/appendix/enProse.ts` · Create `scripts/check_en_appendix.ts`

**Interfaces:**
- Produces: `enLiveProse(theme: string, bg: string, seed: number, branch: 0|1): string | null` — 배포 영어 산문 전문. `bg`를 받는 이유: `introProseFor`·`playProseFor`가 배경 이름으로 시드를 되찾는다.

- [ ] **Step 1: 산문 접근자를 만든다 (테스트 파일이 아닌 곳에)**

```ts
// src/lib/appendix/enProse.ts
import {
  introProseFor, playProseFor, bookBodyProseFor,
} from "../../../supabase/functions/_shared/prompts/companionBookProse.en.ts";

/**
 * 배포되는 영어 산문 **전문** — 런타임(`PreviewStory`)이 아이에게 보여주는 그 글이다.
 * ⚠️ p2(`playProseFor`)를 빠뜨리면 그 쪽에만 나오는 낱말이 «없음»으로 잡힌다(2026-09-05 실사고).
 */
export function enLiveProse(theme: string, bg: string, seed: number, branch: 0 | 1): string | null {
  const body = bookBodyProseFor(theme, seed, branch);
  if (!body) return null;
  return [introProseFor(theme, bg, branch) ?? "", playProseFor(theme, bg, branch) ?? "", ...body].join(" ");
}
```

- [ ] **Step 2: 게이트 스크립트를 만든다 — 네 자, 세 호출 경로**

`scripts/check_en_appendix.ts`가 재는 것:

1. **범용 칸이 없다** — `EN_DISTINCTIVE` 전량 + `EN_UNIVERSAL`에서 `role === "universal"` 0건. ⚠️ v1은 `EN_UNIVERSAL`만 봤다 — 배경 풀 안에 남아 있으면 못 잡는다.
2. **표제어 실재** — 배경 풀의 모든 표제어가 그 책 산문에 있다(제거 대상 = 이 자의 빨강).
3. **아이가 받는 다섯이 전부 그 책에 있다** — **세 호출 경로 전부**: ⓐ본문 없이 분기 0·1 ⓑ`branch:0`+본문(PreviewStory) ⓒ`branch:b`+본문(SampleBookViewer).
4. **운 보장** — 모든 경로에서 다섯 중 운 가족을 가진 낱말이 1개 이상.
5. **한국어 강등 0** — 48 EN 경로 전부에서 `appendixWordLanguage({..., language: "en"}) === "en"`.
   ⚠️ 이 자가 없으면 강등이 「낱말이 그 책에 없다」로만 보여 **오진을 부른다**(강등된 경로는 한국어
   낱말을 받으므로 영어 산문 대조에서 전부 빨갛게 나온다 — 원인이 뒤바뀐다).

각 자는 **위반 건수와 경로 목록**을 찍고, 하나라도 빨가면 exit 1.

- [ ] **Step 3: 돌려서 «§0과 같은 숫자로» 빨간지 확인**

```bash
node scripts/check_en_appendix.ts ; echo "exit=$?"
```

기대: **exit 1** + 다섯 자 전부(위 성공기준의 그 숫자들).
⚠️ 숫자가 다르면 **여기서 멈춘다.** 자가 측정과 안 맞으면 그 자로 진행을 잴 수 없다.

- [ ] **Step 4: 회귀 0 확인 후 커밋 + reviewer**

```bash
npm run verify        # exit 0 이어야 한다 — 새 스크립트는 아직 verify 밖이다
git add src/lib/appendix/enProse.ts scripts/check_en_appendix.ts
git commit -m "test(부록): 영어 낱말 정합 게이트 — 빨간 채로 세운다"
```

reviewer에 물을 것: 세 호출 경로가 라이브를 정말 덮는가 · 자가 계약인가 프록시인가.

---

## Phase 0.5 — ADR: 영어 부록은 한국어의 거울이 아니다 (**착수 전**)

> **왜 여기인가:** v2는 ADR을 종결 Phase에 뒀는데 그건 «실행한 뒤에 기록»이다. 그리고 대상도 틀렸다 —
> one-way 결정은 「운 놀이의 재료 공급 구조」가 아니라 **한·영 거울 계약을 깨는 것**이다.
> 이 결정 없이는 Phase 1이 `npm test`를 못 넘는다.

**결정할 것:** `rhymeCollect.test.ts`의 「영어 사전의 id는 한국어판과 같아야 한다 — 배경·분기 꼬리표까지」를
**어디까지 유지하나.**

- **유지해야 하는 것**: «id가 한국어 사전 어딘가에 있다». ⚠️ **다만 이것이 그림을 보장하지는 않는다** —
  EN id 268 ≡ KO id 268로 완전히 같은데 그중 **10개는 webp가 없다.** 그 축은 처음부터 프록시였다.
  진짜 그림 보장은 **도달집합 래칫**(`wordArt.test.ts` + `rhymeCollect.test.ts`의 경로 ⓐ 그림 자)이
  주고, 이 계획은 그 래칫을 안 건드린다. 그래서 **좁혀도 그림은 안전하다.**
- **놓아야 하는 것**: «같은 배경에, 같은 분기 꼬리표로». 영어 산문 ≠ 한국어 산문이라 살아 있는 배경이
  다르다. 실측 위반 **26건(배경) · 30건(꼬리표)**.

**성공기준:** ADR 파일이 있고, 좁힌 자가 **삽입 후에도 의미 있게 빨개진다** —
즉 「id가 KO 사전에 실재」를 깨는 가짜 표제어를 하나 넣어 보면 **빨개져야** 한다.
⚠️ v3는 「좁힌 뒤에도 17/17 초록」으로 적었는데 **공허하다** — 그 시점엔 사전이 안 바뀌었으니
자를 느슨하게 하면 당연히 초록이다. 그건 좁히기가 옳았는지를 재지 않는다(자기 자를 바꿔 통과).

🔴 **ADR에 반드시 적을 것 — 분기 가드 공백 창.** 분기 꼬리표 축이 지키던 것은 그림이 아니라
「**그 분기 책의 낱말**」이다(원 주석: 마당 배경 넷이 두 분기에 다 실릴 뻔했다 · 2026-08-23).
그 대체물은 게이트 2(분기별 산문 대조)인데 **Phase 3에서야 초록**이 된다 —
즉 **Phase 0.5 ~ Phase 3 사이에 분기 가드가 없는 창**이 열린다. 그 창을 ADR에 명시한다.

- [x] **Step 1: ADR 초안** → `docs/decisions/0054-en-appendix-is-not-a-mirror-of-korean.md` — 배경/분기 일치를 놓는 대신 **무엇으로 그림을 보장하나**를 적는다
      (답: `wordArt.test.ts`의 도달집합 래칫 + 「id는 KO 사전에 실재」 축소판).
- [x] **Step 2: 🔴 편집장 승인** — 2026-09-05 회신 「A. 거울 계약을 좁힌다」 — 자를 좁히는 것은 **자기 자를 바꿔 통과하는 것과 한 끗 차이**다.
      승인 없이 완화하지 않는다. 위반 실측(26·30)과 대안(=영어를 산문 정합에서 제외)을 같이 낸다.
- [x] **Step 3: 자 좁히기 + 초록 확인** — 가짜 id 주입 시 빨감 확인(16/1 → 원복 17/17) → 커밋 + reviewer.

---

## Phase 1+2 — 범용 칸 폐지 · 14경로 재매핑 (**한 PR**)

> **왜 합치나**(v2 FAIL 지점): Phase 1만 하면 `npm test`가 빨갛다 — 도달집합이 그림 없는 id로 넘어가고
> (`wordArt.test.ts`·`rhymeCollect.test.ts`), 「어느 책이든 3장이 선다」가 5권에서 깨진다. 그 빨강을
> 끄는 것은 **재매핑(Phase 2)**이다. 둘을 나누면 Phase 1이 **자기 성공기준(`npm run verify` exit 0)을
> 구조적으로 못 넘는다.** 그래서 한 PR로 묶되 **커밋은 그대로 쪼갠다**(되돌리기 단위 유지).

### 1단계 — 삽입 (커밋 1)

**1단계 성공기준(중간 상태 — `npm test` 빨강을 허용한다):** 게이트 3ⓑ·ⓒ가 **41 / 48**(A군 7경로만 빨강) ·
게이트 4(운)가 **41 / 48**(B군 7경로 빨강) · 게이트 1(범용 칸) **초록** · 게이트 5(강등) **초록**.
**둘 다 통과 = 34/48**(34는 두 게이트의 «곱»이다 — v1이 낱말 게이트 단독값으로 잘못 적었다).

> ⚠️ **이 시점의 `npm test`는 빨갛다** — `wordArt.test.ts`(그림 없는 도달 id 5~8개)와
> `rhymeCollect.test.ts`(「어느 책이든 3장이 선다」 5권 빨강)가 깨진다. **정상이고, 2단계가 끝나야 닫힌다.**
> 커밋은 되지만(pre-commit은 `npm test`를 돌린다 → **1단계는 커밋하지 말고 2단계와 함께 커밋하거나,
> 1·2단계를 한 커밋으로 낸다**). 여기서 `--no-verify`를 쓰지 않는다.
> ⚠️ 운 결손이 **2 → 7로 늘어난다.** 정상이다(§0의 커플링).
> 🔴 **여기서 제거를 하지 않는다** — 이유는 §0 「순서가 안전인 이유」(한국어 강등 7경로).

- [ ] **Step 1: 살아 있는 범용 표제어를 배경 풀로 옮긴다**

`UNIVERSAL_EN`의 각 항목을 **그 낱말이 실제로 나오는 배경 배열**로 이동하고 `role`을 `"distinctive"`로 바꾼다. 한 낱말이 여러 배경에서 살아 있으면 각 배경에 하나씩 둔다(배경이 다르면 id 중복 허용 — 한 책에서 안 만난다). 어느 배경에서도 안 살아 있는 항목은 **이 Phase에서 버리지 말고 남겨 둔다**(Phase 3의 제거 대상).

- [ ] **Step 2: 선택기에서 범용 칸을 없앤다**

```ts
// src/lib/appendix/selectAppendixWords.ts
/**
 * 🔴 **영어의 「범용 칸」을 없앴다**(2026-09-05 · 한국어 A′와 같은 처방).
 * «어느 책에나 있겠지»라는 가정이 실측에서 반증됐다 — 아이가 받는 240개 중 47개가
 * 그 책에 없었고 그중 30개가 이 칸에서 나왔다. 살아남은 정서·태도 낱말은 배열이 아니라
 * **그 책 산문에 실제로 나오는 배경 풀**에 꽂혀 있다(`wordDictionaryEn.ts`).
 */
const EN_UNIVERSAL_COUNT = 0;
```

- [ ] **Step 3: 운 보정이 「그 책에 있는 것」만 쓰게 한다**

지금 운 보정은 `universalPool`에서 뽑는데 그 풀이 사라진다. **`distinctivePool`(이미 `inThisBook`으로 걸러진 것)**에서 운 있는 것을 찾아 바꾼다. 못 찾으면 바꾸지 않는다 — Phase 2가 데이터로 닫을 몫이다.
⚠️ `rhymeCollect.ts:57-61`의 주석(*"범용 낱말 여섯 중 여섯이 운을 가지므로 실제로는 늘 선다"*)이 이 변경으로 **거짓이 된다.** 같은 커밋에서 고쳐 적는다.

- [ ] **Step 4: 게이트 + 래칫 + 전 회귀**

```bash
node scripts/check_en_appendix.ts          # 낱말 41/48 · 운 41/48 · 둘 다 34/48
node --test src/lib/appendix/wordArt.test.ts src/lib/appendix/rhymeCollect.test.ts
```

⚠️ **여기서 `npm run verify`를 기대하지 않는다** — verify는 `npm test`로 시작하는데 이 시점의
`npm test`는 빨갛다(1단계 성공기준이 그렇게 적혀 있다). v3는 여기에 `verify exit 0`을 적어
**성립 불가능한 기준**을 세웠다. verify는 **2단계 끝에서** 잰다.
⚠️ `wordArt.test.ts`가 빨가면 **그림 없는 10개를 덜 뺀 것**이다(Global Constraints — 재매핑으로는
못 피한다. 경로 ⓐ의 `pick()`이 `word`를 안 보기 때문이다).

- [ ] **Step 5: 1·2단계를 함께 커밋 + reviewer**

🔴 **1단계 단독 커밋은 «하지 말 것»이 아니라 «되지 않는다»** — pre-commit이 `npm test`를 돌리고
`--no-verify`가 금지인 이상 빨간 중간 상태는 커밋될 수 없다. v3의 「커밋은 되지만…」은 틀린 서술이다.
되돌리기 단위는 **이 PR 하나**이고, 그 안의 경로별 커밋은 2단계에서 생긴다.

reviewer에 물을 것: 범용 id를 옮기며 잃은 것이 없는가 · 운 보정 변경이 결정론을 깨지 않는가 ·
그림 없는 10개를 빼서 다섯이 무너진 경로가 없는가.

---

### 2단계 — 재매핑 (경로당 한 커밋)

> 여기만 **저작**이다.

**2단계 성공기준(= 이 PR의 성공기준):**
- 게이트 3 **ⓑ·ⓒ 48 / 48** · 게이트 4 **48 / 48** · 게이트 5 **48 / 48**
  ⚠️ **ⓐ는 아직 빨갛다**(155/240). ⓐ는 `prose` 필터가 없어 **죽은 표제어가 풀에 남아 있는 한** 초록이
  될 수 없다 — **Phase 3에서 닫힌다.** v2는 여기서 「48/48」이라고만 적어 원리적으로 불가능한 기준을 세웠다.
- `node --test src/lib/appendix/wordArt.test.ts` **PASS**
- `node --test src/lib/appendix/rhymeCollect.test.ts` **PASS**
- `npm run verify` **exit 0** · `npm test` **초록**

**작업 규칙 (모든 경로 공통)**

1. 그 경로의 **죽은 id 목록**을 게이트 출력에서 받는다.
2. 그 책 산문에서 후보를 고른다 — 4~8세 어휘 · 구체 명사/소리말 · **굴절형(`-ed`·`-ing`·과거형) 금지**.
3. 🔴 **그 id의 그림을 연다**(`public/assets/appendix/{id}.webp`). 그림이 새 낱말을 여전히 보여 주면 채택.
4. 🔴 **그림 없는 10개 id는 쓰지 않는다**(Global Constraints 목록).
5. `gloss` · `rime`(은행에 가족 4개 이상인 어미만) · `partnerIds` 실재 확인.
6. 🔴 **14경로 밖도 예산에 있다.** 삽입으로 도달집합이 넓어지면 그림 없는 id가 **14경로 밖 배경**에서
   도달된다(실측: `a-cave` · `g-stage` · `g-bike` · `m-pond` 계열 5~8개). 그 배경들도 재매핑 대상이다 —
   v2는 「안 건드린다」고 적었지만 건드려야 한다.

- [ ] **Step 1: 반증 실험 — `nature/s1A` 하나를 먼저 한다**

> v1은 `growth/s0A`를 「가장 빡빡하다」며 먼저 하라 했는데 **틀렸다.** 관건은 살아있음이 아니라 **재매핑 여유**다. `growth/s0A`는 여유 5로 넉넉하고, **`nature/s1A`가 여유 0**이다 — 죽은 id가 `n-flower-domuji`·`n-flower-seureureu` **둘뿐**인데 **둘 다 성공해야 하고 그중 하나는 운까지** 가져야 한다.

여기가 막히면 그 경로는 산문 수정이나 3장 포기를 논해야 한다. **막히면 즉시 멈추고 계획을 다시 짠다.**

- [ ] **Step 2: A군 나머지 6경로** — `nature/s3A`(2) → `nature/s3B`(1) → `magic/s1A`(2) → `magic/s1B`(1) → `magic/s3A`(2) → `growth/s0A`(2)

- [ ] **Step 3: B군 7경로 — 운 한 자리** (§0의 후보표 사용). `family/s1B`는 쓸 수 있는 후보가 `top` 하나뿐이라 **가장 얇다** — 여기도 막히면 멈춘다.

- [ ] **Step 4: 전체 통과 확인**

```bash
node scripts/check_en_appendix.ts ; echo "exit=$?"   # 낱말·운 둘 다 48/48 (제거 대상은 아직 빨강)
node --test src/lib/appendix/wordArt.test.ts
npm run verify
```

- [ ] **Step 5: 그림 대조 시트 (사람 판정)**

재매핑한 낱말마다 **그림 · 새 낱말 · 옛 낱말 · 어휘 등급** 네 칸을 나란히 놓은 대조표를 아티팩트로 낸다. 편집장은 「이 그림이 이 낱말을 보여 주나」와 「4~8세 낱말인가」만 판정하면 된다. **이 판정 전에는 머지하지 않는다.**

- [ ] **Step 6: reviewer** — 건드린 id 전수 · `gloss` 규율 · 결정론 · 굴절형 혼입 여부.

---

## Phase 3 — 죽은 표제어 제거 (**반드시 Phase 2 뒤에**)

> 🔴 **순서가 안전이다.** 모든 경로가 살아 있는 낱말 다섯을 확보한 **뒤에만** 죽은 것을 뺀다. 거꾸로 하면 풀이 다섯 밑으로 내려가 부록이 사라진다.

**성공기준:** 게이트 2(표제어 실재)가 **초록** — 목표는 「126 → 0」이 아니라 **「그 시점 게이트 2 출력 → 0」**이다.
Phase 1의 삽입이 분기 꼬리표 없이 들어가면 그 항목이 두 분기 풀에 다 잡혀 **위반이 126보다 늘 수 있다**.
그리고 이 Phase에서 **경로 ⓐ가 비로소 초록**이 된다(155/240 → 0). 게이트 3ⓑ·ⓒ·4·5는 48/48 유지.
`wordArt.test.ts` · `rhymeCollect.test.ts` PASS.

- [ ] **Step 1: `--lang en` 갈래를 붙인다**

`scripts/appendix_pool_repair.ts`에 영어 갈래. **산문 원본은 배포본**(`enLiveProse`) — 후보 JSON이 아니다(§0 각주). 그리고 `NEED_LONG = 3`(3음절+)은 **영어에 무의미하다**(EN 표제어 268개 전부 `syllables: []`) — 영어 갈래는 그 자리에 **운 가족 1개 이상**을 본다.

- [ ] **Step 2: 지시서대로 제거 + 분기 꼬리표**

죽은 고유어를 배경 풀에서 빼고, 한 분기에서만 살아 있는 것에는 `branch` 꼬리표를 단다(한국어와 같은 규칙).

- [ ] **Step 3: 확인**

```bash
node scripts/appendix_pool_repair.ts --check --lang en ; echo "exit=$?"   # 0
node scripts/check_en_appendix.ts ; echo "exit=$?"                        # 0
node --test src/lib/appendix/wordArt.test.ts
npm run verify
```

- [ ] **Step 4: 커밋 + reviewer**

---

## Phase 4 — 랜딩 시연 정합 복구 (**필수**)

> v1은 「PR #1448이 안 머지됐으면 건너뛴다」고 적었는데 **사실이 틀렸다** — #1448은 머지 커밋 `f6ace92e`로 이미 들어왔고 이 계획 커밋의 조상이다. 건너뛰기 출구를 없앤다.

**왜 필요한가:** 랜딩 시연의 무대 다섯에 범용 id 둘(`u-dugeun`·`u-jumeok`)이 있다(`appendixDemoBeats.en.ts:62-63`). 범용 칸이 사라지면 **선택기가 만들 수 없는 세트**가 되어 시연이 제품 구조와 다른 물건을 보여준다.

**성공기준:** `node --test src/lib/appendixDemoBeats.en.test.ts` **PASS** + 랜딩에서 English 토글 시 네 장이 새 낱말로 도는 것 육안 확인.

- [ ] **Step 1: 선택기를 실제로 돌려 새 다섯을 받는다**

`scripts/print_demo_set.ts`를 만든다(리포에 남긴다 — 시연이 낡을 때마다 쓸 물건). ⚠️ `enLiveProse`는 **`src/lib/appendix/enProse.ts`에서** import한다(테스트 파일에서 가져오면 `node:test`가 부작용으로 돈다).

```ts
import { selectAppendixWords } from "../src/lib/appendix/selectAppendixWords.ts";
import { enLiveProse } from "../src/lib/appendix/enProse.ts";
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
node scripts/print_demo_set.ts
```

- [ ] **Step 2: 시연 스냅샷을 그 출력으로 교체** — 값은 전부 실제 생성기 출력. 지어내면 시연이 아니라 광고다.
- [ ] **Step 3: 계약 테스트 + 브라우저 실측**
- [ ] **Step 4: 커밋 + reviewer**

---

## Phase 5 — 종결

- [ ] 게이트를 **`npm test`로 승격**: `src/lib/appendix/wordDictionaryEn.test.ts`를 만들되
      🔴 **판정 로직을 복제하지 않는다** — `check_en_appendix.ts`가 내보내는 판정 함수를 **import**한다
      (리포 선례: `ci.yml`이 review_gate에 대해 「훅과 **같은 모듈**을 부른다」).
      🔴 **CI의 진짜 자는 `.test.ts` 쪽이다** — CI는 `npm test`·`typecheck`·`docs-lint`·`review_gate`만
      돌리고 **`npm run verify`는 안 돌린다**. verify에만 넣으면 원격 게이트가 아니다. 둘 다 건다.
- [ ] `npm run verify` **exit 0**
- [ ] 재측정 — **세 경로 전부**: ⓐ **0 / 240** · ⓑ **0 / 240** · ⓒ **0 / 240** · 어긋난 경로 **0 / 48** · 운 없음 **0** · 제거 대상 **0** · 한국어 강등 **0**
- [ ] 편집장 그림 대조 판정 완료(Phase 2 Step 5)
- [ ] `docs/BACKLOG.md:145` 항목을 닫고 `[확인법]`을 초록 형태로 교체
- [ ] `docs/DEV-LESSONS.md`에 세 줄:
  ① **한 언어에서 반증된 가정은 다른 언어에도 반증된 것으로 취급한다** — 한국어가 2026-09-01에 버린 「범용어」를 영어가 넉 달 더 썼고 그것을 재는 자가 없었다.
  ② **풀을 줄이는 수정은 채우는 수정보다 뒤에 온다** — 영어 부록에서 제거를 먼저 하면
     `isEnglishSet()`이 거짓이 되어 **영어책이 한국어 사전으로 조용히 강등된다**(24경로 실측).
     화면은 멀쩡하고 에러도 안 난다.
  ③ **낡은 주석을 인과의 근거로 쓰지 말 것** — 이 계획의 v2가 `isEnglishSet` 위쪽 주석
     (「null을 내고 부록이 통째로 사라진다」)을 읽고 인과를 틀리게 적었다. 주석은 **그 함수가
     생긴 이유**였지 지금 일어나는 일이 아니었다. 코드를 읽어야 했다.
- [ ] ADR은 **Phase 0.5에서 이미 났다**(거울 계약 파기). 여기서는 결과만 확인한다.

---

## 되돌리기

| Phase | 되돌리는 법 | 비용 |
|---|---|---|
| 0 | 스크립트 2개 삭제 | 없음(제품 무변경) |
| 1+2 | **PR 하나를 통째로 revert.** 1단계만 되돌리는 길은 없다(그 중간 상태가 커밋되지 않으므로) | 쉬움 |
| 2 안의 경로 | 경로별 커밋을 골라 revert — 단 그 경로가 다섯을 잃지 않는지 확인 | 쉬움 |
| 3 | revert. 🔴 **P2를 되돌리려면 P3를 «먼저» 되돌린다** — P3만 남긴 채 P2를 되돌리면 분기 풀이 다섯 밑으로 내려가 **한국어로 강등된다**(v2는 이 방향을 거꾸로 적었다) | 중간 |
| 4 | 시연 스냅샷만 | 쉬움 |

---

## 이 계획이 틀렸을 시나리오

**가장 유력한 것:** `nature/s1A`(재매핑 여유 0 · 운 0)에서 «산문에 있고 · 그림이 보여 주고 · 4~8세 어휘이고 · 운까지 있는» 낱말이 **두 개 다 안 나오는** 경우. 그러면 그 경로는 산문 수정(비쌈) 또는 3장 포기를 논해야 한다.

**가장 싼 확인:** Phase 2 **Step 1이 곧 그 실험이다.** `nature/s1A`를 맨 먼저 하고, 막히면 나머지 13경로에 손대기 전에 멈춘다.
