import { test } from "node:test";
import assert from "node:assert/strict";
import { TALK_PROMPTS, firstPageWithWord, kindForPos, promptForWord, talkQuestionFor, todayWords, withIdo } from "./parentTalk.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import { allWordEntries } from "./wordDictionary.ts";

const PAGES = [
  { number: 3, content: "졸졸졸 시냇물이 흘렀어요." },
  { number: 1, content: "둥지가 아슬아슬 기울었어요." },
  { number: 7, content: "시냇물 소리가 들렸어요." },
];

const NOUN = { word: "풀숲", pos: "명사" };
const MIMETIC = { word: "찰방찰방", pos: "의태어" };

/**
 * 🔴 **마지막 장은 시험이 아니라 심부름이다**(편집장 결정 2026-08-06).
 *    종전 갈래는 `recall`·`open`·`distancing`이었고 그중 recall이
 *    `"성벽"이 책 어디서 나왔는지 기억나?` 같은 **정답 있는 질문**을 냈다.
 */
test("세 갈래는 아이가 몸으로 하는 일이다 — 찾아오기·해 보기·이야기하기", () => {
  assert.deepEqual(TALK_PROMPTS.map((p) => p.kind), ["fetch", "act", "share"]);
  assert.deepEqual(TALK_PROMPTS.map((p) => p.label), ["찾아오기", "해 보기", "이야기하기"]);
});

/** 🔴 되돌아가기 방지 — 인출 시험 문구가 되살아나면 여기서 붉어진다. */
test("어떤 낱말도 '기억나?' 류의 정답 있는 질문을 받지 않는다 — 전 표제어", () => {
  const 시험어 = ["기억나", "어디서 나왔", "무슨 뜻", "맞혀", "골라 보", "정답"];
  for (const e of allWordEntries()) {
    const q = talkQuestionFor(promptForWord(e), "주은", e);
    for (const bad of 시험어) {
      assert.ok(!q.includes(bad), `시험 문구(${bad}): ${e.word} → ${q}`);
    }
  }
});

test("품사가 갈래를 고른다 — 사물은 찾아오고, 동작은 해 보고, 나머지는 이야기한다", () => {
  assert.equal(kindForPos("명사"), "fetch");
  assert.equal(kindForPos("형용사"), "fetch");
  assert.equal(kindForPos("동사"), "act");
  // 🔴 의태어는 2026-08-06에 act → share로 옮겼다(편집장 결정). 흉내를 시키는 대신
  //    "어떤 것이 그런지"를 묻는다 — 상태어·행동어 모두 성립하는 틀(QA 2026-08-07).
  assert.equal(kindForPos("의태어"), "share");
  assert.equal(kindForPos("부사"), "share");
  assert.equal(kindForPos("감탄사"), "share");
});

test("질문이 그 낱말을 문다 — 명사는 집에서 찾아오게 한다", () => {
  assert.equal(
    talkQuestionFor(promptForWord(NOUN), "지우", NOUN),
    "풀숲이 생각나는 물건, 집에서 하나만 찾아와 볼까?",
  );
});

test("의태어는 찾아오게 하지 않는다 — 소리는 물건이 아니다", () => {
  const q = talkQuestionFor(promptForWord(MIMETIC), "지우", MIMETIC);
  // 편집장 문안(2026-08-06): 흉내를 시키지 않고 **언제 그러는지**를 묻는다.
  assert.equal(q, "어떤 것이 찰방찰방해?");
  assert.ok(!q.includes("찾아와"), `소리를 찾아오게 했다: ${q}`);
});

test("형용사는 그 성질을 가진 것을 찾아온다", () => {
  const adj = { word: "폭신한", pos: "형용사" };
  assert.equal(talkQuestionFor(promptForWord(adj), "지우", adj), "집에서 폭신한 것을 하나만 찾아와 볼까?");
});

test("동사는 그 행동을 해 본다", () => {
  const v = { word: "깡충", pos: "동사" };
  assert.equal(talkQuestionFor(promptForWord(v), "지우", v), '"깡충" 하는 걸 한 번만 해 볼까?');
});

test("조사가 받침을 따른다 — 이/가", () => {
  assert.ok(talkQuestionFor(promptForWord(NOUN), "지우", NOUN).includes("풀숲이"));
  const b = { word: "둥지", pos: "명사" };
  assert.ok(talkQuestionFor(promptForWord(b), "지우", b).includes("둥지가"));
});

/**
 * 🔴 **부사에 "언제 그랬는지"를 붙이면 비문이다**(감사 EDU-P0-004 · 2026-08-06).
 *    실측 비문: `언제 "수북이" 그랬는지` · `언제 "새하얗게" 그랬는지` · `언제 "깜깜하게" 그랬는지`.
 *    이 갈래는 실제 출제의 32%라 조용히 넘길 크기가 아니다.
 */
test("부사는 '언제 그랬는지'를 받지 않는다 — 쓰임을 묻는 틀로 간다", () => {
  for (const w of ["수북이", "새하얗게", "깜깜하게", "하나씩", "도무지"]) {
    const e = { word: w, pos: "부사" };
    const q = talkQuestionFor(promptForWord(e), "주은", e);
    assert.equal(q, `"${w}"라는 말, 언제 쓰면 좋을까?`);
    assert.ok(!q.includes("그랬는지"), `부사에 비문 틀이 붙었다: ${q}`);
  }
});

test("감탄사는 누구에게 그 말을 했는지 묻는다", () => {
  const e = { word: "고마워", pos: "감탄사" };
  // 편집장 문안(2026-08-06). 종전 '{이름}도 언제 … 하고 말했는지 이야기해 줄래?'는
  // 취조에 가까웠다 — 지금은 아이가 사람 하나를 떠올리면 답이 된다.
  assert.equal(talkQuestionFor(promptForWord(e), "주은", e), '누구에게 "고마워!" 하고 말해 본 적이 있어?');
});

// ── 이름 조사 (2026-08-04 편집장 지적) ──
// 옛 템플릿은 "{이름}이도"로 접미 '이'를 **손으로** 박아 놨다. 받침 없는 이름에서 곧바로 깨진다.
// 지금은 이름 토큰을 쓰는 틀이 남아 있지 않지만, 치환기(`withIdo`)는 그대로 살아 있어야 한다 —
// 이름을 쓰는 틀이 다시 생기면 같은 함정을 밟기 때문이다. 그래서 함수를 직접 검사한다.
test("이름 조사 — 받침 있으면 '이도', 없으면 '도'", () => {
  assert.equal(withIdo("주은"), "주은이도");
  assert.equal(withIdo("하나"), "하나도"); // 옛 코드: "하나이도"
});

test("이름이 없으면 조사까지 함께 지운다 — 토큰만 지우면 '도 …'가 남는다", () => {
  // 이름 토큰을 쓰는 가상의 틀로 치환기만 검사한다(실제 틀에는 지금 토큰이 없다).
  const e = { word: "고마워", pos: "감탄사" };
  const q = talkQuestionFor(promptForWord(e), "", e);
  assert.ok(!q.startsWith("도"), `조사 잔재: ${q}`);
  assert.ok(!q.includes("{이름"), `토큰 잔재: ${q}`);
});

/** 전 사전 표제어 — 틀이 어떤 품사를 못 받으면 여기서 무너진다(저작 전수 검증). */
test("사전 전 표제어: 토큰 잔재 없음 · 물음표 종결 · 낱말 포함", () => {
  const entries = allWordEntries();
  assert.ok(entries.length >= 200, `표제어 수 이상: ${entries.length}`);
  for (const e of entries) {
    const q = talkQuestionFor(promptForWord(e), "주은", e);
    assert.ok(!q.includes("{"), `토큰 잔재: ${e.word}: ${q}`);
    assert.match(q, /[?？]$/, `물음표 없음: ${e.word}: ${q}`);
    assert.ok(q.includes(e.word), `낱말 누락: ${e.word}: ${q}`);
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
