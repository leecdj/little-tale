import { test } from "node:test";
import assert from "node:assert/strict";
import { cardTone } from "./cardTone.ts";

test("cardTone: 스펙 §6 테마 매핑 — adventure=sky, magic=lilac", () => {
  assert.equal(cardTone("adventure").border, "border-sky/50");
  assert.equal(cardTone("magic").border, "border-lilac/50");
});

test("cardTone: friendship·family → peach, growth·nature → mint", () => {
  assert.equal(cardTone("friendship").border, "border-peach/50");
  assert.equal(cardTone("family").border, "border-peach/50");
  assert.equal(cardTone("growth").border, "border-mint/50");
  assert.equal(cardTone("nature").border, "border-mint/50");
});

test("cardTone: 미지 테마·undefined → sky 폴백", () => {
  assert.equal(cardTone("unknown-theme").border, "border-sky/50");
  assert.equal(cardTone(undefined).border, "border-sky/50");
});

test("cardTone: band·tile 클래스도 같은 색 계열", () => {
  const t = cardTone("magic");
  assert.equal(t.band, "bg-lilac/25");
  assert.equal(t.tile, "bg-lilac/15");
});
