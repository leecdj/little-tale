import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  allWordEntries, distinctiveWordsFor, sharedWordEntries,
  appendixBackgroundsFor, appendixThemes,
} from "./wordDictionary.ts";
import { selectAppendixWords } from "./selectAppendixWords.ts";
import {
  bookBodyProseFor, introProseFor, playProseFor,
} from "../../../supabase/functions/_shared/prompts/companionBookProse.ts";

/** 한 권이 아이에게 주는 낱말 수 — 선택기의 `WORD_COUNT`와 같아야 한다. */
const WORD_COUNT = 5;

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

test("모든 표제어가 role: distinctive다 — 「범용」 칸은 2026-09-01에 없앴다", () => {
  const bad = allWordEntries().filter((e) => e.role !== "distinctive");
  assert.deepEqual(bad.map((e) => e.id), []);
});

/* ── 「네 책에서 나온 낱말」이라는 주장의 근거 ─────────────────────────────
 *
 * 🔴 이 파일에서 **가장 중요한 게이트**다. 부록은 아이에게 그 낱말이 «네 책에서 나왔다»고
 *    말한다. 그 말이 참이 아니면 부록은 그냥 낱말 문제집이다.
 *
 * 🔴 **끄지 말 것.** 2026-08-07에 재저작(v4)이 사전을 앞지르자 이 검사 2건을 «전환기 보류»로
 *    skip 처리했고, 다시 켜지지 않았다. 그동안 라이브에서 아이가 받는 5낱말 중 **24%가 그 책에
 *    없었다**(240개 중 58개 · 36/48권). 사전이 산문을 못 따라가면 고칠 곳은 사전이지 이 게이트가
 *    아니다 — `node scripts/appendix_pool_repair.ts`가 무엇을 어떻게 고칠지 계산해 준다.
 *
 * ⚠️ **등록된 장수 전부**를 검사한다. 전환기에는 라이브(15장)와 저작 중인 규격(10장)이 다르고,
 *    한쪽에서만 참인 사전은 컷오버를 누르는 순간 다시 거짓말을 시작한다.
 */
const PROSE_DIR = "docs/content/book-prose-candidates";

/** 라이브 계약의 책 한 권 전문(현행 장수). 아이가 지금 받는 글이다. */
const liveBook = (theme: string, bg: string, seed: number, branch: 0 | 1): string =>
  [introProseFor(theme, bg, branch), playProseFor(theme, bg, branch), ...(bookBodyProseFor(theme, seed, branch) ?? [])]
    .filter(Boolean).join(" ");

/** 후보 원본의 책 한 권 전문. 아직 라이브가 아닌 장수를 미리 지킨다. */
const candidateBook = (theme: string, seed: number, branch: 0 | 1, count: number): string | null => {
  const f = `${PROSE_DIR}/${theme}-s${seed}${branch === 0 ? "A" : "B"}-${count}p.json`;
  try { return (JSON.parse(readFileSync(f, "utf8")).pages as string[]).join(" "); } catch { return null; }
};

/** (테마, 배경, 시드, 분기) 48경로 — 배경 순서가 곧 시드다(실측 2026-08-04). */
function eachPath(fn: (theme: string, bg: string, seed: number, branch: 0 | 1) => void) {
  for (const theme of appendixThemes()) {
    appendixBackgroundsFor(theme).forEach((bg, seed) => {
      for (const branch of [0, 1] as const) fn(theme, bg, seed, branch);
    });
  }
}

test("표제어는 그 분기 책의 산문에 실제로 나온다 — 라이브 장수", () => {
  eachPath((theme, bg, seed, branch) => {
    const prose = liveBook(theme, bg, seed, branch);
    for (const e of distinctiveWordsFor(theme, bg, branch)) {
      assert.ok(prose.includes(e.word), `${theme}/${bg}/${branch}: "${e.word}"가 라이브 산문에 없다`);
    }
  });
});

test("표제어는 10장 후보 산문에도 나온다 — 컷오버를 눌러도 참이어야 한다", () => {
  let checked = 0;
  eachPath((theme, bg, seed, branch) => {
    const prose = candidateBook(theme, seed, branch, 10);
    if (prose === null) return; // 아직 저작 안 된 장수는 건너뛴다
    checked++;
    for (const e of distinctiveWordsFor(theme, bg, branch)) {
      assert.ok(prose.includes(e.word), `${theme}/${bg}/${branch}: "${e.word}"가 10장 산문에 없다`);
    }
  });
  // 🔴 «검사 0건»이 초록으로 보이면 안 된다 — 파일 이름 규격이 바뀌면 여기서 잡힌다.
  assert.equal(checked, 48, `10장 후보를 ${checked}경로만 읽었다 — 파일 규격을 확인할 것`);
});

test(`모든 경로가 낱말 ${WORD_COUNT}개 이상을 준다 — 모자라면 부록에 구멍이 난다`, () => {
  eachPath((theme, bg, _seed, branch) => {
    const ws = distinctiveWordsFor(theme, bg, branch);
    assert.ok(ws.length >= WORD_COUNT, `${theme}/${bg}/${branch} 낱말 ${ws.length}개`);
  });
});

test("정서·태도 낱말이 여러 배경에 걸쳐 남아 있다 — 부록이 의태어·명사로만 기울지 않게", () => {
  const shared = sharedWordEntries();
  assert.ok(shared.length >= 8, `공유 낱말 ${shared.length}개`);
  // 어느 배경에도 안 꽂힌 공유 낱말은 «죽은 저작»이다 — 있으면 알아차려야 한다.
  const placed = new Set(
    appendixThemes().flatMap((t) => appendixBackgroundsFor(t).flatMap((bg) => distinctiveWordsFor(t, bg).map((w) => w.id))),
  );
  const orphan = shared.filter((s) => !placed.has(s.id));
  assert.deepEqual(orphan.map((s) => s.word), [], "어느 배경에도 안 꽂힌 공유 낱말");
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
 * 🔴 U9 — **슬롯 3 조각 게임의 선행조건.**
 * 조각 게임은 3음절 이상이어야 성립한다. 경로당 3개는 있어야 문항을 만든다.
 * (실측 2026-08-04: 이 규칙 없이 저작했더니 `단풍 언덕/B`가 1개뿐이었다.)
 */
test("모든 경로에서 3음절 이상 낱말이 3개 이상 뽑힌다 — 조각 게임 성립 조건(U9)", () => {
  eachPath((theme, bg, _seed, branch) => {
    const set = selectAppendixWords({ theme, background: bg, branch });
    assert.ok(set, `${theme}/${bg}/${branch} 세트 없음`);
    assert.equal(set!.all.length, WORD_COUNT, `${theme}/${bg}/${branch} 낱말 ${set!.all.length}개`);
    const long = set!.all.filter((w) => w.syllables.length >= 3);
    assert.ok(long.length >= 3, `${theme}/${bg}/${branch}: 3음절+ ${long.length}개`);
  });
});

test("아이가 받는 다섯 낱말이 전부 그 책에 있다 — 선택기까지 통과한 최종 확인", () => {
  eachPath((theme, bg, seed, branch) => {
    const set = selectAppendixWords({ theme, background: bg, branch })!;
    const prose = liveBook(theme, bg, seed, branch);
    for (const w of set.all) {
      assert.ok(prose.includes(w.word), `${theme}/${bg}/${branch}: 뽑힌 낱말 "${w.word}"가 그 책에 없다`);
    }
  });
});

/**
 * 🔴 **런타임은 분기를 모른다** — `stories` row에 분기가 없어서 `PreviewStory`가 `branch: 0`으로
 * 고정한다. 분기 A·B는 같은 배경을 쓰면서 산문이 갈라지므로, 그대로 두면 B 책에 A 낱말이 실린다
 * (실측 2026-09-01: **B 책 24권 전부** · 낱말의 50%). 그래서 선택기에 그 책 본문을 넘겨
 * «이 책에 있는 낱말»만 쓰게 했다. 이 검사는 **그 배선이 실제로 듣는지**를 본다.
 *
 * 여기가 붉어지면 `PreviewStory`가 `prose`를 안 넘기고 있거나 선택기의 필터가 죽은 것이다 —
 * 사전을 고칠 일이 아니다.
 */
test("분기를 몰라도 그 책 낱말이다 — 본문을 넘기면 B 책도 전부 실재한다", () => {
  for (const count of [15, 10]) {
    eachPath((theme, bg, seed, branch) => {
      const prose = count === 15 ? liveBook(theme, bg, seed, branch) : candidateBook(theme, seed, branch, 10);
      if (!prose) return;
      // 런타임이 늘 넘기는 branch 0으로 부르되, 책은 그 분기 책을 준다.
      const set = selectAppendixWords({ theme, background: bg, branch: 0, prose })!;
      assert.ok(set, `${theme}/${bg}/${branch} 세트 없음`);
      for (const w of set.all) {
        assert.ok(prose.includes(w.word), `${count}장 ${theme}/${bg}/${branch}: "${w.word}"가 그 책에 없다`);
      }
    });
  }
});

/** 본문을 못 받는 순간(로딩 중·무료 구간)에도 부록이 통째로 사라지면 안 된다. */
test("본문이 없거나 짧아도 다섯 낱말을 낸다 — 부록이 사라지는 것이 더 나쁘다", () => {
  for (const prose of ["", "아무 낱말도 없는 짧은 글."]) {
    const set = selectAppendixWords({ theme: "nature", background: "시냇가", branch: 0, prose });
    assert.ok(set, `prose=${JSON.stringify(prose)}에서 세트가 사라졌다`);
    assert.equal(set!.all.length, WORD_COUNT);
  }
});

// ── QA 하네스가 쓰는 목록 — 사전이 진실이다 ─────────────────────────────
test("배경 목록을 사전 키에서 뽑는다 — PALETTES를 다시 적지 않는다", () => {
  assert.deepEqual(appendixBackgroundsFor("magic"), ["마법 숲", "마법사 탑", "반짝 연못", "하늘 사탕성"]);
  assert.deepEqual(appendixBackgroundsFor("없는테마"), []);
});

test("테마 목록이 저작된 6개다", () => {
  assert.equal(appendixThemes().length, 6);
  for (const t of appendixThemes()) assert.equal(appendixBackgroundsFor(t).length, 4, `${t} 배경 수`);
});
