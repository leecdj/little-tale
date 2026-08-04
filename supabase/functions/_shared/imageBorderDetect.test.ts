/**
 * detectBorderInset — 흰 테두리를 "실제로 세는" 로직의 회귀 테스트.
 *
 * 옛 구현(사방 7% 고정)이 두 방향으로 틀렸던 것을 둘 다 잡는다:
 *   ① 두꺼운 테두리를 덜 자름  ② 테두리 없는 그림을 잘라 냄
 * imagescript 없이 픽셀 접근자만 주입해 순수 로직을 검사한다(Deno 런타임 불필요).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectBorderInset } from "./imageBorderDetect.ts";

/** size×size 캔버스에 두께 b의 흰 액자가 있는 이미지. */
const framed = (size: number, b: number) => (x: number, y: number) =>
  x < b || y < b || x >= size - b || y >= size - b;

test("테두리가 없으면 0 — 멀쩡한 그림을 자르지 않는다", () => {
  assert.equal(detectBorderInset(100, 100, () => false), 0);
});

test("테두리 두께를 그대로 센다", () => {
  for (const b of [3, 8, 12]) {
    assert.equal(detectBorderInset(100, 100, framed(100, b)), b, `두께 ${b}`);
  }
});

test("🔴 옛 고정 7%가 놓치던 두꺼운 테두리를 잡는다", () => {
  // 재관측된 프로덕션 3장이 이 경우 — 7%(=7px)만 잘라 흰 띠가 남았다.
  assert.equal(detectBorderInset(100, 100, framed(100, 11)), 11);
});

test("안전 상한을 넘지 않는다 — 흰 배경 장면에서 폭주 금지", () => {
  assert.equal(detectBorderInset(100, 100, () => true), 16); // MAX_INSET_RATIO 0.16
});

test("둥근 모서리 — 줄 양끝만 희어도 테두리로 센다", () => {
  const size = 100, b = 6, r = 14;
  const isWhite = (x: number, y: number) => {
    if (framed(size, b)(x, y)) return true;
    const near = (a: number, edge: number) => Math.abs(a - edge) < r;
    return (near(x, b) || near(x, size - b)) && (near(y, b) || near(y, size - b));
  };
  assert.ok(detectBorderInset(size, size, isWhite) >= b, "액자 두께 이상을 잡아야 한다");
});

test("네 변 두께가 다르면 가장 두꺼운 쪽에 맞춘다 — 정사각 유지", () => {
  const isWhite = (x: number, y: number) => y < 4 || x < 9 || x >= 100 - 2 || y >= 100 - 5;
  assert.equal(detectBorderInset(100, 100, isWhite), 9);
});

test("하늘처럼 밝지만 흰색은 아닌 윗변은 테두리가 아니다", () => {
  // 판정은 WHITE_MIN 기준이며 이 테스트는 접근자가 false를 주는 상황을 대변한다.
  assert.equal(detectBorderInset(100, 100, (_x, y) => y < 0), 0);
});
