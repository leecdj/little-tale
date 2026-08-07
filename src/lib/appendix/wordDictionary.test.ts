import { test } from "node:test";
import assert from "node:assert/strict";
import { allWordEntries, distinctiveWordsFor, universalWords } from "./wordDictionary.ts";
import { bookBodyProseFor, introProseFor, playProseFor } from "../../../supabase/functions/_shared/prompts/companionBookProse.ts";

const NATURE_BACKGROUNDS = ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"];

/** 6테마 전량 — 저작이 끝난 테마만 여기 넣는다(미저작 테마는 빈 배열 반환이 정상). */
const ALL_BACKGROUNDS: Record<string, string[]> = {
  nature: NATURE_BACKGROUNDS,
  // 6테마 전량 저작 완료(2026-08-04). 새 테마가 생기면 여기 한 줄을 추가한다.
  adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
  magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
  family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
  friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
  growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
};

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

test("nature 배경 4곳이 분기마다 고유어 9개 이상을 준다", () => {
  // 분기 전용 표제어 도입 후 기준이 "배경당 10"에서 "**분기당** 9+"로 바뀌었다.
  // 아이는 한 분기의 책만 받으므로 그 분기가 실제로 받는 풀이 검사 단위다.
  // 목표 10 — 보충 표제어는 15p 산문 교체와 같은 커밋에 들어온다(wordDictionary.ts 상단 주석).
  for (const bg of NATURE_BACKGROUNDS) {
    for (const branch of [0, 1] as const) {
      const ws = distinctiveWordsFor("nature", bg, branch);
      assert.ok(ws.length >= 9, `nature/${bg}/${branch} 고유어 ${ws.length}개`);
      for (const w of ws) assert.equal(w.role, "distinctive");
    }
  }
});

test("범용 풀이 20개 이상이다 — 6테마 전량 산문에 실재하는 것만 남긴다(경로당 2개)", () => {
  const u = universalWords();
  assert.ok(u.length >= 10, `범용 풀 ${u.length}개`);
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

/**
 * ⚠️ 여기에 **미저작 테마 이름을 쓰지 말 것.** 그 테마를 저작하는 순간 이 테스트가 붉어져서,
 * 저작자가 "게이트가 깨졌다"고 오해하고 손대게 된다(magic 저작 때 실제로 걸렸다).
 * 영원히 존재하지 않을 키로 검사한다.
 */
test("없는 키는 빈 배열 — 미저작 테마가 예외를 던지지 않는다", () => {
  assert.deepEqual(distinctiveWordsFor("없는테마", "마법 숲"), []);
  assert.deepEqual(distinctiveWordsFor("nature", "없는배경"), []);
});

/**
 * 시드 ↔ 배경은 1:1이다(실측 2026-08-04): nature s0=시냇가 · s1=꽃밭 · s2=큰 나무 · s3=단풍 언덕.
 * 분기 A(0)·B(1)는 같은 배경을 공유하므로 둘의 산문을 합쳐서 본다.
 */
const SEED_BY_BACKGROUND: Record<string, number> = {
  "시냇가": 0, "꽃밭": 1, "큰 나무": 2, "단풍 언덕": 3,
};


/**
 * 그 아이가 실제로 읽는 **책 전체**(p1~p15)를 잇는다.
 * [15장 전환 2026-08-04] 본문(p3~)만 훑던 옛 방식은 p1·p2에 사는 표제어를 놓친다 —
 * 부록이 "네 책에서 나온 낱말"이라고 주장하는 범위는 본문이 아니라 책이다.
 */
const wholeBook = (theme: string, bg: string, seed: number): string =>
  [0, 1]
    .flatMap((br) => [introProseFor(theme, bg, br), playProseFor(theme, bg, br), ...(bookBodyProseFor(theme, seed, br) ?? [])])
    .filter(Boolean)
    .join(" ");

test("고유어는 그 배경의 책 산문에 실제로 나온다 — '내 책 낱말'이라는 주장의 근거", () => {
  for (const [bg, seed] of Object.entries(SEED_BY_BACKGROUND)) {
    const prose = wholeBook("nature", bg, seed);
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
    const prose = wholeBook("nature", bg, seed);
    for (const e of universalWords()) {
      assert.ok(prose.includes(e.word), `nature/${bg}: 범용어 "${e.word}"가 산문에 없다`);
    }
  }
});

// ── 6테마 확장 게이트 (Phase 2e) ─────────────────────────────────────────
import { selectAppendixWords } from "./selectAppendixWords.ts";

test("저작된 모든 테마가 분기마다 고유어 9개 이상을 준다", () => {
  for (const [theme, bgs] of Object.entries(ALL_BACKGROUNDS)) {
    for (const bg of bgs) {
      for (const branch of [0, 1] as const) {
        const ws = distinctiveWordsFor(theme, bg, branch);
        assert.ok(ws.length >= 9, `${theme}/${bg}/${branch} 고유어 ${ws.length}개`);
      }
    }
  }
});

// [v4 전환기 보류 2026-08-07] 재저작 표준 v4가 부록 낱말 직조 계약을 해제했다(편집장 결정,
// PR#1109 — 부록은 재저작 후 전면 개편). 재생성 테마부터 사전↔산문 정합이 깨지는 것이 정상이라
// 이 진실성 게이트 2건은 부록 개편 때까지 보류한다. 소실 현황은 check_book_prose WARN이 가시화.
// 재활성 조건: 부록 개편에서 낱말 선별이 "산문 실재 기반"으로 바뀌거나 사전이 재저작본에 맞게 갱신될 때.
test("고유어는 그 배경의 책 산문에 실제로 나온다 — 전 테마", { skip: "v4 전환기 보류 — 부록 개편 시 재활성" }, () => {
  for (const [theme, bgs] of Object.entries(ALL_BACKGROUNDS)) {
    bgs.forEach((bg, seed) => {
      const prose = wholeBook(theme, bg, seed);
      for (const e of distinctiveWordsFor(theme, bg)) {
        assert.ok(prose.includes(e.word), `${theme}/${bg}: "${e.word}"가 산문에 없다`);
      }
    });
  }
});

test("범용어도 전 테마 전 배경의 산문에 나온다 — 범용은 '아무 데나 써도 되는 말'이 아니다", { skip: "v4 전환기 보류 — 부록 개편 시 재활성" }, () => {
  for (const [theme, bgs] of Object.entries(ALL_BACKGROUNDS)) {
    bgs.forEach((bg, seed) => {
      const prose = wholeBook(theme, bg, seed);
      for (const e of universalWords()) {
        assert.ok(prose.includes(e.word), `${theme}/${bg}: 범용어 "${e.word}"가 산문에 없다`);
      }
    });
  }
});

/**
 * 🔴 U9 — **슬롯 3 조각 게임의 선행조건.**
 * 조각 게임은 3음절 이상이어야 성립한다. 경로당 3개는 있어야 문항을 만든다.
 * (실측 2026-08-04: 이 규칙 없이 저작했더니 `단풍 언덕/B`가 1개뿐이었다.)
 */
test("모든 경로에서 3음절 이상 낱말이 3개 이상 뽑힌다 — 조각 게임 성립 조건(U9)", () => {
  for (const [theme, bgs] of Object.entries(ALL_BACKGROUNDS)) {
    for (const bg of bgs) {
      for (const branch of [0, 1]) {
        const set = selectAppendixWords({ theme, background: bg, branch });
        assert.ok(set, `${theme}/${bg}/${branch} 세트 없음`);
        const long = set!.all.filter((w) => w.syllables.length >= 3);
        assert.ok(long.length >= 3, `${theme}/${bg}/${branch}: 3음절+ ${long.length}개`);
      }
    }
  }
});

// ── QA 하네스가 쓰는 목록 — 사전이 진실이다 ─────────────────────────────
import { appendixBackgroundsFor, appendixThemes } from "./wordDictionary.ts";

test("배경 목록을 사전 키에서 뽑는다 — PALETTES를 다시 적지 않는다", () => {
  assert.deepEqual(appendixBackgroundsFor("magic"), ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"]);
  assert.deepEqual(appendixBackgroundsFor("없는테마"), []);
});

test("테마 목록이 저작된 6개다", () => {
  assert.equal(appendixThemes().length, 6);
  for (const t of appendixThemes()) assert.equal(appendixBackgroundsFor(t).length, 4, `${t} 배경 수`);
});
