import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDownscaleDimensions } from "./downscaleImage.ts";

test("세로 초상: 가장 긴 변을 maxDim으로 축소", () => {
  const r = computeDownscaleDimensions(1024, 1792, 768);
  assert.equal(r.height, 768);
  assert.equal(r.width, Math.round(1024 * (768 / 1792))); // 439
});

test("이미 작은 이미지는 그대로", () => {
  assert.deepEqual(computeDownscaleDimensions(500, 600, 768), { width: 500, height: 600 });
});

test("가로 이미지: 너비를 maxDim으로 축소", () => {
  const r = computeDownscaleDimensions(1600, 900, 768);
  assert.equal(r.width, 768);
  assert.equal(r.height, Math.round(900 * (768 / 1600))); // 432
});

test("정사각: 두 변 모두 maxDim", () => {
  assert.deepEqual(computeDownscaleDimensions(2000, 2000, 768), { width: 768, height: 768 });
});

test("잘못된 치수 → {0,0}", () => {
  assert.deepEqual(computeDownscaleDimensions(0, 100, 768), { width: 0, height: 0 });
  assert.deepEqual(computeDownscaleDimensions(NaN, 100, 768), { width: 0, height: 0 });
});
