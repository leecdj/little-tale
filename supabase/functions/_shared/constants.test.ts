import { test } from "node:test";
import assert from "node:assert/strict";
import { STYLE_KIT } from "./constants.ts";

test("STYLE_KIT.baseNeutral: medium(재질) 단어 없음, 무드/팔레트는 유지", () => {
  assert.ok(!/watercolor|hand-drawn/i.test(STYLE_KIT.baseNeutral), "baseNeutral은 medium을 지정하면 안 됨 (렌더 artStyle과 충돌 방지)");
  assert.match(STYLE_KIT.baseNeutral, /warm pastels/);
  assert.match(STYLE_KIT.baseNeutral, /whimsical/);
});

test("STYLE_KIT.base: 폴백용 medium 유지(회귀 방지)", () => {
  assert.match(STYLE_KIT.base, /watercolor/i);
});

test("STYLE_KIT.negative: 둥근 border/프레임 금지 추가(full-bleed)", () => {
  assert.match(STYLE_KIT.negative, /rounded corner border/i);
  assert.match(STYLE_KIT.negative, /no matte border/i);
});
