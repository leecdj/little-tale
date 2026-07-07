import { test } from "node:test";
import assert from "node:assert/strict";
import { buildImageGenerationConfig } from "./imageGenerationConfig.ts";

test("page type yields a 1:1 square imageConfig", () => {
  const cfg = buildImageGenerationConfig("page");
  assert.equal(cfg.imageConfig.aspectRatio, "1:1");
});
test("cover type yields a 1:1 square imageConfig", () => {
  const cfg = buildImageGenerationConfig("cover");
  assert.equal(cfg.imageConfig.aspectRatio, "1:1");
});
test("config is a plain serializable object (no functions)", () => {
  const cfg = buildImageGenerationConfig("page");
  assert.deepEqual(JSON.parse(JSON.stringify(cfg)), cfg);
});
