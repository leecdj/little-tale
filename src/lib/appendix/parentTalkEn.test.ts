import test from "node:test";
import assert from "node:assert/strict";
import { articleFor, kindForPosEn, promptForWordEn, talkQuestionForEn, TALK_PROMPTS_EN } from "./parentTalkEn.ts";
import { EN_DISTINCTIVE, EN_UNIVERSAL } from "./wordDictionaryEn.ts";
import type { WordEntry } from "./appendixTypes.ts";

/**
 * [2026-08-23] 이 문장은 부록 마지막 장에서 **부모가 소리 내어 읽는 유일한 대사**다.
 * 비문이 나오면 그대로 들린다 — 한국어판이 부사에 「언제 그랬는지」를 붙여 겪은 사고와 같은 자리.
 *
 * 🔴 이 파일이 없어서 검수가 대신 53개를 손으로 대입했고 `a apron`·`a eye`·`how you did`가 나왔다.
 *    **한 낱말씩 고치는 대신 전수를 돈다** — 사전이 늘 때마다 같은 종류가 자동으로 걸린다.
 */
const ALL: WordEntry[] = [...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL];

/** 그 낱말이 실제로 만드는 질문. */
const ask = (w: WordEntry, name = "Byeoli") => talkQuestionForEn(promptForWordEn(w), name, w);

test("전수: 53개 낱말이 모두 문장이 된다 — 물음표로 끝나고 토큰이 안 남는다", () => {
  assert.ok(ALL.length >= 50, `표제어가 ${ALL.length}개뿐이다 — 사전이 줄었는지 확인할 것`);
  for (const w of ALL) {
    const q = ask(w);
    assert.match(q, /\?$/, `${w.word}: 물음표로 안 끝난다 — "${q}"`);
    assert.ok(!/\{이름\}|\$\{|undefined/.test(q), `${w.word}: 토큰·리터럴이 샜다 — "${q}"`);
    assert.ok(!/[가-힣]/.test(q), `${w.word}: 한글이 섞였다 — "${q}"`);
    assert.ok(q.includes(w.word), `${w.word}: 그 낱말이 문장에 없다 — "${q}"`);
  }
});

test("🔴 전수: `a apron`·`a eye` 같은 관사 오류가 없다", () => {
  const bad = ALL.map((w) => ask(w)).filter((q) => /\ba [aeiouAEIOU]/.test(q) || /\ban [^aeiouAEIOU]/.test(q));
  assert.deepEqual(bad, [], "관사가 첫 소리를 안 따른다 — 한국어판의 josa에 해당하는 자리다");
});

test("관사는 철자가 아니라 소리를 따른다", () => {
  assert.equal(articleFor("apron"), "an");
  assert.equal(articleFor("eye"), "an");
  assert.equal(articleFor("song"), "a");
  assert.equal(articleFor("hour"), "an", "묵음 h");
  assert.equal(articleFor("one"), "a", "모음 철자지만 자음 소리");
});

test("🔴 전수: 이름이 없어도 문장이 성립한다 — 호격 절이 통째로 빠진다", () => {
  for (const w of ALL) {
    const q = talkQuestionForEn(promptForWordEn(w), "", w);
    assert.ok(!/\{이름\}/.test(q), `${w.word}: 토큰이 남았다 — "${q}"`);
    assert.ok(!/,\s*\?|\s,|\s\?$/.test(q), `${w.word}: 이름을 지우니 구두점이 떴다 — "${q}"`);
    assert.match(q, /\?$/, `${w.word}: 문장이 안 끝난다 — "${q}"`);
  }
});

test("🔴 갈래가 어긋난 낱말은 사전이 직접 말한다 — 품사가 못 고르는 자리가 있다", () => {
  const byId = new Map(ALL.map((w) => [w.id, w]));
  // 검수 전수 대입에서 비문이 나왔던 것들. 각각 왜 그 갈래인지는 사전 주석에 있다.
  /* ⚠️ `f-yard-morak`은 여기 없다 — 갈래를 바꾸는 대신 **낱말을 바꿨다**(rise → steam).
     그림이 «김이 오르는 것»이라 사물 이름이 맞고, 그러면 품사 기본값(fetch)이 그대로 맞는다.
     갈래를 억지로 돌리기 전에 **낱말이 틀린 것은 아닌지** 먼저 보는 것이 이 사전의 순서다. */
  // [2026-08-28 가족 재정렬] duribeon·kkomjjak·yunanhi는 산문에서 죽어 사전에서 빠졌다 —
  // 같은 사정(품사 기본값이 비문이 되는 자리)의 새 표제어로 바꿔 계약을 잇는다.
  // [2026-09-01 부록 A′ 이관] `f-bed-jikimi`(guard)도 같은 이유로 빠졌다(한국어 산문에서 소실).
  // 같은 자리(명사인데 몸으로도 못 하고 찾아올 수도 없는 것)의 `f-bed-sowon`(wish)으로 잇는다.
  for (const id of ["u-ssikssik", "u-ppudeus", "u-dugeun", "u-bulkkeun", "u-jumeok",
                    "f-kitchen-kongdak", "f-bed-byeolbit", "f-bed-sowon"]) {
    const w = byId.get(id);
    assert.ok(w, `${id}가 사전에 없다`);
    assert.equal(promptForWordEn(w).kind, "share", `${id}(${w.word}): 갈래가 어긋났다`);
  }
  // 몸으로 할 수 있는 것만 act에 남는다
  for (const q of ALL.filter((w) => promptForWordEn(w).kind === "act").map((w) => ask(w))) {
    assert.match(q, /Can you show me how you /, q);
  }
});

test("품사 기본값 — talk가 없으면 품사가 고른다", () => {
  assert.equal(kindForPosEn("noun"), "fetch");
  assert.equal(kindForPosEn("adjective"), "fetch");
  assert.equal(kindForPosEn("verb"), "act");
  assert.equal(kindForPosEn("sound"), "share");
  assert.equal(kindForPosEn("phrase"), "share", "모르는 품사는 이야기하기로 — 몸짓을 시키지 않는다");
});

test("갈래 꼬리표 셋이 다 있다", () => {
  assert.deepEqual(TALK_PROMPTS_EN.map((p) => p.kind), ["fetch", "act", "share"]);
  for (const p of TALK_PROMPTS_EN) assert.ok(!/[가-힣]/.test(p.label), `${p.kind}: 한글 꼬리표`);
});

test("문장 표본 — 사람이 한 번 읽고 승인한 형태(바뀌면 다시 읽어야 한다)", () => {
  const byId = new Map(ALL.map((w) => [w.id, w]));
  const sample = (id: string) => ask(byId.get(id)!);
  // [2026-08-28 가족 재정렬] pposong·poljjak·jeobeok가 사전에서 빠져 같은 틀(형용사 fetch·동사 act·
  // 소리말 share)의 새 표제어로 표본을 잇는다 — 세 문장 다시 읽고 승인.
  // [2026-09-01 부록 A′ 이관] apron·slip이 한국어 산문에서 소실돼 빠졌다. 같은 틀(명사 fetch·
  // 동사 act)의 table·listen으로 잇는다 — 두 문장 다시 읽고 승인.
  assert.equal(sample("f-kitchen-siktak"), "Can you find something that makes you think of a table, Byeoli?");
  assert.equal(sample("f-kitchen-heumul"), "Can you find one floppy thing in our house, Byeoli?");
  assert.equal(sample("f-sofa-jjonggeut"), "Can you show me how you listen, Byeoli?");
  assert.equal(sample("u-ssikssik"), "When do you feel brave, Byeoli?");
  assert.equal(sample("u-jumeok"), 'When would you say "thank you", Byeoli?');
  assert.equal(sample("f-sofa-tadak"), "When do you hear a patter sound, Byeoli?");
});

test("🔴 셀 수 없는 것에 관사를 안 붙인다 — 문법 검사로는 안 걸리는 자리다", async () => {
  const { nounPhrase } = await import("./parentTalkEn.ts");
  assert.equal(nounPhrase("flour"), "flour");
  assert.equal(nounPhrase("dough"), "dough");
  assert.equal(nounPhrase("snow"), "snow");
  assert.equal(nounPhrase("steam"), "steam");
  assert.equal(nounPhrase("plate"), "a plate");
  assert.equal(nounPhrase("apron"), "an apron");
  /* 전수: `a flour`류가 하나도 없어야 한다. 관사와 첫소리는 맞으니 관사 테스트로는 안 걸린다 —
     53개를 소리 내어 읽다가 나온 것이라 목록으로 지킨다. */
  for (const w of ALL) {
    const q = ask(w);
    assert.ok(!/\b(a|an) (flour|dough|snow|steam|water|milk|rain|sand|rice)\b/.test(q),
      `${w.word}: 셀 수 없는 것에 관사가 붙었다 — "${q}"`);
  }
});
