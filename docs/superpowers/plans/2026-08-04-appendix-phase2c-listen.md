# 부록 Phase 2c — 소리 듣고 찾기 (슬롯 1 활동)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 슬롯 1에서 아이가 **낱말을 듣고 카드 3장 중에 고른다.** 맞히면 뜻풀이를 읽어주고(불변식 1), 틀리면 지원이 세진다(오답 개념 없음).

**Architecture:** 문항 생성과 지원강도는 **순수 계층**(`node --test`)이고, 오디오는 기존 `generate-tts`를 그대로 쓴다 — `kind: "question"` + 이름 미포함 텍스트는 `q9/{hash}.mp3` **전역 캐시**로 들어가므로(`ttsHelpers.ts:92`) 새 엔드포인트도, 유저당 비용도 없다.

**Tech Stack:** TypeScript · React 18 · `node --test`(순수) + vitest/jsdom(컴포넌트) · 기존 `generate-tts` Edge

## Global Constraints

- **스펙 원본**: `docs/superpowers/specs/2026-08-04-book-appendix-vocabulary-design.md` (§3.1·§3.2·§3.4 · D16·D17)
- **범위 밖**: 슬롯 2·4 활동 · 슬롯 3 게임(`game-design` 스킬) · 슬롯 5 부모 카드 · 지도·CTA·무료 티저(**2d**)
- **불변식 1 (S4)**: **정답 순간마다 뜻풀이가 나온다.** 이게 빠지면 그냥 또 하나의 유아 게임이다
- **불변식 2**: **오답 개념 없음** — 부정음·"틀렸어요" 금지. 틀리면 지원이 세진다(3단)
- **불변식 5 (S2)**: 결정론 — `Math.random`·`Date.now` 금지
- **불변식 3**: 신규 이미지 0장 · **유저당 TTS 0원**(전역 캐시)
- **소리 예산(§5·S10)**: **새로 만드는 SFX ≤ 1개.** 카드 탭은 **낱말 TTS만**(SFX 없음), 오답은 **무음**, 장 완료는 §12 ⑨ 재사용
- **터치 타깃 ≥ 44px** · 토큰만(하드코딩 hex 금지) · 이모지 금지
- **react-pageflip 함정 2개**(`DEV-LESSONS.md` 2026-08-04): 리프 루트에 인라인 `style` 금지 · 자식 길이가 바뀌면 `key`에 그 축
- **브랜치**: `feat/appendix-listen`. main 직접 커밋·본인 머지 금지
- **검증**: `npm run verify` + **브라우저 실측**(`frontend` 스킬 — 커밋 전 필수)

## 확정된 사실 (실측)

| # | 사실 | 근거 |
|---|---|---|
| R1 | `kind:"question"` + 이름 미포함 → `q9/{hash}.mp3` **전역 캐시** | `ttsHelpers.ts:92` `questionCacheKey` · `:126` `questionAudioKey` |
| R2 | 씨더 선례가 있다 — 같은 엔드포인트를 순차 호출 + 429 페이싱 | `scripts/seed_tts_corpus.ts:158` |
| R3 | **1글자 = 1크레딧.** nature 낱말 60 = **190자**, 뜻풀이 60 = **1,434자** | 씨더 헤더 주석 + 실측 |
| R4 | TTS 응답은 `{ url, cached }` | `seed_tts_corpus.ts:171` |
| R5 | 낱말·뜻풀이엔 아이 이름이 없다 → R1 조건 충족 | 사전이 저작물이라 구조적으로 보장 |

## File Structure

| 파일 | 책임 |
|---|---|
| `src/lib/appendix/appendixQuestions.ts` (신규) | 낱말 5개 → 문항 5개(정답 + 오답 2). 순수·결정론 |
| `src/lib/appendix/appendixProgress.ts` (신규) | 지원강도 상태머신. **UI 없음** |
| `src/lib/appendix/appendixAudio.ts` (신규) | 낱말/뜻풀이 → TTS 요청 본문. 재생은 컴포넌트가 |
| `src/components/appendix/ListenAndFind.tsx` (신규) | 활동 UI |
| `scripts/seed_appendix_tts.ts` (신규) | 오디오 씨더 (사람이 `--run`) |

---

### Task 1: 문항 생성기

**Files:** Create `src/lib/appendix/appendixQuestions.ts` + `.test.ts`

**Interfaces:**
- Consumes: `WordEntry`·`AppendixWordSet` (Phase 2a)
- Produces: `buildListenQuestions(set: AppendixWordSet): ListenQuestion[]` · `interface ListenQuestion { answer: WordEntry; choices: WordEntry[] }`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildListenQuestions } from "./appendixQuestions.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";

const SET = () => selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!;

test("낱말 5개 → 문항 5개, 각 문항의 보기는 3개", () => {
  const qs = buildListenQuestions(SET());
  assert.equal(qs.length, 5);
  for (const q of qs) assert.equal(q.choices.length, 3);
});

test("정답이 보기 안에 정확히 한 번 들어 있다", () => {
  for (const q of buildListenQuestions(SET())) {
    assert.equal(q.choices.filter((c) => c.id === q.answer.id).length, 1);
  }
});

test("보기에 중복이 없다", () => {
  for (const q of buildListenQuestions(SET())) {
    assert.equal(new Set(q.choices.map((c) => c.id)).size, 3);
  }
});

test("오답은 같은 책의 다른 목표 낱말이다 — 그래야 그 다섯을 서로 변별한다(스펙 §3.6)", () => {
  const set = SET();
  const ids = new Set(set.all.map((w) => w.id));
  for (const q of buildListenQuestions(set)) {
    for (const c of q.choices) assert.ok(ids.has(c.id), `${c.id}는 이 책 낱말이 아니다`);
  }
});

test("다섯 낱말이 전부 한 번씩 정답이 된다 — 빠지는 낱말이 없다", () => {
  const qs = buildListenQuestions(SET());
  assert.equal(new Set(qs.map((q) => q.answer.id)).size, 5);
});

test("결정론: 같은 입력 두 번은 완전히 같다", () => {
  assert.deepEqual(buildListenQuestions(SET()), buildListenQuestions(SET()));
});

test("모든 정답에 뜻풀이가 있다 — 정답 순간의 확장 발화(불변식 1·S4)", () => {
  for (const q of buildListenQuestions(SET())) {
    assert.ok(q.answer.gloss.trim().length >= 4);
  }
});

test("낱말이 3개 미만이면 빈 배열 — 보기를 못 채우면 문항을 만들지 않는다", () => {
  const tiny = { distinctive: [], universal: [], all: SET().all.slice(0, 2) };
  assert.deepEqual(buildListenQuestions(tiny), []);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/appendix/appendixQuestions.test.ts` → 모듈 없음

- [ ] **Step 3: 구현**

```ts
import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";

/** 한 문항 — 들려주는 낱말 하나와 보기 3개(정답 포함) */
export interface ListenQuestion {
  answer: WordEntry;
  choices: WordEntry[];
}

const CHOICE_COUNT = 3;

/**
 * 소리 듣고 찾기(슬롯 1) 문항.
 *
 * 오답은 **같은 책의 다른 목표 낱말**이다(스펙 §3.6) — 저작 비용이 들지 않고,
 * 아이가 그 다섯을 서로 **변별**하게 된다(변별 = 5세 급발달 과제).
 *
 * 결정론: 인덱스 회전으로 고른다. `Math.random` 금지(불변식 5).
 */
export function buildListenQuestions(set: AppendixWordSet): ListenQuestion[] {
  const pool = set.all;
  if (pool.length < CHOICE_COUNT) return [];
  return pool.map((answer, i) => {
    // 정답 다음 두 낱말을 오답으로 — 회전이라 매 문항 조합이 달라지고, 중복이 없다.
    const choices = [answer];
    for (let step = 1; choices.length < CHOICE_COUNT; step++) {
      const cand = pool[(i + step) % pool.length];
      if (!choices.some((c) => c.id === cand.id)) choices.push(cand);
    }
    // 정답 위치를 문항마다 옮긴다 — 늘 첫 칸이면 아이가 소리를 안 듣고 찍는다.
    const at = i % CHOICE_COUNT;
    const rest = choices.slice(1);
    const ordered = [...rest.slice(0, at), answer, ...rest.slice(at)];
    return { answer, choices: ordered };
  });
}
```

- [ ] **Step 4: 통과 확인** — Run: `node --test src/lib/appendix/appendixQuestions.test.ts` → **8 passed**

- [ ] **Step 5: 커밋**

```bash
git checkout -b feat/appendix-listen
git add src/lib/appendix/appendixQuestions.ts src/lib/appendix/appendixQuestions.test.ts
git commit -m "feat(appendix): 소리 듣고 찾기 문항 생성기

오답은 같은 책의 다른 목표 낱말 — 저작 비용 0이고 그 다섯을 서로
변별하게 된다(변별 = 5세 급발달 과제).

정답 위치를 문항마다 옮긴다. 늘 첫 칸이면 아이가 소리를 안 듣고 찍는다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 2: 적응형 지원강도 상태머신

**Files:** Create `src/lib/appendix/appendixProgress.ts` + `.test.ts`

**Interfaces:**
- Produces: `type SupportLevel = 0 | 1 | 2 | 3` · `initialSupport(): SupportLevel` · `nextSupport(cur: SupportLevel): SupportLevel` · `visibleChoices(q: ListenQuestion, s: SupportLevel): WordEntry[]` · `shouldNudgeAnswer(s: SupportLevel): boolean`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { initialSupport, nextSupport, visibleChoices, shouldNudgeAnswer } from "./appendixProgress.ts";
import { buildListenQuestions } from "./appendixQuestions.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";

const Q = () => buildListenQuestions(selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!)[0];

test("지원은 0에서 시작해 1→2→3으로 오르고 3에서 멈춘다", () => {
  assert.equal(initialSupport(), 0);
  assert.equal(nextSupport(0), 1);
  assert.equal(nextSupport(1), 2);
  assert.equal(nextSupport(2), 3);
  assert.equal(nextSupport(3), 3);
});

test("2단계에서 보기가 3 → 2로 준다 (스펙 §3.4)", () => {
  const q = Q();
  assert.equal(visibleChoices(q, 0).length, 3);
  assert.equal(visibleChoices(q, 1).length, 3);
  assert.equal(visibleChoices(q, 2).length, 2);
  assert.equal(visibleChoices(q, 3).length, 2);
});

test("보기가 줄어도 정답은 절대 사라지지 않는다 — 이게 깨지면 아이가 영영 못 맞힌다", () => {
  const q = Q();
  for (const s of [0, 1, 2, 3] as const) {
    assert.ok(visibleChoices(q, s).some((c) => c.id === q.answer.id), `지원 ${s}에서 정답 소실`);
  }
});

test("3단계에서 정답 카드가 흔들린다 — 사실상 반드시 성공(S5)", () => {
  assert.equal(shouldNudgeAnswer(0), false);
  assert.equal(shouldNudgeAnswer(2), false);
  assert.equal(shouldNudgeAnswer(3), true);
});

test("결정론: 같은 지원 단계면 보기 순서까지 같다", () => {
  const q = Q();
  assert.deepEqual(visibleChoices(q, 2), visibleChoices(q, 2));
});

test("남는 오답은 정답 옆 자리 하나 — 순서가 뒤집히지 않는다", () => {
  const q = Q();
  const two = visibleChoices(q, 2);
  const idx3 = q.choices.map((c) => c.id);
  const idx2 = two.map((c) => c.id);
  assert.deepEqual(idx2, idx3.filter((id) => idx2.includes(id)));
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/appendix/appendixProgress.test.ts`

- [ ] **Step 3: 구현**

```ts
import type { WordEntry } from "./appendixTypes.ts";
import type { ListenQuestion } from "./appendixQuestions.ts";

/**
 * 지원강도 — **오답이라는 개념이 없다**(스펙 §3.4). 틀리면 벌이 아니라 도움이 세진다.
 *   0 = 처음 · 1 = 소리를 다시, 더 또렷하게 · 2 = 보기 3→2 · 3 = 정답이 살짝 흔들린다
 */
export type SupportLevel = 0 | 1 | 2 | 3;

export function initialSupport(): SupportLevel {
  return 0;
}

export function nextSupport(cur: SupportLevel): SupportLevel {
  return (cur >= 3 ? 3 : cur + 1) as SupportLevel;
}

/**
 * 그 지원 단계에서 보이는 보기.
 *
 * ⚠️ **정답은 어느 단계에서도 사라지지 않는다.** 그게 깨지면 아이가 영영 못 맞힌다.
 * 줄일 때는 정답이 아닌 것을 **뒤에서부터** 하나 뺀다 — 순서를 보존해야 화면이 튀지 않는다.
 */
export function visibleChoices(q: ListenQuestion, support: SupportLevel): WordEntry[] {
  if (support < 2) return q.choices;
  const dropIndex = q.choices.map((c) => c.id).lastIndexOf(
    [...q.choices].reverse().find((c) => c.id !== q.answer.id)!.id,
  );
  return q.choices.filter((_, i) => i !== dropIndex);
}

/** 3단계에서만 정답 카드가 살짝 흔들린다 — 사실상 반드시 성공(스펙 S5). */
export function shouldNudgeAnswer(support: SupportLevel): boolean {
  return support >= 3;
}
```

- [ ] **Step 4: 통과 확인** — Run: `node --test src/lib/appendix/appendixProgress.test.ts` → **6 passed**

- [ ] **Step 5: 커밋**

```bash
git add src/lib/appendix/appendixProgress.ts src/lib/appendix/appendixProgress.test.ts
git commit -m "feat(appendix): 적응형 지원강도 상태머신

오답 개념이 없다 — 틀리면 벌이 아니라 도움이 세진다(0→1→2→3).
정답은 어느 단계에서도 사라지지 않는다. 그게 깨지면 아이가 영영
못 맞힌다(테스트가 전 단계에서 잠근다).

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 3: 오디오 계약 + 씨더

**Files:** Create `src/lib/appendix/appendixAudio.ts` + `.test.ts` · `scripts/seed_appendix_tts.ts`

**Interfaces:**
- Produces: `appendixTtsBody(text: string, seedRunId?: string): Record<string, unknown>` · `appendixAudioTexts(words: WordEntry[]): string[]`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendixTtsBody, appendixAudioTexts } from "./appendixAudio.ts";
import { distinctiveWordsFor, universalWords } from "./wordDictionary.ts";

test("TTS 본문은 kind=question·persona=child — 전역 캐시(q9/) 조건이다", () => {
  const b = appendixTtsBody("졸졸졸");
  assert.equal(b.kind, "question");
  assert.equal(b.persona, "child");
  assert.equal(b.text, "졸졸졸");
});

test("아이 이름을 담지 않는다 — 담으면 storyId 폴더로 떨어져 전역 캐시가 깨진다", () => {
  const b = appendixTtsBody("졸졸졸");
  assert.ok(!("childName" in b));
});

test("굽는 텍스트 = 낱말 + 뜻풀이 두 벌", () => {
  const words = distinctiveWordsFor("nature", "시냇가");
  const texts = appendixAudioTexts(words);
  assert.equal(texts.length, words.length * 2);
  assert.ok(texts.includes(words[0].word));
  assert.ok(texts.includes(words[0].gloss));
});

test("중복 텍스트는 한 번만 굽는다 — 크레딧이 실제 돈이다", () => {
  const w = distinctiveWordsFor("nature", "시냇가")[0];
  assert.equal(appendixAudioTexts([w, w]).length, 2);
});

test("nature 전체 씨딩 대상이 crédit 예산 안이다 — 낱말 60 + 뜻풀이 60", () => {
  const all = [
    ...distinctiveWordsFor("nature", "시냇가"), ...distinctiveWordsFor("nature", "꽃밭"),
    ...distinctiveWordsFor("nature", "큰 나무"), ...distinctiveWordsFor("nature", "단풍 언덕"),
    ...universalWords(),
  ];
  const texts = appendixAudioTexts(all);
  assert.equal(texts.length, 120);
  const chars = texts.reduce((a, t) => a + t.length, 0);
  assert.ok(chars < 3000, `크레딧 ${chars}자 — 예산(3000) 초과`);
});
```

- [ ] **Step 2: 실패 확인** — Run: `node --test src/lib/appendix/appendixAudio.test.ts`

- [ ] **Step 3: 구현**

```ts
import type { WordEntry } from "./appendixTypes.ts";

/**
 * 부록 오디오 — **새 엔드포인트를 만들지 않는다.**
 *
 * `kind:"question"` + 이름 미포함 텍스트는 `q9/{hash}.mp3` **전역 캐시**로 들어간다
 * (`ttsHelpers.ts:92` `questionCacheKey` · `:126` `questionAudioKey`).
 * 부록 낱말·뜻풀이엔 아이 이름이 없으므로(사전이 저작물이라 구조적으로 보장) 그대로 성립한다
 * → **유저당 TTS 0원**(스펙 불변식 3).
 *
 * ⚠️ `childName`을 넣지 말 것. 넣으면 `isNameBearingText` 판정이 바뀌어 `{storyId}/` 폴더로
 *    떨어지고, 전역 캐시가 통째로 무너진다.
 */
export function appendixTtsBody(text: string, seedRunId?: string): Record<string, unknown> {
  return {
    storyId: seedRunId ?? "appendix",
    kind: "question",
    persona: "child",
    text,
  };
}

/** 씨딩·프리페치 대상 텍스트 — 낱말과 뜻풀이 두 벌. 중복은 접는다(1글자 = 1크레딧). */
export function appendixAudioTexts(words: WordEntry[]): string[] {
  const out = new Set<string>();
  for (const w of words) {
    out.add(w.word);
    out.add(w.gloss);
  }
  return [...out];
}
```

- [ ] **Step 4: 씨더를 쓴다**

`scripts/seed_appendix_tts.ts` — 기존 씨더(`seed_tts_corpus.ts`)의 페이싱·429 처리를 그대로 따른다:

```ts
/**
 * seed_appendix_tts.ts — 부록 낱말·뜻풀이 TTS 전역 캐시 씨딩.
 *
 *   node scripts/seed_appendix_tts.ts          # 열거만 — 문장 수·글자 수(=크레딧) 리포트
 *   node scripts/seed_appendix_tts.ts --run    # 실제 씨딩 (순차 호출, 페이싱)
 *
 * ⚠️ --run은 크레딧을 실제로 소모한다(1크레딧 = 1글자). 리포트로 규모 확인 후 실행.
 * 필요 env(.env): VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY
 */
import { readFileSync, existsSync } from "node:fs";
import { distinctiveWordsFor, universalWords } from "../src/lib/appendix/wordDictionary.ts";
import { appendixAudioTexts, appendixTtsBody } from "../src/lib/appendix/appendixAudio.ts";

const NATURE_BG = ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"];
const RUN = process.argv.includes("--run");

const env: Record<string, string> = {};
if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=["']?([^"'\n]+)["']?/);
    if (m) env[m[1]] = m[2];
  }
}
const base = env.VITE_SUPABASE_URL;
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY;

const words = [...NATURE_BG.flatMap((bg) => distinctiveWordsFor("nature", bg)), ...universalWords()];
const texts = appendixAudioTexts(words);
const chars = texts.reduce((a, t) => a + t.length, 0);

console.log(`대상 ${texts.length}건 · ${chars}자(= 크레딧)`);
if (!RUN) {
  console.log("열거만 했다. 실제 씨딩은 --run");
  process.exit(0);
}
if (!base || !key) { console.error(".env에 VITE_SUPABASE_URL·VITE_SUPABASE_PUBLISHABLE_KEY 필요"); process.exit(1); }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ok = 0, cached = 0, fail = 0;
for (let i = 0; i < texts.length; i++) {
  try {
    const res = await fetch(`${base}/functions/v1/generate-tts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(appendixTtsBody(texts[i], "appendix-seed")),
    });
    if (res.status === 429) { console.log(`[${i}] 429 — 11분 대기`); await sleep(11 * 60_000); i--; continue; }
    const d = (await res.json().catch(() => null)) as { cached?: boolean } | null;
    if (res.ok) { d?.cached ? cached++ : ok++; } else { fail++; console.log(`[${i}] HTTP ${res.status}`); }
  } catch (e) { fail++; console.log(`[${i}] ERR ${String(e).slice(0, 80)}`); }
  if (i % 10 === 0) console.log(`  ${i}/${texts.length} (신규 ${ok} · 캐시 ${cached} · 실패 ${fail})`);
  await sleep(1200); // 기존 씨더보다 짧게 — 건수가 1/10 수준이라 IP 한도에 여유가 있다
}
console.log(`끝: 신규 ${ok} · 캐시히트 ${cached} · 실패 ${fail}`);
```

- [ ] **Step 5: 열거 리포트 확인 (크레딧 안 씀)**

Run: `node scripts/seed_appendix_tts.ts`
Expected: `대상 120건 · 1600~1700자(= 크레딧)`

⚠️ **`--run`은 사람 승인 후에만.** 크레딧이 실제로 나간다. 리포트 숫자를 먼저 보고한다.

- [ ] **Step 6: 커밋**

```bash
node --test src/lib/appendix/appendixAudio.test.ts
npm run typecheck
git add src/lib/appendix/appendixAudio.ts src/lib/appendix/appendixAudio.test.ts scripts/seed_appendix_tts.ts
git commit -m "feat(appendix): 오디오 계약 + 씨더

새 엔드포인트를 만들지 않는다 — kind=question + 이름 미포함이면
q9/{hash}.mp3 전역 캐시로 들어가고(ttsHelpers.ts:92) 부록 낱말·뜻풀이엔
이름이 없으므로 그대로 성립한다. 유저당 TTS 0원.

씨더는 기본이 열거 리포트다. --run은 크레딧을 실제로 쓴다.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

### Task 4: 활동 UI + 슬롯 1 배선 + 브라우저 검증

**Files:** Create `src/components/appendix/ListenAndFind.tsx` + `.test.tsx` · Modify `src/components/appendix/appendixPages.tsx`

**Interfaces:**
- Consumes: `buildListenQuestions`·`initialSupport`·`nextSupport`·`visibleChoices`·`shouldNudgeAnswer`·`appendixTtsBody`
- Produces: `ListenAndFind` — props `{ questions: ListenQuestion[]; onAllDone?: () => void }`

- [ ] **Step 1: 실패하는 테스트를 쓴다**

```tsx
import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ListenAndFind } from './ListenAndFind';
import type { ListenQuestion } from '@/lib/appendix/appendixQuestions';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const A = W('a', '시냇물'), B = W('b', '둥지'), C = W('c', '풀숲');
const QS: ListenQuestion[] = [{ answer: A, choices: [A, B, C] }, { answer: B, choices: [B, C, A] }];

test('보기 카드가 3장 뜬다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(container.querySelectorAll('[data-testid="choice-card"]')).toHaveLength(3);
});

test('정답을 고르면 뜻풀이가 화면에 나온다 — 불변식 1(S4)', () => {
  const { container, getByText } = render(<ListenAndFind questions={QS} />);
  const cards = [...container.querySelectorAll('[data-testid="choice-card"]')];
  fireEvent.click(cards.find((c) => c.textContent?.includes('시냇물'))!);
  expect(getByText(/시냇물의 뜻이에요/)).toBeTruthy();
});

test('오답을 골라도 "틀렸어요"가 안 나온다 — 오답 개념 없음(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const cards = [...container.querySelectorAll('[data-testid="choice-card"]')];
  fireEvent.click(cards.find((c) => c.textContent?.includes('둥지'))!);
  expect(container.textContent).not.toMatch(/틀렸|오답|실패|아니/);
});

test('오답 2번이면 보기가 3 → 2로 준다 (지원 2단계)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => [...container.querySelectorAll('[data-testid="choice-card"]')]
    .find((c) => !c.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());
  expect(container.querySelectorAll('[data-testid="choice-card"]')).toHaveLength(2);
});

test('보기가 줄어도 정답 카드는 남는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => [...container.querySelectorAll('[data-testid="choice-card"]')]
    .find((c) => !c.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong()); fireEvent.click(wrong());
  expect(container.textContent).toContain('시냇물');
});

test('정답을 맞히면 다음 문항으로 넘어간다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const pick = (t: string) => fireEvent.click(
    [...container.querySelectorAll('[data-testid="choice-card"]')].find((c) => c.textContent?.includes(t))!);
  pick('시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(container.querySelector('[data-testid="q-index"]')!.textContent).toContain('2');
});

test('마지막 문항을 맞히면 onAllDone이 불린다', () => {
  const onAllDone = vi.fn();
  const { container } = render(<ListenAndFind questions={QS} onAllDone={onAllDone} />);
  const pick = (t: string) => fireEvent.click(
    [...container.querySelectorAll('[data-testid="choice-card"]')].find((c) => c.textContent?.includes(t))!);
  pick('시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  pick('둥지');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(onAllDone).toHaveBeenCalled();
});

test('문항이 없으면 아무것도 그리지 않는다', () => {
  const { container } = render(<ListenAndFind questions={[]} />);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});
```

- [ ] **Step 2: 실패 확인** — Run: `npx vitest run src/components/appendix/ListenAndFind.test.tsx`

- [ ] **Step 3: 구현**

```tsx
import { useCallback, useState } from "react";
import { cn } from "@/lib/utils";
import type { ListenQuestion } from "@/lib/appendix/appendixQuestions";
import {
  initialSupport, nextSupport, shouldNudgeAnswer, visibleChoices,
  type SupportLevel,
} from "@/lib/appendix/appendixProgress";

export interface ListenAndFindProps {
  questions: ListenQuestion[];
  onAllDone?: () => void;
}

/**
 * 슬롯 1 — **소리 듣고 찾기**(스펙 D16).
 *
 * 왜 이 활동인가: 낱말 오디오만으로 **100% 성립**한다(문장 빈칸은 65%). 그리고
 * **글자를 못 읽는 4세도 카드를 탭해 소리로 판별**한다 — 그게 통글자 학습 그 자체다(§3.2).
 *
 * 소리 예산(§5): 카드 탭은 **낱말 TTS만**(SFX 없음) · 오답은 **무음**(카드가 되돌아가는
 * 모션이 이미 말한다) · 새 SFX 0.
 */
export function ListenAndFind({ questions, onAllDone }: ListenAndFindProps) {
  const [qi, setQi] = useState(0);
  const [support, setSupport] = useState<SupportLevel>(initialSupport());
  const [solved, setSolved] = useState(false);

  const q = questions[qi];

  const pick = useCallback((id: string) => {
    if (!q || solved) return;
    if (id === q.answer.id) { setSolved(true); return; }
    // 오답 = 벌이 아니라 도움이 세지는 것. 부정음·문구 없음(불변식 2).
    setSupport((s) => nextSupport(s));
  }, [q, solved]);

  const goNext = useCallback(() => {
    if (qi + 1 >= questions.length) { onAllDone?.(); return; }
    setQi((i) => i + 1);
    setSupport(initialSupport());
    setSolved(false);
  }, [qi, questions.length, onAllDone]);

  if (!q) return null;
  const choices = visibleChoices(q, support);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span data-testid="q-index">{qi + 1} / {questions.length}</span>
        {support > 0 && !solved && <span>천천히 들어 볼까요</span>}
      </div>

      <ul className="flex flex-col gap-2.5">
        {choices.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              data-testid="choice-card"
              onClick={() => pick(c.id)}
              disabled={solved}
              className={cn(
                // 클레이 언어(§6.1) + 터치 타깃 44px
                "w-full min-h-[44px] rounded-2xl border-[3px] px-4 py-3 text-center text-base font-bold",
                "border-border bg-card transition-transform duration-200 ease-out",
                "shadow-[inset_0_2px_0_hsl(var(--card)/.7),0_3px_0_hsl(var(--foreground)/.10)]",
                "active:scale-[.98] disabled:opacity-70",
                shouldNudgeAnswer(support) && c.id === q.answer.id && "animate-pulse border-primary",
                solved && c.id === q.answer.id && "border-primary",
              )}
            >
              {c.word}
            </button>
          </li>
        ))}
      </ul>

      {solved && (
        // 불변식 1 — 축하만 하고 넘어가지 않는다. 뜻을 한 번 더 말해준다(PEER-E).
        <div className="flex flex-col gap-2 rounded-xl bg-primary/8 px-4 py-3">
          <p className="text-sm">{q.answer.gloss}</p>
          <button
            type="button"
            data-testid="next-question"
            onClick={goNext}
            className="self-end min-h-[44px] rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}
```

⚠️ **오디오 재생은 이 태스크에서 배선하지 않는다.** 씨딩(`--run`)이 사람 승인 대기이므로, 클립이 없는 상태로 붙이면 무음 버튼이 된다. 배선은 씨딩 완료 후 **후속 커밋**으로 — 그때 `appendixTtsBody`를 `generate-tts`에 태워 `<audio>`로 재생한다.

- [ ] **Step 4: 통과 확인** — Run: `npx vitest run src/components/appendix/ListenAndFind.test.tsx` → **8 passed**

- [ ] **Step 5: 슬롯 1에 배선**

`src/components/appendix/appendixPages.tsx` — `words`에서 문항을 만들어 슬롯 1에만 넣는다:

```tsx
import { buildListenQuestions } from "@/lib/appendix/appendixQuestions";
import { ListenAndFind } from "./ListenAndFind";
// … BuildAppendixLeavesArgs에 추가:
//   wordSet: AppendixWordSet;   ← words 대신 세트를 받는다(문항 생성에 필요)

    const page = (
      <AppendixSlotPage key={`apx-slot-${slot.index}`} slot={slot} authorName={authorName}>
        {slot.index === 1 ? <ListenAndFind questions={buildListenQuestions(wordSet)} /> : null}
      </AppendixSlotPage>
    );
```

⚠️ `AppendixSlotPage`의 `children`은 이미 있다(2b). `null`은 **자식 자리**라 안전하다 — react-pageflip이 크래시하는 건 **리프 배열**의 falsy다.

`PreviewStory.tsx`의 호출부도 `words: appendixWords!.all` → `wordSet: appendixWords!`로 바꾼다.

- [ ] **Step 6: 기계 검증** — Run: `npm run verify` → 전부 통과

- [ ] **Step 7: `frontend` 스킬로 브라우저 검증**

| # | 절차 | 기대 |
|---|---|---|
| C1 | 부록 슬롯 1 (데스크탑) | 오른쪽에 보기 카드 **3장** + `1 / 5` |
| C2 | 오답 카드 탭 2회 | 카드가 **2장으로 줄고**, "틀렸어요" 같은 문구가 **없다** |
| C3 | 정답 카드 탭 | **뜻풀이가 뜨고** "다음" 버튼이 나온다 |
| C4 | 5문항 완주 | 마지막에 `onAllDone` (지금은 no-op — 무대 성장은 2d) |
| C5 | 모바일 390×844 | 카드가 세로로 쌓이고 탭 영역 ≥44px |
| C6 | 콘솔 | 신규 에러·경고 **0** |

- [ ] **Step 8: 커밋 + PR** (`frontend` 스킬 통과 후)

---

## Self-Review

**1. 스펙 커버리지 (2c 범위)**

| 요구 | 태스크 |
|---|---|
| D16 소리 듣고 찾기 | T1·T4 |
| §3.6 오답 = 같은 책 다른 낱말 | T1 |
| §3.4 3단 지원 · S5 | T2 + C2 |
| 불변식 1 (gloss) · S4 | T1 테스트 + T4 UI + C3 |
| 불변식 2 (오답 개념 없음) | T2·T4 + C2 |
| 불변식 3 (유저당 TTS 0원) | T3 — 전역 캐시 조건 |
| D17 nature만 씨딩 | T3 씨더 |
| §5 소리 예산 · S10 | T4 — 새 SFX 0 |

**범위 밖(2d)**: 무대 성장 연동 · 지도·CTA · 무료 티저 · S6.

**2. 플레이스홀더**: 없음.

**3. 타입 일관성**: `ListenQuestion{answer,choices}`가 T1 정의 → T2 소비 → T4 소비까지 동일. `SupportLevel 0|1|2|3`이 T2 정의와 T4 상태 타입 일치.

## 구현자에게: 알려진 함정

- **`childName`을 TTS 본문에 넣지 말 것.** `isNameBearingText` 판정이 바뀌어 `{storyId}/` 폴더로 떨어지고 **전역 캐시가 통째로 무너진다**(유저당 비용 발생).
- **`--run`은 크레딧을 실제로 쓴다.** 열거 리포트를 먼저 보고하고 사람 승인을 받는다.
- **오디오 배선은 씨딩 후 후속 커밋.** 클립 없이 붙이면 무음 버튼이 된다.
- `visibleChoices`가 **정답을 지우면 아이가 영영 못 맞힌다.** 테스트가 전 단계에서 잠근다 — 그 테스트를 지우지 말 것.
