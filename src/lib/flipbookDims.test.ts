import { test } from "node:test";
import assert from "node:assert/strict";
import { computeMobileSpreadDims, computeSquareFlipDims } from "./flipbookDims.ts";

test("mobile spread: image zone is square (spreadW), text gets remainder", () => {
  const { spreadW, spreadH } = computeMobileSpreadDims(390, 844);
  assert.ok(spreadW >= 280 && spreadW <= 480);
  const availableH = 844 - 56 - 108 - 40;
  assert.equal(spreadH, availableH);
  assert.ok(spreadH > spreadW, "text area below square image");
});

test("mobile spread: shrinks width when square + min text exceeds viewport", () => {
  const { spreadW, spreadH } = computeMobileSpreadDims(390, 700, { bottomBarPx: 120 });
  const availableH = 700 - 56 - 120 - 40;
  assert.equal(spreadH, availableH);
  assert.ok(spreadW + 120 <= availableH + 1);
});

test("computeSquareFlipDims: desktop yields square pageW === pageH", () => {
  const { pageW, pageH } = computeSquareFlipDims(1200, 900, false);
  assert.equal(pageW, pageH);
});

test("computeSquareFlipDims: mobile yields square", () => {
  const { pageW, pageH } = computeSquareFlipDims(390, 844, true);
  assert.equal(pageW, pageH);
});

test("computeSquareFlipDims: SSR fallback dimensions are square", () => {
  const { pageW, pageH } = computeSquareFlipDims(400, 400, true);
  assert.equal(pageW, pageH);
});
