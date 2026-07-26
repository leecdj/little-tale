import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPH_NAMES, GLYPH_GRADIENTS, GLYPH_PATHS, themeGlyphName } from "./gameGlyphs.ts";

test("GLYPH_NAMES: book·note 포함 13종", () => {
  assert.equal(GLYPH_NAMES.length, 13);
  assert.ok(GLYPH_NAMES.includes("book"), "book 글리프 누락");
  assert.ok(GLYPH_NAMES.includes("note"), "note 글리프 누락(리듬 게임 히트 피드백)");
  assert.ok(GLYPH_GRADIENTS.book, "book 그라데이션 누락");
});

test("GLYPH_GRADIENTS: 전 글리프 등재 + 허용 토큰만 (새 hex 금지)", () => {
  const allowed = new Set(["--sky", "--lilac", "--peach", "--mint", "--primary"]);
  for (const name of GLYPH_NAMES) {
    const grad = GLYPH_GRADIENTS[name];
    assert.ok(grad, `${name} 그라데이션 누락`);
    assert.equal(grad.length, 2);
    for (const tok of grad) assert.ok(allowed.has(tok), `${name}: ${tok} 비허용 토큰`);
  }
});

test("GLYPH_PATHS: 컨페티 공유 path — 3종, 유효 SVG path 형태", () => {
  const keys = Object.keys(GLYPH_PATHS);
  assert.deepEqual(keys.sort(), ["heart", "piece", "star"]);
  for (const d of Object.values(GLYPH_PATHS)) {
    assert.ok(d.startsWith("M") && d.length > 10, "path는 M으로 시작");
  }
});

test("themeGlyphName: 6테마 전수 매핑 + 미지/누락 폴백", () => {
  assert.equal(themeGlyphName("adventure"), "compass");
  assert.equal(themeGlyphName("magic"), "wand");
  assert.equal(themeGlyphName("friendship"), "bond");
  assert.equal(themeGlyphName("family"), "home");
  assert.equal(themeGlyphName("growth"), "sprout");
  assert.equal(themeGlyphName("nature"), "leaf");
  assert.equal(themeGlyphName("unknown"), "sparkle");
  assert.equal(themeGlyphName(undefined), "sparkle");
});
