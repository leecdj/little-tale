import test from "node:test";
import assert from "node:assert/strict";
import { authorLetter, letterThemeOf } from "./authorLetter.ts";

const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];

test("6테마 전부 본문이 있고 서로 다르다 (테마별로 다른 편지)", () => {
  const bodies = THEMES.map((t) => authorLetter(t, "서아").body);
  for (const b of bodies) {
    assert.ok(b.length >= 4, "노트 줄 수가 너무 적다 (문장별 줄 계약)");
    for (const line of b) assert.ok(line.trim().length > 5, "빈 줄/토막 줄");
  }
  assert.equal(new Set(bodies.map((b) => b.join("\n"))).size, THEMES.length, "테마끼리 본문이 겹친다");
});

test("[T5·CEO 확정] 본문은 책 줄거리를 언급하지 않는다 — 인생 레슨 노트 계약", () => {
  // 허용된 유일한 책 언급 = "이 책을 만든" (만든-행위 앵커). 그 외 이야기/모험담 되짚기 금지.
  for (const t of THEMES) {
    const text = authorLetter(t, "서아").body.join(" ");
    assert.ok(!/이 이야기에서|작가님의 모험|이 책 안에/.test(text), `${t}: 책 내용 되짚기 잔존`);
  }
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
  assert.ok(authorLetter(undefined, "서아").body.length >= 4);
});

test("맺음·서명은 테마와 무관하게 공통", () => {
  const set = new Set(THEMES.map((t) => authorLetter(t, "서아").closing + authorLetter(t, "서아").signature));
  assert.equal(set.size, 1);
});
