import { test } from "node:test";
import assert from "node:assert/strict";
import { computeMobileSpreadDims } from "./flipbookDims.ts";

const PAGE_FOOTER_PX = 24;

test("mobile spread: 1:1 imageSide === spreadW, text zone >= 150px", () => {
  const { spreadW, spreadH, imageSide } = computeMobileSpreadDims(390, 844);
  assert.ok(spreadW >= 280 && spreadW <= 480);
  assert.equal(imageSide, spreadW);
  const availableH = 844 - 56 - 120 - 40;
  assert.equal(spreadH, availableH);
  const textH = spreadH - imageSide - PAGE_FOOTER_PX;
  assert.ok(textH >= 150, `text zone ${textH}px should be >= 150px`);
});

test("mobile spread: shrinks 1:1 image on short viewport to preserve min text", () => {
  const { spreadW, spreadH, imageSide } = computeMobileSpreadDims(390, 700, { bottomBarPx: 120 });
  const availableH = 700 - 56 - 120 - 40;
  assert.equal(spreadH, availableH);
  assert.equal(imageSide, spreadW);
  const textH = spreadH - imageSide - PAGE_FOOTER_PX;
  assert.ok(textH >= 149, `text zone ${textH}px`);
  assert.ok(spreadW < Math.round(390 * 0.95), "image shrinks vs full width on short viewport");
});

test("mobile spread: small phone (SE) gets ~150px text, image slightly smaller than full width", () => {
  const { spreadW, spreadH, imageSide } = computeMobileSpreadDims(375, 667);
  const textH = spreadH - imageSide - PAGE_FOOTER_PX;
  assert.ok(textH >= 149 && textH <= 151, `text zone ${textH}px near 150px target`);
  assert.ok(imageSide < 356, "SE image smaller than naive 95vw square");
});
