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

test("imageFormatBlock: 감정을 생생한 표정 서술로 확장(EMOTION_GUIDE 부활)", () => {
  const s = buildImageFormatBlock({ effectiveCharacterAnchor: "ANCHOR" });
  assert.match(s, /EMOTION \+ EXPRESSION/);
  assert.match(s, /exaggerated/i);
  assert.match(s, /sparkling eyes/); // EMOTION_GUIDE excited 서술이 주입됐는지
});
