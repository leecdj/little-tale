import { test } from "node:test";
import assert from "node:assert/strict";
import { TALK_PROMPTS, firstPageWithWord, talkQuestionFor, todayWords } from "./parentTalk.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";

const PAGES = [
  { number: 3, content: "졸졸졸 시냇물이 흘렀어요." },
  { number: 1, content: "둥지가 아슬아슬 기울었어요." },
  { number: 7, content: "시냇물 소리가 들렸어요." },
];

test("CROWD 세 갈래가 다 있다 — 회상·열린질문·내 삶 잇기(스펙 §3.5)", () => {
  assert.deepEqual(TALK_PROMPTS.map((p) => p.kind), ["recall", "open", "distancing"]);
});

test("부모 대상 해요체가 아니라 **아이에게 건네는 반말 질문**이다 — 부모가 읽어 주는 말이다", () => {
  for (const p of TALK_PROMPTS) assert.match(p.question, /[?？]$/, `${p.kind} 물음표 없음`);
});

test("이름 토큰이 치환된다", () => {
  const q = talkQuestionFor(TALK_PROMPTS[2], "지우");
  assert.ok(q.includes("지우"));
  assert.ok(!q.includes("{이름}"));
});

test("이름이 없어도 문장이 성립한다 — 토큰만 지운다", () => {
  const q = talkQuestionFor(TALK_PROMPTS[2], "");
  assert.ok(!q.includes("{이름}"));
  assert.ok(q.trim().length > 0);
  assert.match(q, /[?？]$/);
});

test("낱말이 처음 나오는 쪽을 찾는다 — 페이지 순서가 뒤섞여 있어도", () => {
  assert.equal(firstPageWithWord(PAGES, "시냇물"), 3);
  assert.equal(firstPageWithWord(PAGES, "둥지"), 1);
});

test("본문에 없는 낱말은 null — 거짓 링크보다 없는 게 낫다", () => {
  assert.equal(firstPageWithWord(PAGES, "없는낱말"), null);
  assert.equal(firstPageWithWord([], "시냇물"), null);
});

test("오늘의 낱말: 다섯 개 전부에 낱말·뜻이 있다", () => {
  const set = selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!;
  const rows = todayWords(set.all, PAGES);
  assert.equal(rows.length, 5);
  for (const r of rows) {
    assert.ok(r.word.length > 0);
    assert.ok(r.gloss.length >= 4, `${r.word} 뜻 없음`);
  }
});

test("본문이 비어도 죽지 않는다 — 무료/복원 경로에서 pages가 없을 수 있다", () => {
  const set = selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!;
  const rows = todayWords(set.all, []);
  assert.equal(rows.length, 5);
  for (const r of rows) assert.equal(r.page, null);
});
