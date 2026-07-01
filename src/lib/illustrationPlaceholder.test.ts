import { test } from "node:test";
import assert from "node:assert/strict";
import { sceneColorClass } from "./illustrationPlaceholder.ts";

test("sceneColorClass: 각 장면색 매핑", () => {
  assert.equal(sceneColorClass("mint"), "bg-mint/20");
  assert.equal(sceneColorClass("peach"), "bg-peach/20");
  assert.equal(sceneColorClass("sky"), "bg-sky/20");
  assert.equal(sceneColorClass("lilac"), "bg-lilac/20");
});

test("sceneColorClass: 미지정 → lilac 기본", () => {
  assert.equal(sceneColorClass(undefined), "bg-lilac/20");
});
