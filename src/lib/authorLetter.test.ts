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

/**
 * ── 영어판 (ADR-0052 5-B · 편집장 전수 승인 39/39) ─────────────────────────────
 * 지금까지 이 경로는 **브라우저 실측 한 번**에만 기대고 있었다 — 리팩터가 끊으면
 * 소스로는 안 잡힌다(검수 지적 2026-09-03).
 */
test("[영어] 언어를 안 주면 한국어다 — 회귀 0", () => {
  assert.equal(authorLetter("adventure", "서아").greeting, "서아 작가님께");
  assert.equal(authorLetter("adventure", "서아", "ko").greeting, "서아 작가님께");
});

test("[영어] 부름말은 직역이 아니라 «저자로 부르는» 관용이다 (ADR-0027)", () => {
  assert.equal(authorLetter("adventure", "서아", "en").greeting, "Dear Author 서아");
  // 이름이 없으면 자리를 지운다 — 한국어의 「우리 작가님께」와 같은 취급.
  assert.equal(authorLetter("adventure", "", "en").greeting, "Dear Author");
  assert.equal(authorLetter("adventure", "", "ko").greeting, "우리 작가님께");
});

test("[영어] 여섯 테마가 다 있고, 한글이 한 글자도 안 섞인다", () => {
  for (const t of THEMES) {
    const L = authorLetter(t, "서아", "en");
    assert.equal(L.body.length, 6, `${t}: 6줄이 아니다`);
    for (const line of [...L.body, L.closing, L.signature]) {
      assert.ok(!/[가-힣]/.test(line), `${t}에 한글이 섞였다: ${line}`);
      assert.ok(line.trim().length > 0, `${t}에 빈 줄이 있다`);
    }
  }
});

test("[영어] 두 언어가 같은 자리를 덮는다 — 한쪽만 늘면 그 줄이 비어 보인다", () => {
  for (const t of THEMES) {
    assert.equal(
      authorLetter(t, "서아", "en").body.length,
      authorLetter(t, "서아").body.length,
      `${t}: 두 언어의 줄 수가 다르다`,
    );
  }
});
