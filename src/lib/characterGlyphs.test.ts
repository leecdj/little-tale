import test from "node:test";
import assert from "node:assert/strict";
import {
  CHARACTER_GLYPH_NAMES,
  CHARACTER_GLYPH_GRADIENTS,
  characterGlyphName,
} from "./characterGlyphs.ts";

test("주인공 10 + 시그니처 10 = 20종, 중복 없음", () => {
  assert.equal(CHARACTER_GLYPH_NAMES.length, 20);
  assert.equal(new Set(CHARACTER_GLYPH_NAMES).size, 20);
});

test("모든 글리프에 그라데이션이 있고 토큰 변수만 쓴다 (새 hex 금지 — DESIGN.md §7.11)", () => {
  for (const name of CHARACTER_GLYPH_NAMES) {
    const pair = CHARACTER_GLYPH_GRADIENTS[name];
    assert.ok(pair, `${name} 그라데이션 누락`);
    assert.equal(pair.length, 2);
    for (const v of pair) {
      assert.match(v, /^--[a-z-]+$/, `${name}: ${v}는 CSS 변수명이어야 (hex 금지)`);
    }
  }
});

test("그라데이션 키가 글리프 목록과 정확히 일치 (고아 항목 없음)", () => {
  assert.deepEqual(
    Object.keys(CHARACTER_GLYPH_GRADIENTS).sort(),
    [...CHARACTER_GLYPH_NAMES].sort(),
  );
});

test("characterGlyphName: 알려진 종류는 그대로, 미지/누락은 child 폴백", () => {
  assert.equal(characterGlyphName("rabbit"), "rabbit");
  assert.equal(characterGlyphName("wizard"), "wizard");
  assert.equal(characterGlyphName("unknown"), "child");
  assert.equal(characterGlyphName(undefined), "child");
});
