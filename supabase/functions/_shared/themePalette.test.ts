import { test } from "node:test";
import assert from "node:assert/strict";
import { THEME_PALETTE, buildThemeAnchorGuide } from "./themePalette.ts";

test("6 실제 테마 존재, mystery 없음", () => {
  for (const t of ["adventure", "family", "friendship", "growth", "magic", "nature"]) {
    assert.ok(THEME_PALETTE[t], t);
  }
  assert.equal(THEME_PALETTE["mystery"], undefined);
});
test("none 테마(family)는 판타지 도입 금지 문구 + 테마명", () => {
  const g = buildThemeAnchorGuide("family", "sprout");
  assert.match(g, /가족/);
  assert.match(g, /도입하지 마|판타지/);
});
test("full 테마(magic)는 판타지 자유", () => {
  assert.equal(THEME_PALETTE["magic"].fantasy, "full");
  assert.match(buildThemeAnchorGuide("magic", "strong"), /자유/);
});
test("light 테마(nature)는 양념만 문구", () => {
  assert.equal(THEME_PALETTE["nature"].fantasy, "light");
  assert.match(buildThemeAnchorGuide("nature", "sprout"), /양념|장악/);
});
test("아이 직접입력 존중 문구 포함(공동저자)", () => {
  assert.match(buildThemeAnchorGuide("family", "sprout"), /아이가 직접|존중/);
});
test("알 수 없는 테마는 안전 폴백(throw 안 함, 문자열)", () => {
  assert.equal(typeof buildThemeAnchorGuide("unknown", "sprout"), "string");
  assert.ok(buildThemeAnchorGuide("unknown", "sprout").length > 0);
});
