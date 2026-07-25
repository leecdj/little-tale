import test from "node:test";
import assert from "node:assert/strict";
import { authorLetter, letterThemeOf } from "./authorLetter.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];

test("6테마 전부 본문이 있고 서로 다르다 (테마별로 다른 편지)", () => {
  const bodies = THEMES.map((t) => authorLetter(t, "서아").body);
  for (const b of bodies) assert.ok(b.length > 20, "본문이 비었거나 너무 짧다");
  assert.equal(new Set(bodies).size, THEMES.length, "테마끼리 본문이 겹친다");
});

test("아이 이름이 실제로 들어간다 (하드코딩 아님)", () => {
  assert.match(authorLetter("magic", "서아").greeting, /^서아 작가님께$/);
  assert.match(authorLetter("magic", "김하늘별").greeting, /^김하늘별 작가님께$/);
});

test("이름이 비었거나 공백이어도 문장이 깨지지 않는다", () => {
  for (const n of ["", "   "]) {
    const l = authorLetter("nature", n);
    assert.equal(l.greeting, "우리 작가님께");
    assert.ok(!l.greeting.includes("  "), "공백 중복");
  }
});

test("알 수 없는/누락 테마는 adventure로 — 면지가 비지 않는다", () => {
  assert.equal(letterThemeOf("unknown"), "adventure");
  assert.equal(letterThemeOf(undefined), "adventure");
  assert.ok(authorLetter(undefined, "서아").body.length > 20);
});

test("맺음·서명은 테마와 무관하게 공통", () => {
  const set = new Set(THEMES.map((t) => authorLetter(t, "서아").closing + authorLetter(t, "서아").signature));
  assert.equal(set.size, 1);
});
