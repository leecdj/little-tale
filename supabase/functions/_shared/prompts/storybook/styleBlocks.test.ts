import { test } from "node:test";
import assert from "node:assert/strict";
import { buildImageFormatBlock } from "./imageFormatBlock.ts";
import { buildStyleKitBlock } from "./styleKitBlock.ts";

test("imageFormatBlock: gpt-4o 스타일 지시가 medium-neutral", () => {
  const s = buildImageFormatBlock({ effectiveCharacterAnchor: "ANCHOR" });
  assert.ok(!/watercolor|hand-drawn/i.test(s), "sceneDescription 템플릿이 medium을 지정하면 렌더 artStyle과 충돌");
  assert.match(s, /warm pastels/);
});

test("styleKitBlock: GLOBAL STYLE KIT가 medium-neutral", () => {
  const s = buildStyleKitBlock();
  assert.ok(!/watercolor|hand-drawn/i.test(s), "GLOBAL STYLE KIT가 medium을 지정하면 렌더 artStyle과 충돌");
  assert.match(s, /warm pastels/);
});
