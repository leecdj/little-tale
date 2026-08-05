import { test } from "node:test";
import assert from "node:assert/strict";
import { TALK_PROMPTS, firstPageWithWord, talkQuestionFor, todayWords } from "./parentTalk.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import { allWordEntries } from "./wordDictionary.ts";

const PAGES = [
  { number: 3, content: "졸졸졸 시냇물이 흘렀어요." },
  { number: 1, content: "둥지가 아슬아슬 기울었어요." },
  { number: 7, content: "시냇물 소리가 들렸어요." },
];

const NOUN = { word: "풀숲", pos: "명사" };
const MIMETIC = { word: "찰방찰방", pos: "의태어" };

test("CROWD 세 갈래가 다 있다 — 회상·열린질문·내 삶 잇기(스펙 §3.5)", () => {
  assert.deepEqual(TALK_PROMPTS.map((p) => p.kind), ["recall", "open", "distancing"]);
});

/**
 * 🔴 핵심 계약(편집장 2026-08-06) — **질문이 고른 낱말을 문다.**
 * 종전엔 무엇을 골라도 낱말과 무관한 같은 3문장이 나와 고르는 의미가 없었다.
 */
test("세 갈래 전부 질문 안에 그 낱말이 들어간다", () => {
  for (const p of TALK_PROMPTS) {
    const q = talkQuestionFor(p, "지우", NOUN);
    assert.ok(q.includes("풀숲"), `${p.kind}: ${q}`);
    assert.match(q, /[?？]$/, `${p.kind} 물음표 없음: ${q}`);
  }
});

test("품사가 틀을 고른다 — 의태어는 흉내, 명사는 경험을 묻는다", () => {
  const d = TALK_PROMPTS.find((x) => x.kind === "distancing")!;
  assert.equal(talkQuestionFor(d, "지우", MIMETIC), '지우도 "찰방찰방" 흉내 내 볼 수 있어?');
  assert.equal(talkQuestionFor(d, "지우", NOUN), "지우도 풀숲을 본 적 있어? 어디서 봤어?");
});

test("조사가 받침을 따른다 — 을/를 · 이/가 · 으로/로", () => {
  const d = TALK_PROMPTS.find((x) => x.kind === "distancing")!;
  assert.ok(talkQuestionFor(d, "지우", { word: "둥지", pos: "명사" }).includes("둥지를"));
  assert.ok(talkQuestionFor(d, "지우", NOUN).includes("풀숲을"));
  const r = TALK_PROMPTS.find((x) => x.kind === "recall")!;
  assert.ok(talkQuestionFor(r, "지우", NOUN).includes('"풀숲"이'));
  assert.ok(talkQuestionFor(r, "지우", { word: "둥지", pos: "명사" }).includes('"둥지"가'));
  const o = TALK_PROMPTS.find((x) => x.kind === "open")!;
  assert.ok(talkQuestionFor(o, "지우", NOUN).includes('"풀숲"으로'));
  assert.ok(talkQuestionFor(o, "지우", { word: "둥지", pos: "명사" }).includes('"둥지"로'));
  // ㄹ 받침은 "로"다
  assert.ok(talkQuestionFor(o, "지우", { word: "시냇물", pos: "명사" }).includes('"시냇물"로'));
});

test("부사처럼 틀이 어긋나는 품사는 쓰임을 묻는다 — 품사 어긋난 문장을 내지 않는다", () => {
  const d = TALK_PROMPTS.find((x) => x.kind === "distancing")!;
  const q = talkQuestionFor(d, "지우", { word: "도무지", pos: "부사" });
  assert.equal(q, '"도무지"라는 말은 언제 쓰면 좋을까?');
});

// ── 이름 조사 (2026-08-04 편집장 지적) ──
// 옛 템플릿은 "{이름}이도"로 접미 '이'를 **손으로** 박아 놨다. 받침 없는 이름에서 곧바로 깨진다.
test("이름 조사 — 받침 있으면 '이도', 없으면 '도'", () => {
  const d = TALK_PROMPTS.find((x) => x.kind === "distancing")!;
  assert.equal(talkQuestionFor(d, "주은", NOUN), "주은이도 풀숲을 본 적 있어? 어디서 봤어?");
  assert.equal(talkQuestionFor(d, "민준", NOUN), "민준이도 풀숲을 본 적 있어? 어디서 봤어?");
  assert.equal(talkQuestionFor(d, "하나", NOUN), "하나도 풀숲을 본 적 있어? 어디서 봤어?"); // 옛 코드: "하나이도"
  assert.equal(talkQuestionFor(d, "루아", NOUN), "루아도 풀숲을 본 적 있어? 어디서 봤어?");
});

test("이름이 없으면 조사까지 함께 지운다 — 토큰만 지우면 '도 …'가 남는다", () => {
  const d = TALK_PROMPTS.find((x) => x.kind === "distancing")!;
  const q = talkQuestionFor(d, "", NOUN);
  assert.equal(q, "풀숲을 본 적 있어? 어디서 봤어?");
  assert.ok(!q.startsWith("도"), `조사 잔재: ${q}`);
  assert.ok(!q.includes("{이름"), `토큰 잔재: ${q}`);
});

/** 전 사전 표제어 × 3갈래 — 틀이 어떤 품사를 못 받으면 여기서 무너진다(저작 전수 검증). */
test("사전 전 표제어 × 3갈래: 토큰 잔재 없음 · 물음표 종결 · 낱말 포함", () => {
  const entries = allWordEntries();
  assert.ok(entries.length >= 200, `표제어 수 이상: ${entries.length}`);
  for (const e of entries) {
    for (const p of TALK_PROMPTS) {
      const q = talkQuestionFor(p, "주은", e);
      assert.ok(!q.includes("{"), `토큰 잔재: ${e.word}/${p.kind}: ${q}`);
      assert.match(q, /[?？]$/, `물음표 없음: ${e.word}/${p.kind}: ${q}`);
      assert.ok(q.includes(e.word), `낱말 누락: ${e.word}/${p.kind}: ${q}`);
    }
  }
});

test("낱말이 처음 나오는 쪽을 찾는다 — 페이지 순서가 뒤섞여 있어도", () => {
  assert.equal(firstPageWithWord(PAGES, "시냇물"), 3);
  assert.equal(firstPageWithWord(PAGES, "둥지"), 1);
});

test("본문에 없는 낱말은 null — 거짓 링크보다 없는 게 낫다", () => {
  assert.equal(firstPageWithWord(PAGES, "없는낱말"), null);
  assert.equal(firstPageWithWord([], "시냇물"), null);
});

test("오늘의 낱말: 다섯 개 전부에 낱말·품사·뜻이 있다", () => {
  const set = selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!;
  const rows = todayWords(set.all, PAGES);
  assert.equal(rows.length, 5);
  for (const r of rows) {
    assert.ok(r.word.length > 0);
    assert.ok(r.pos.length > 0, `${r.word} 품사 없음`);
    assert.ok(r.gloss.length >= 4, `${r.word} 뜻 없음`);
  }
});

test("본문이 비어도 죽지 않는다 — 무료/복원 경로에서 pages가 없을 수 있다", () => {
  const set = selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0 })!;
  const rows = todayWords(set.all, []);
  assert.equal(rows.length, 5);
  for (const r of rows) assert.equal(r.page, null);
});
