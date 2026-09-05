import test from "node:test";
import assert from "node:assert/strict";
import { buildRhymeRound, isRhymeMatch, isRoundDone, playableWords } from "./rhymeCollect.ts";
import { RIME_BANK, isPlayableRime, rimeFamily } from "./rimeBank.ts";
import { EN_DISTINCTIVE, EN_UNIVERSAL } from "./wordDictionaryEn.ts";
import { appendixBackgroundsFor, appendixThemes } from "./wordDictionary.ts";

/** 사전이 아는 전 배경 — 「영어가 아직 없는 배경」을 코드가 찾게 하려고 쓴다. */
const APPENDIX_BG: Record<string, string[]> =
  Object.fromEntries(appendixThemes().map((t) => [t, appendixBackgroundsFor(t)]));
import { selectAppendixWords, appendixWordLanguage } from "./selectAppendixWords.ts";
import type { AppendixWordSet, WordEntry } from "./appendixTypes.ts";

const W = (word: string, rime: string, id = word): WordEntry => ({
  id, word, role: "distinctive", pos: "verb", gloss: `${word}!`,
  syllables: [], onsetKey: word[0], partnerIds: [], rime,
});
const SET = (ws: WordEntry[]): AppendixWordSet => ({ distinctive: ws, universal: [], all: ws });

test("판: 오늘의 소리는 그 책의 낱말이고, 정답은 같은 어미로 끝난다", () => {
  const r = buildRhymeRound(SET([W("hop", "op"), W("flour", "")]), "s");
  assert.ok(r);
  assert.equal(r.anchor.word, "hop");
  assert.equal(r.rime, "op");
  assert.ok(r.answer.length >= 3, "모을 것이 셋 미만이면 판이 아니다");
  for (const a of r.answer) assert.ok(isRhymeMatch(a, "op"), `${a}가 -op가 아니다`);
});

test("판: 오늘의 소리 자신은 모을 것에 안 들어간다 — 이미 화면에 서 있다", () => {
  const r = buildRhymeRound(SET([W("hop", "op")]), "s")!;
  assert.ok(!r.answer.some((a) => a.toLowerCase() === "hop"));
});

test("🔴 미끼에 정답이 섞이면 판이 거짓말을 한다", () => {
  for (const [rime] of Object.entries(RIME_BANK)) {
    const anchor = rimeFamily(rime)[0];
    const r = buildRhymeRound(SET([W(anchor, rime)]), `seed-${rime}`);
    if (!r) continue;
    const lures = r.board.filter((b) => !r.answer.some((a) => a.toLowerCase() === b.toLowerCase()));
    for (const l of lures) {
      assert.ok(!isRhymeMatch(l, rime), `${rime} 판의 미끼 "${l}"이 정답과 같은 어미다`);
    }
  }
});

test("판: 모을 것이 전부 판 위에 있다 — 없는 것을 찾게 두지 않는다", () => {
  const r = buildRhymeRound(SET([W("bell", "ell"), W("gate", "ate")]), "s")!;
  for (const a of r.answer) {
    assert.ok(r.board.some((b) => b.toLowerCase() === a.toLowerCase()), `${a}가 판에 없다`);
  }
});

test("결정론(불변식 5): 같은 씨앗이면 같은 판, 다른 씨앗이면 다른 순서", () => {
  const set = SET([W("hop", "op"), W("bell", "ell"), W("dry", "y")]);
  assert.deepEqual(buildRhymeRound(set, "book-1")!.board, buildRhymeRound(set, "book-1")!.board);
  const seeds = ["a", "b", "c", "d", "e"].map((s) => buildRhymeRound(set, s)!.board.join());
  assert.ok(new Set(seeds).size > 1, "씨앗을 바꿔도 판이 똑같으면 섞기가 죽은 것이다");
});

test("운이 없는 낱말뿐이면 null — 아무것도 못 모으는 장을 내지 않는다", () => {
  assert.equal(buildRhymeRound(SET([W("flour", ""), W("apron", "")]), "s"), null);
});

test("완료 판정은 대소문자를 안 가린다 — 화면이 대문자로 그릴 수 있다", () => {
  const r = buildRhymeRound(SET([W("hop", "op")]), "s")!;
  assert.equal(isRoundDone(r, r.answer.map((a) => a.toUpperCase())), true);
  assert.equal(isRoundDone(r, r.answer.slice(1)), false);
});

test("은행: 한 가족은 넷 이상이어야 판이 선다", () => {
  for (const [rime, ws] of Object.entries(RIME_BANK)) {
    const playable = isPlayableRime(rime);
    if (!playable) continue;
    assert.ok(ws.length >= 4, `-${rime}: ${ws.length}개로는 고를 것이 없다`);
  }
});

test("🔴 영어 사전의 rime은 은행에 실재하는 가족만 가리킨다", () => {
  const all = [...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL];
  for (const w of all) {
    if (!w.rime) continue;
    assert.ok(RIME_BANK[w.rime], `${w.word}의 rime "-${w.rime}"이 은행에 없다`);
    assert.ok(isRhymeMatch(w.word, w.rime), `${w.word}가 "-${w.rime}"으로 안 끝난다`);
  }
});

test("🔴 한 배경 안에서 영어 낱말이 겹치지 않는다 — 한 책에 같은 낱말이 두 번 실린다", () => {
  for (const [key, ws] of Object.entries(EN_DISTINCTIVE)) {
    const words = ws.map((w) => w.word.toLowerCase());
    assert.equal(new Set(words).size, words.length, `${key}에 중복: ${words.join(",")}`);
  }
});

/**
 * 🔴 **영어 사전에도 무결성 검사가 있어야 한다** (2026-09-01 검수 지적).
 * 한국어에는 「partnerIds는 실재하는 id만 가리킨다」가 있었지만 영어엔 없었다. 그래서 이번에
 * 한국어와 정합을 맞추며 영어 표제어 25개를 뺐을 때, 그것을 가리키던 짝꿍 7건이 **댕글링으로
 * 남았는데 아무 게이트도 안 붉어졌다.** 지금은 소비부가 없어(활동 ④는 폐기) 화면이 안 깨지지만,
 * 되살릴 때 다시 저작해야 하는 저작 데이터라 무결성은 지킨다 — 한국어와 같은 규율이다.
 */
test("영어 partnerIds는 실재하는 id만 가리킨다", () => {
  const ids = new Set([...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL].map((w) => w.id));
  const dangling: string[] = [];
  for (const w of [...Object.values(EN_DISTINCTIVE).flat(), ...EN_UNIVERSAL]) {
    for (const p of w.partnerIds) if (!ids.has(p)) dangling.push(`${w.id} → ${p}`);
  }
  assert.deepEqual(dangling, [], "없는 짝꿍을 가리키는 영어 표제어");
});

/**
 * 🔴 **[ADR-0054] 이 자가 좁혀졌다 — 영어 부록은 한국어의 «거울»이 아니다.**
 *
 * 종전엔 배경별로 한·영이 **같은 id 집합**을, **같은 분기 꼬리표**로 갖기를 요구했다.
 * 그건 유지될 수 없다 — 부록 낱말은 «그 책에 실제로 나오는가»로 걸러지는데
 * **영어 산문은 한국어 산문의 번역이지 복제가 아니라서** 어느 배경에 무엇이 살아 있는지가
 * 다르다(실측 위반: 배경 26건 · 분기 꼬리표 18~30건).
 *
 * 그리고 이 자의 실패 문구(«그림 파일도 없다는 뜻이다»)는 **참이 아니었다** — 한·영 id는
 * 268개로 완전히 같은데 그중 **10개는 webp가 없다.** 그림을 실제로 보장하는 것은
 * 바로 아래 자(**전 책이 뽑는 낱말에 그림이 실재한다**)와 `wordArt.test.ts`의 도달집합
 * 래칫이고, 그 둘은 **안 건드렸다.**
 *
 * 남긴 것 = «id가 한국어 사전 **어딘가에** 실재한다»(새 id를 지어 붙이면 그림이 없다).
 * 놓은 것 = 같은 배경 · 같은 분기 꼬리표.
 */
test("🔴 영어 표제어의 id는 한국어 사전에 실재한다 — 새 id를 지으면 그림이 없다 (ADR-0054)", async () => {
  const { distinctiveWordsFor, sharedWordEntries, appendixThemes, appendixBackgroundsFor } =
    await import("./wordDictionary.ts");
  /* 배경을 안 가리고 **한국어 사전 전체**의 id를 모은다(ADR-0054 — 배경 일치는 놓았다). */
  const koAll = new Set<string>();
  for (const theme of appendixThemes()) {
    for (const bg of appendixBackgroundsFor(theme)) {
      for (const w of [...distinctiveWordsFor(theme, bg, 0), ...distinctiveWordsFor(theme, bg, 1)]) {
        koAll.add(w.id);
      }
    }
  }
  for (const [key, ws] of Object.entries(EN_DISTINCTIVE)) {
    for (const w of ws) {
      assert.ok(
        koAll.has(w.id),
        `${key}: ${w.id}가 한국어 사전 어디에도 없다 — 새 id는 그림이 없다`,
      );
    }
  }
  /* 🔴 **범용도 본다** — 처음엔 이 루프가 고유어만 돌아서, 새 id를 지어 붙인 범용 여섯이
     그림 없이 나가는 것을 놓쳤다(매 책 다섯 중 둘). 테스트가 안 보는 곳이 터진다. */
  const koU = new Set(sharedWordEntries().map((w) => w.id));
  for (const w of EN_UNIVERSAL) {
    assert.ok(koU.has(w.id), `${w.id}가 한국어 공유 낱말에 없다 — 그림이 없다`);
  }
});

test("🔴 영어 저작 테마의 전 책이 뽑는 낱말에 **그림 파일이 실재**한다", async () => {
  const { readdirSync } = await import("node:fs");
  const art = new Set(readdirSync("public/assets/appendix").map((f) => f.replace(".webp", "")));
  // [2026-08-28] family 하드코딩이었는데 adventure 저작으로 키가 늘며 테마를 키에서 읽게 고쳤다.
  for (const key of Object.keys(EN_DISTINCTIVE)) {
    const [theme, background] = key.split("/");
    for (const branch of [0, 1] as const) {
      const set = selectAppendixWords({ theme, background, branch, language: "en" })!;
      for (const w of set.all) {
        assert.ok(art.has(w.id), `${key}/${branch}의 ${w.word}(${w.id})에 그림이 없다`);
      }
    }
  }
});

test("🔴 은행의 모든 낱말이 그 어미로 끝난다 — 소리로 묶으면 아이가 눈으로 못 찾는다", () => {
  const bad: string[] = [];
  for (const [rime, ws] of Object.entries(RIME_BANK)) {
    for (const w of ws) if (!w.endsWith(rime)) bad.push(`-${rime}: ${w}`);
  }
  assert.deepEqual(bad, [],
    "철자가 아니라 소리로 묶은 것이다 — 이 실패 모드로 tiptoe(-ow)·stomp(-op)·eight(-ate)가 세 번 걸렸다");
});

test("선택기: 영어 책이면 영어 낱말, 미저작 테마면 한국어로 떨어진다", () => {
  const en = selectAppendixWords({ theme: "family", background: "거실 소파", branch: 0, language: "en" });
  assert.ok(en && /^[A-Za-z]+$/.test(en.all[0].word), "영어 낱말이 안 나왔다");
  assert.equal(appendixWordLanguage({ theme: "family", background: "거실 소파", branch: 0, language: "en" }), "en");

  /**
   * 🔴 **미저작 배경을 손으로 고르지 않는다**(2026-09-01). 예시가 adventure → growth로 한 번
   * 옮겨졌고(2026-08-28), 이번에 growth까지 저작되면서 **또** 붉어졌다. 같은 수선을 세 번 했다.
   * 사전에서 «없는 배경»을 코드가 찾게 하면 저작이 끝날 때마다 자동으로 대상이 바뀐다.
   * 전부 저작돼 대상이 0이면 그 사실 자체를 단언한다 — 조용한 초록으로 두지 않는다.
   */
  const unauthored = Object.entries(APPENDIX_BG)
    .flatMap(([theme, bgs]) => bgs.map((bg) => ({ theme, bg })))
    .filter(({ theme, bg }) => !EN_DISTINCTIVE[`${theme}/${bg}`]);
  if (unauthored.length) {
    const { theme, bg } = unauthored[0];
    const fallback = selectAppendixWords({ theme, background: bg, branch: 0, language: "en" });
    assert.ok(fallback, `미저작 ${theme}/${bg}에서 부록이 통째로 사라지면 안 된다`);
    assert.equal(appendixWordLanguage({ theme, background: bg, branch: 0, language: "en" }), "ko");
  } else {
    assert.equal(unauthored.length, 0, "여기 오면 위 필터가 깨진 것이다 — 영어 사전이 전 배경에 있다");
  }

  const ko = selectAppendixWords({ theme: "family", background: "거실 소파", branch: 0 });
  assert.ok(ko && /[가-힣]/.test(ko.all[0].word), "언어를 안 주면 한국어여야 한다");
});

test("🔴 영어 저작 테마 어느 책이든 3장이 선다 — 다섯 중 하나는 놀 수 있어야 한다", () => {
  for (const key of Object.keys(EN_DISTINCTIVE)) {
    const [theme, background] = key.split("/");
    for (const branch of [0, 1] as const) {
      const set = selectAppendixWords({ theme, background, branch, language: "en" });
      assert.ok(set, `${key}/${branch} 세트가 비었다`);
      /* 🔴 이 단언이 실제로 잡았다 — 낱말 몇을 고치자 침대 분기 B가 운 0개가 됐고
         그 책은 3장이 통째로 사라질 참이었다. 선택기가 그럴 때 범용 하나를 운 있는 것으로
         바꾼다(`selectAppendixWords`). 데이터가 바뀌어도 이 불변식은 남는다. */
      assert.ok(playableWords(set).length > 0, `${background}/${branch}: 운 있는 낱말이 0개 — 3장이 사라진다`);
      assert.ok(buildRhymeRound(set, `${key}/${branch}`), "판이 안 선다");
    }
  }
});

test("🔴 영어 서사는 이름이 없어도 문장이 성립한다", async () => {
  const { APPENDIX_SLOTS_EN, APPENDIX_SLOTS, narrationFor, appendixSlotsFor } =
    await import("./appendixJourney.ts");
  for (const slot of APPENDIX_SLOTS_EN) {
    const named = narrationFor(slot, "Byeoli");
    const bare = narrationFor(slot, "");
    assert.ok(!/\{이름\}/.test(named + bare), `${slot.index}: 토큰이 남았다`);
    /* 처음엔 `out of {이름}'s book.`이라 이름이 비면 «out of book»(관사 누락)이 됐다(검수 지적).
       소유격이 문장 끝에 오면 지웠을 때 구멍이 남는다 — 그 자리를 테스트가 지킨다. */
    assert.ok(!/\bof book\b|\bwith \?|\s,|,\s*[!?.]/.test(bare), `${slot.index}: 이름을 지우니 문장이 깨진다 — "${bare}"`);
    assert.match(bare, /[.!?]$/, `${slot.index}: 문장이 안 끝난다 — "${bare}"`);
    assert.ok(!/[가-힣]/.test(named), `${slot.index}: 영어 서사에 한글이 있다`);
    assert.ok(!/[가-힣]/.test(slot.title), `${slot.index}: 영어 장 이름에 한글이 있다`);
  }
  // 한국어 경로 무회귀 — 정규식을 늘렸으므로 함께 확인한다
  for (const slot of APPENDIX_SLOTS) {
    assert.ok(!/\{이름\}/.test(narrationFor(slot, "지우") + narrationFor(slot, "")));
  }
  assert.equal(appendixSlotsFor("en").length, APPENDIX_SLOTS.length, "장수가 언어마다 다르면 여정이 어긋난다");
  assert.equal(appendixSlotsFor("ko"), APPENDIX_SLOTS);
});
