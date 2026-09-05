/**
 * 48권 통독 렌더 배분이 **결정론이고 균등한지** 센다.
 *
 * 왜 테스트인가: 배분이 한쪽으로 쏠리면 「이 결함이 화풍 탓인가 권 탓인가」를 라운드가 끝날 때까지
 * 아무도 모른다. 실제로 첫 규칙(`floor(idx/3)%2`)이 A분기 동물 16 / 사람 8로 쏠렸고 주석만 균등을
 * 주장하고 있었다 — 그 어긋남을 잡은 것이 이 파일이다.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { REVIEW_BOOKS, REVIEW_THEMES, NAMES, buildReviewSpecs } from "./bookReviewSpecs.ts";

const tally = <T>(xs: T[], f: (x: T) => string) =>
  xs.reduce<Record<string, number>>((a, x) => ((a[f(x)] = (a[f(x)] ?? 0) + 1), a), {});

test("48권 전수 · 키 중복 없음", () => {
  assert.equal(REVIEW_BOOKS.length, 48);
  assert.equal(new Set(REVIEW_BOOKS.map((b) => b.key)).size, 48);
  assert.equal(new Set(REVIEW_BOOKS.map((b) => b.theme)).size, REVIEW_THEMES.length);
});

test("화풍 균등 — 16권씩", () => {
  assert.deepEqual(tally(REVIEW_BOOKS, (b) => String(b.styleIdx)), { "0": 16, "1": 16, "2": 16 });
});

test("세계 균등 — 24/24", () => {
  assert.deepEqual(tally(REVIEW_BOOKS, (b) => b.world), { animal: 24, human: 24 });
});

test("세계는 분기와 독립 — 12/12/12/12 (쏠리면 「분기 탓」과 「세계 탓」이 안 갈린다)", () => {
  assert.deepEqual(tally(REVIEW_BOOKS, (b) => `${b.pick}/${b.world}`),
    { "A/animal": 12, "A/human": 12, "B/animal": 12, "B/human": 12 });
});

test("세계는 화풍과 독립 — 화풍마다 8/8", () => {
  assert.deepEqual(tally(REVIEW_BOOKS, (b) => `${b.styleIdx}/${b.world}`), {
    "0/animal": 8, "0/human": 8, "1/animal": 8, "1/human": 8, "2/animal": 8, "2/human": 8,
  });
});

test("테마마다 세 화풍이 다 돈다 — 한 테마가 한 화풍에 갇히지 않는다", () => {
  for (const theme of REVIEW_THEMES) {
    const styles = new Set(REVIEW_BOOKS.filter((b) => b.theme === theme).map((b) => b.styleIdx));
    assert.equal(styles.size, 3, `${theme}의 화풍 종류 ${styles.size}`);
  }
});

const hasBatchim = (s: string) => (s.charCodeAt(s.length - 1) - 0xac00) % 28 !== 0;

test("주인공 이름 48개가 서로 다르고, 받침 유무가 정확히 반씩 (조사 조립 경로를 둘 다 밟는다)", () => {
  assert.equal(new Set(REVIEW_BOOKS.map((b) => b.hero.name)).size, 48);
  assert.equal(REVIEW_BOOKS.filter((b) => hasBatchim(b.hero.name)).length, 24);
});

test("이름 풀의 받침 분류가 실제 받침과 일치한다 (손으로 적은 목록이라 어긋나기 쉽다)", () => {
  for (const world of ["human", "animal"] as const) {
    for (const n of NAMES[world].open) assert.equal(hasBatchim(n), false, `${n}은 받침 없음 칸에 있는데 받침이 있다`);
    for (const n of NAMES[world].closed) assert.equal(hasBatchim(n), true, `${n}은 받침 있음 칸에 있는데 받침이 없다`);
    assert.equal(NAMES[world].open.length, 12);
    assert.equal(NAMES[world].closed.length, 12);
  }
});

test("이름이 세계와 맞는다 — 「사람 아이 달콤」 같은 표본 결함을 막는다", () => {
  for (const b of REVIEW_BOOKS) {
    const pool = [...NAMES[b.world].open, ...NAMES[b.world].closed] as readonly string[];
    assert.ok(pool.includes(b.hero.name), `${b.key}: ${b.world} 세계에 ${b.hero.name}`);
  }
});

test("사람 세계는 type=child · 동물 세계는 동물 프리셋 (라벨을 보내면 Edge가 기본값으로 샌다)", () => {
  for (const b of REVIEW_BOOKS) {
    if (b.world === "human") assert.equal(b.hero.type, "child", b.key);
    else assert.ok(/^(rabbit|cat|dog|fox|bear|lion|dinosaur|fairy)$/.test(b.hero.type), `${b.key} ${b.hero.type}`);
    assert.ok(!/[가-힣]/.test(b.hero.type), `${b.key}: type에 한글 라벨이 들어갔다`);
  }
});

test("테마 필터가 그 테마만 돌려준다", () => {
  const only = buildReviewSpecs(["magic"]);
  assert.equal(only.length, 8);
  assert.ok(only.every((b) => b.theme === ("magic" as typeof b.theme)));
});
