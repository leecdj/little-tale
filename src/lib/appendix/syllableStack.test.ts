import { test } from "node:test";
import assert from "node:assert/strict";
import { initStackAt, initStackFor, tapPiece, isStackDone, stackWordsFor, filledSyllables } from "./syllableStack.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";

const W = (id: string, word: string): WordEntry => ({
  id, word, role: "distinctive", pos: "명사", gloss: `${word}의 뜻이에요.`,
  syllables: word.split(""), onsetKey: word[0], partnerIds: [],
});
const SET = (ws: WordEntry[]): AppendixWordSet => ({ distinctive: ws, universal: [], all: ws });

const ALL_BG: Record<string, string[]> = {
  nature: ["시냇가", "꽃밭", "큰 나무", "단풍 언덕"],
  adventure: ["숲속 산책길", "시냇가", "초록 언덕", "깜깜 동굴"],
  magic: ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"],
  family: ["거실 소파", "고소한 부엌", "마당 그네", "포근한 침대"],
  friendship: ["놀이터", "나무 아지트", "잔디 운동장", "소풍 언덕"],
  growth: ["도서관", "작은 무대", "미술 교실", "자전거 동산"],
};

/**
 * 🔴 판은 **다섯 낱말 전부**다(편집장 결정 2026-08-06). 종전엔 `stackTargetFor`가 하나만
 *    골라서 이 장만 문항이 하나였다("하나만 되고 그다음 건 안 되더라").
 */
test("두 음절 이상인 낱말은 전부 판이 된다 — 세트 순서 그대로", () => {
  const ws = stackWordsFor(SET([W("a", "돌"), W("b", "네잎클로버"), W("c", "둥지"), W("d", "조약돌")]));
  assert.deepEqual(ws.map((w) => w.word), ["네잎클로버", "둥지", "조약돌"], "1음절만 빠진다");
});

test("음절이 전부 같은 낱말도 판에 남는다 — 쉬어 가는 칸이지 결함이 아니다", () => {
  const ws = stackWordsFor(SET([W("a", "짝짝짝"), W("b", "조약돌")]));
  assert.deepEqual(ws.map((w) => w.word), ["짝짝짝", "조약돌"]);
});

test("n번째 판을 세운다 — 범위를 넘으면 null(그 장이 끝났다는 신호)", () => {
  const set = SET([W("a", "조약돌"), W("b", "둥지")]);
  assert.equal(initStackAt(set, "k", 0)!.word.word, "조약돌");
  assert.equal(initStackAt(set, "k", 1)!.word.word, "둥지");
  assert.equal(initStackAt(set, "k", 2), null);
});

test("조각을 순서대로 탭하면 완성된다", () => {
  let s = initStackFor(W("a", "조약돌"), "k");
  assert.equal(isStackDone(s), false);
  for (const syl of s.word.syllables) {
    const p = s.pieces.find((x) => !x.placed && x.syllable === syl)!;
    s = tapPiece(s, p.id);
  }
  assert.equal(isStackDone(s), true);
  assert.deepEqual(filledSyllables(s), ["조", "약", "돌"]);
});

test("틀린 조각은 아무것도 잃지 않는다 — 벌 금지(스테이크≠벌)", () => {
  const s0 = initStackFor(W("a", "조약돌"), "k");
  const wrong = s0.pieces.find((p) => p.syllable !== s0.word.syllables[0])!;
  const s1 = tapPiece(s0, wrong.id);
  assert.equal(s1.filled, 0, "진행이 깎이면 벌이다");
  assert.equal(s1.pieces.filter((p) => p.placed).length, 0);
  assert.equal(s1.shakeId, wrong.id, "흔들림만 남는다");
});

test("틀린 뒤에도 맞는 조각을 누르면 그대로 진행된다 — 판이 초기화되지 않는다", () => {
  let s = initStackFor(W("a", "조약돌"), "k");
  const wrong = s.pieces.find((p) => p.syllable !== s.word.syllables[0])!;
  s = tapPiece(s, wrong.id);
  const right = s.pieces.find((p) => p.syllable === s.word.syllables[0])!;
  s = tapPiece(s, right.id);
  assert.equal(s.filled, 1);
  assert.equal(s.shakeId, null);
});

/** 같은 음절이 둘 이상인 낱말 — 값으로 찾으면 엉뚱한 조각이 사라진다. */
test("중복 음절은 **탭한 그 조각**이 놓인다 (씩씩하게)", () => {
  let s = initStackFor(W("u", "씩씩하게"), "k");
  const first = s.pieces.filter((p) => p.syllable === "씩")[0];
  s = tapPiece(s, first.id);
  assert.equal(s.pieces.find((p) => p.id === first.id)!.placed, true);
  assert.equal(s.pieces.filter((p) => p.syllable === "씩" && !p.placed).length, 1, "나머지 하나는 남아야 한다");
});

test("완성 뒤 탭은 무시된다 — 완성 화면이 뒤집히지 않는다", () => {
  let s = initStackFor(W("a", "조약돌"), "k");
  for (const syl of s.word.syllables) {
    s = tapPiece(s, s.pieces.find((x) => !x.placed && x.syllable === syl)!.id);
  }
  const after = tapPiece(s, s.pieces[0].id);
  assert.deepEqual(after, s);
});

test("결정론 — 같은 씨앗이면 배치가 같다(불변식 5, Math.random 금지)", () => {
  const a = initStackFor(W("a", "네잎클로버"), "same");
  const b = initStackFor(W("a", "네잎클로버"), "same");
  assert.deepEqual(a.pieces.map((p) => p.id), b.pieces.map((p) => p.id));
});

/**
 * 🔴 **원래 순서 그대로면 게임이 아니다.** 왼쪽부터 그냥 누르면 되는 판이 나오면 안 된다.
 *
 * ⚠️ 음절이 중복된 낱말(`까르르`)은 배열이 원본과 겹칠 수 있고 그건 무해하다 —
 *    조각이 눈으로 구별되지 않으므로 아이에겐 같은 판이다. 그래서 **음절이 전부 다른**
 *    낱말에서만 검사한다. (전부 같은 낱말은 위 테스트가 목표에서 아예 뺀다.)
 */
test("섞인 조각이 원래 순서와 같지 않다 — 음절이 전부 다른 낱말, 전 경로", () => {
  const bad: string[] = [];
  for (const [theme, bgs] of Object.entries(ALL_BG)) {
    for (const bg of bgs) {
      for (const branch of [0, 1]) {
        const set = selectAppendixWords({ theme, background: bg, branch });
        if (!set) continue;
        const s = initStackAt(set, `${theme}/${bg}/${branch}`, 0);
        if (!s) { bad.push(`${theme}/${bg}/${branch}: 목표 없음`); continue; }
        const allDistinct = new Set(s.word.syllables).size === s.word.syllables.length;
        if (!allDistinct) continue;
        const asIs = s.pieces.every((p, i) => p.syllable === s.word.syllables[i]);
        if (asIs) bad.push(`${theme}/${bg}/${branch}: ${s.word.word} 그대로`);
      }
    }
  }
  assert.deepEqual(bad, []);
});

/** 🔴 48경로 전부에서 **다섯 판**이 서는가 — 이 장만 문항이 하나로 줄면 여정이 끊긴다. */
test("48경로 전부에서 낱말 다섯이 모두 판이 된다", () => {
  const bad: string[] = [];
  let paths = 0;
  for (const [theme, bgs] of Object.entries(ALL_BG)) {
    for (const bg of bgs) {
      for (const branch of [0, 1]) {
        paths++;
        const set = selectAppendixWords({ theme, background: bg, branch })!;
        const n = stackWordsFor(set).length;
        if (n !== set.all.length) bad.push(`${theme}/${bg}/${branch}: ${n}/${set.all.length}판`);
      }
    }
  }
  assert.equal(paths, 48);
  assert.deepEqual(bad, [], "1음절 낱말이 섞이면 그 경로만 판이 넷이 된다");
});
