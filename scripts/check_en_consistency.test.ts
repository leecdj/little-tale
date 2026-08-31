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

test("토큰이 든 줄은 대상이 아니다 — 권마다 다른 카드가 꽂혀 문맥이 갈린다", () => {
  assert.deepEqual(findDivergences([
    { key: "a", ko: ["{주인공:이는} %PLAY_ACT%."], en: ["{주인공} %PLAY_ACT%."] },
    { key: "b", ko: ["{주인공:이는} %PLAY_ACT%."], en: ["{주인공} %PLAY_ACT% happily."] },
  ]), []);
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
