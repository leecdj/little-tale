import { test } from "node:test";
import assert from "node:assert/strict";
import { allWordEntries, distinctiveWordsFor, universalWords } from "./wordDictionary.ts";
import { bookBodyProseFor } from "../../../supabase/functions/_shared/prompts/companionBookProse.ts";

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

/**
 * 시드 ↔ 배경은 1:1이다(실측 2026-08-04): nature s0=시냇가 · s1=꽃밭 · s2=큰 나무 · s3=단풍 언덕.
 * 분기 A(0)·B(1)는 같은 배경을 공유하므로 둘의 산문을 합쳐서 본다.
 */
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

/**
 * 계획서에 없던 게이트 — 저작 중에 구멍을 발견해 추가했다.
 *
 * 범용어도 결국 **그 아이 책의 낱말**로 제시된다. 그 책에 안 나오는 낱말을 섞으면
 * "○○이의 책에서 나온 낱말"이라는 CTA 주장이 거짓이 된다. 고유어만 검사하면
 * 그 거짓이 통과한다.
 */
test("범용어도 nature 전 배경의 산문에 나온다 — 범용은 '아무 데나 써도 되는 말'이 아니다", () => {
  for (const [bg, seed] of Object.entries(SEED_BY_BACKGROUND)) {
    const prose = [0, 1].flatMap((br) => bookBodyProseFor("nature", seed, br) ?? []).join(" ");
    for (const e of universalWords()) {
      assert.ok(prose.includes(e.word), `nature/${bg}: 범용어 "${e.word}"가 산문에 없다`);
    }
  }
});
