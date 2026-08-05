import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PAINT_CELL_PX, WAKE_THRESHOLD,
  createPaintGrid, stampBrush, stampStroke, coverage, isAwake,
} from "./wordPaint.ts";

/** 가운데 사각형이 글자인 판 — 글자 모양의 최소 모형. */
function rectGrid(cols = 40, rows = 20, pad = 5) {
  const mask = new Uint8Array(cols * rows);
  for (let y = pad; y < rows - pad; y++)
    for (let x = pad; x < cols - pad; x++) mask[y * cols + x] = 1;
  return createPaintGrid(cols, rows, mask);
}

test("붓 도장 — 마스크 안을 덮은 칸 수를 돌려준다(시각 갱신 스킵 판단용)", () => {
  const g = rectGrid();
  const newly = stampBrush(g, 20, 10, 4);
  assert.ok(newly > 0);
  // 같은 자리를 또 찍으면 새로 덮는 것이 없다
  assert.equal(stampBrush(g, 20, 10, 4), 0);
});

test("마스크 밖을 칠해도 벌이 없다 — coverage에 안 세고, 에러도 없다", () => {
  const g = rectGrid();
  const newly = stampBrush(g, 1, 1, 2); // 모서리 = 마스크 밖
  assert.equal(newly, 0);
  assert.equal(coverage(g), 0);
});

test("판 밖 좌표도 죽지 않는다 — 포인터는 캔버스 밖으로 나갈 수 있다", () => {
  const g = rectGrid();
  assert.equal(stampBrush(g, -10, -10, 3), 0);
  assert.equal(stampBrush(g, 999, 999, 3), 0);
});

test("획 — 떨어진 두 점 사이가 이어진다(빠른 손이 점선을 만들면 안 된다)", () => {
  const g = rectGrid();
  stampStroke(g, 6, 10, 33, 10, 2);
  // 중간 지점이 칠해져 있다
  assert.equal(g.paint[10 * g.cols + 20], 1);
});

test("문턱을 넘으면 깨어난다 — 65%는 다 칠하기 전의 관대한 완성", () => {
  const g = rectGrid();
  assert.equal(isAwake(g), false);
  // 굵은 붓으로 전체를 슥슥 — 대각 획 몇 번이면 넘는다
  stampStroke(g, 0, 0, 39, 19, 8);
  stampStroke(g, 0, 19, 39, 0, 8);
  stampStroke(g, 0, 10, 39, 10, 8);
  assert.ok(coverage(g) >= WAKE_THRESHOLD, `coverage=${coverage(g)}`);
  assert.equal(isAwake(g), true);
});

test("빈 마스크는 깨어날 수 없다 — 호출부가 이 신호로 폴백한다", () => {
  const g = createPaintGrid(10, 10, new Uint8Array(100));
  stampStroke(g, 0, 0, 9, 9, 5);
  assert.equal(coverage(g), 0);
  assert.equal(isAwake(g), false);
});

test("격자 상수 — 붓(≥5칸)보다 칸(4px)이 작아 판정 오차가 붓에 묻힌다", () => {
  assert.equal(PAINT_CELL_PX, 4);
  assert.ok(WAKE_THRESHOLD > 0.5 && WAKE_THRESHOLD < 0.9);
});
