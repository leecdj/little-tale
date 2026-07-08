import { test } from "node:test";
import assert from "node:assert/strict";
import { computeSquareFlipDims } from "./flipbookDims.ts";

test("computeSquareFlipDims: desktop yields square pageW === pageH", () => {
  const { pageW, pageH } = computeSquareFlipDims(1280, 800, false);
  assert.equal(pageW, pageH);
  assert.ok(pageW >= 280);
  assert.ok(pageW <= 480);
});

test("computeSquareFlipDims: mobile yields square", () => {
  const { pageW, pageH } = computeSquareFlipDims(390, 844, true);
  assert.equal(pageW, pageH);
});

test("computeSquareFlipDims: SSR fallback dimensions are square", () => {
  const { pageW, pageH } = computeSquareFlipDims(400, 560, false);
  assert.equal(pageW, pageH);
});
