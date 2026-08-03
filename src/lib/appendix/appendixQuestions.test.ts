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

test("정답 위치가 문항마다 돈다 — 늘 첫 칸이면 아이가 소리를 안 듣고 찍는다", () => {
  const at = buildListenQuestions(SET()).map((q) => q.choices.findIndex((c) => c.id === q.answer.id));
  assert.ok(new Set(at).size >= 2, `정답 위치가 고정됐다: ${at}`);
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
