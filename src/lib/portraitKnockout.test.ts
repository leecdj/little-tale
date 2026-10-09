import { test } from "node:test";
import assert from "node:assert/strict";
import { knockoutEdgeWhite } from "./portraitKnockout.ts";

/** w×h 흰 바탕 가운데에 (빨강 테두리 + 안쪽 흰 «눈») 사각형. */
function sample(w: number, h: number) {
  const d = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 2; y < 8; y++) for (let x = 2; x < 8; x++) {
    const i = (y * w + x) * 4;
    const inner = x >= 4 && x <= 5 && y >= 4 && y <= 5; // 테두리 안의 흰 눈
    if (!inner) { d[i] = 200; d[i + 1] = 30; d[i + 2] = 30; }
  }
  return d;
}

test("가장자리에서 이어진 흰 바탕만 지운다 — 주인공 안의 흰색(눈)은 남는다", () => {
  const w = 10, h = 10, d = sample(w, h);
  knockoutEdgeWhite(d, w, h);
  assert.equal(d[3], 0, "모서리 바탕이 그대로 불투명");
  const eye = (4 * w + 4) * 4;
  assert.equal(d[eye + 3], 255, "갇힌 흰 눈까지 지웠다");
  const body = (2 * w + 2) * 4;
  assert.equal(d[body + 3], 255, "주인공 색을 지웠다");
});

test("유채색 밝은 바탕(노랑)은 바탕으로 보지 않는다", () => {
  const w = 4, h = 4, d = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) { d[p * 4] = 250; d[p * 4 + 1] = 240; d[p * 4 + 2] = 120; d[p * 4 + 3] = 255; }
  assert.equal(knockoutEdgeWhite(d, w, h), 0);
});
