import test from "node:test";
import assert from "node:assert/strict";
import { findDivergences } from "./check_en_consistency.ts";

/**
 * 실제로 새 나갔던 모양 그대로 넣어 본다 — 모험 8권의 「우리가 찾았다!」가
 * `We found it!` 4권 · `We got it!` 4권으로 갈려 있었다(2026-09-01, 편집장이 한 권 보고 지적).
 * 더 나빴던 것은 **한 권 안에서 후렴이 쪽마다 다르게 번역된 것**이다 — 후렴이 후렴 노릇을 못 한다.
 */
test("같은 한국어 줄이 두 가지 영어로 갈리면 잡는다", () => {
  const d = findDivergences([
    { key: "adventure-s0A", ko: ["“우리가 찾았다!” 하고 크게 외쳤어요"], en: ["“We found it!” they shouted"] },
    { key: "adventure-s0B", ko: ["“우리가 찾았다!” 하고 크게 외쳤어요"], en: ["“We got it!” they shouted"] },
  ]);
  assert.equal(d.length, 1);
  assert.equal(d[0].variants.length, 2, "두 답이 모두 보여야 사람이 고를 수 있다");
});

test("한 권 안에서 후렴이 달라져도 잡는다 — 이게 더 나쁘다", () => {
  const ko = "“한 쪽, 또 한 쪽! 끝까지 읽자!”";
  const d = findDivergences([{
    key: "growth-s0A", ko: [ko, ko, ko],
    en: ["“One page, then another! Let’s read it all!”", "“One page, another page! Let’s read to the end!”", "“One page, then another! Let’s finish it!”"],
  }]);
  assert.equal(d.length, 1);
  assert.equal(d[0].variants.length, 3);
});

/**
 * 🔴 [계약 변경 2026-09-01] 이 테스트는 원래 「토큰이 든 줄은 **통째로** 대상이 아니다」였고
 * 위 두 줄이 통과하는 것을 지켰다. 그 계약이 틀렸다 — 카드가 갈리는 것과 **둘레의 말이 갈리는 것**은
 * 다른 일인데 한데 묶어 뺐고, 그 안에서 「그때 %HELPER_가% 다가왔어요」가 두 벌로 갈려 있었다(약 40자리).
 * 지금 계약: **카드 내용은 안 본다(자리표시자로 접는다) · 둘레는 본다.**
 * 그래서 아래 두 줄은 이제 **잡히는 것이 맞다** — 같은 원문인데 한쪽만 happily가 붙었다.
 */
test("토큰 줄의 «둘레»가 갈리면 잡는다 — 카드가 달라서 생긴 차이가 아니다", () => {
  const d = findDivergences([
    { key: "a", ko: ["{주인공:이는} %PLAY_ACT%."], en: ["{주인공} %PLAY_ACT%."] },
    { key: "b", ko: ["{주인공:이는} %PLAY_ACT%."], en: ["{주인공} %PLAY_ACT% happily."] },
  ]);
  assert.equal(d.length, 1, "같은 원문인데 둘레가 다르다 — 카드 탓이 아니다");
});

test("줄 수가 다른 쪽은 건너뛴다 — 짝을 못 맞추면 엉뚱한 줄끼리 비교한다", () => {
  assert.deepEqual(findDivergences([
    { key: "a", ko: ["첫 줄입니다\n둘째 줄입니다"], en: ["Just one line here"] },
  ]), []);
});

test("짧은 줄은 대상이 아니다 — 의성어가 우연히 같아도 뜻이 다르다", () => {
  assert.deepEqual(findDivergences([
    { key: "a", ko: ["폴짝!"], en: ["Hop!"] },
    { key: "b", ko: ["폴짝!"], en: ["Boing!"] },
  ]), []);
});

test("실물 48권은 갈린 자리가 없다", async () => {
  const { readFileSync } = await import("node:fs");
  const { listProseFiles, proseKeyOf, BOOK_PROSE_DIR } = await import("./bookProseFiles.ts");
  const EN = `${BOOK_PROSE_DIR}/en`;
  const books = listProseFiles(EN, 10).map((f) => ({
    key: proseKeyOf(f, 10),
    en: (JSON.parse(readFileSync(`${EN}/${f}`, "utf8")) as { pages: string[] }).pages,
    ko: (JSON.parse(readFileSync(`${BOOK_PROSE_DIR}/${f}`, "utf8")) as { pages: string[] }).pages,
  }));
  assert.ok(books.length >= 48, `48권이 아니다: ${books.length}`);
  assert.deepEqual(findDivergences(books).map((d) => d.ko), []);
});

/**
 * 🔴 [뼈대 2026-09-01 · 편집장이 원어민 판정을 붙여 옴] 처음엔 토큰이 든 줄을 **통째로** 뺐다.
 * 카드가 권마다 달라 정당한 변주라고 봤는데, 그 안에서 둘레의 말이 갈려 있었다:
 *   「그때 %HELPER_가% 다가왔어요」 → `Just then, %HELPER% came over.` / `Then %HELPER% came over.`
 * 약 40자리. 카드 내용은 안 보되 **둘레는 봐야 한다** — 토큰을 자리표시자로 바꾼 뼈대로 짝을 맞춘다.
 */
test("토큰 줄도 뼈대로 잰다 — 카드는 안 보고 둘레만 본다", () => {
  const d = findDivergences([
    { key: "a", ko: ["그때 %HELPER_가% 다가왔어요."], en: ["Just then, %HELPER% came over."] },
    { key: "b", ko: ["그때 %HELPER_가% 다가왔어요."], en: ["Then %HELPER% came over."] },
  ]);
  assert.equal(d.length, 1, "토큰 줄을 통째로 빼면 이 40자리가 안 보인다");
  assert.equal(d[0].variants.length, 2);
});

test("카드가 달라 생긴 차이는 잡지 않는다 — 뼈대가 같으면 같은 답이다", () => {
  assert.deepEqual(findDivergences([
    { key: "a", ko: ["{주인공:이는} %PLAY_ACT%."], en: ["{주인공} %PLAY_ACT%."] },
    { key: "b", ko: ["{주인공:이는} %PLAY_ACT%."], en: ["{주인공} %PLAY_ACT%."] },
  ]), [], "토큰 자리는 자리표시자로 접히므로 카드 내용은 비교 대상이 아니다");
});

test("토큰이 하나 더 붙으면 뼈대가 달라져 잡힌다 — 「did %CELEBRATE_ACT%」가 그랬다", () => {
  const d = findDivergences([
    { key: "a", ko: ["{주인공:이는} %CELEBRATE_ACT%."], en: ["{주인공} %CELEBRATE_ACT%."] },
    { key: "b", ko: ["{주인공:이는} %CELEBRATE_ACT%."], en: ["{주인공} did %CELEBRATE_ACT%."] },
  ]);
  assert.equal(d.length, 1);
});

/**
 * 🔴 [이름 보존 2026-09-01 · 원어민 판정] 한국어가 이름으로 부르는 인물을 영어가 역할로 누르면
 * 그 인물이 사라진다. 내 첫 처방(`the dog next door`)이 충돌은 풀고 **이름을 지웠다.**
 */
test("한국어 이름이 영어에서 사라지면 잡는다", async () => {
  const { findLostNames } = await import("./check_en_consistency.ts");
  assert.equal(findLostNames([{ key: "family-s2B",
    ko: ["컹컹! 옆집 강아지 바둑이가 달려 나왔어요."], en: ["Woof! Woof! The dog from next door ran out."] }]).length, 1);
  assert.deepEqual(findLostNames([{ key: "family-s2B",
    ko: ["컹컹! 옆집 강아지 바둑이가 달려 나왔어요."], en: ["Woof! Woof! Badugi, the dog from next door, ran out."] }]), []);
});

test("그 이름이 없는 권은 대상이 아니다", async () => {
  const { findLostNames } = await import("./check_en_consistency.ts");
  assert.deepEqual(findLostNames([{ key: "nature-s0A", ko: ["토끼가 왔어요."], en: ["The rabbit came."] }]), []);
});
