import test from "node:test";
import assert from "node:assert/strict";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_REDUCED_MS, poolFraction, RIPPLE_RADII } from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

test("포털 길이 = 게임 BGM 정확히 1마디 (이 설계의 근거)", () => {
  assert.equal(PORTAL_MS, __music.BAR * 1000);
});

test("뜸 = 정확히 1박, 파문 = 3박", () => {
  assert.equal(PORTAL_POOL_MS, __music.BEAT * 1000);
  assert.equal(PORTAL_SPREAD_MS, PORTAL_MS - PORTAL_POOL_MS);
  assert.equal(PORTAL_SPREAD_MS, __music.BEAT * 3 * 1000);
});

test("poolFraction은 키프레임 times에 그대로 쓸 수 있는 0~1 비율", () => {
  const f = poolFraction();
  assert.ok(f > 0 && f < 1);
  assert.equal(f, PORTAL_POOL_MS / PORTAL_MS);
});

test("파문 3층 반지름은 세계 < 밝은띠 < 옅은번짐 순서이고 시작·끝 모두 그 순서를 지킨다", () => {
  const { world, light, glow } = RIPPLE_RADII;
  assert.ok(world[0] < light[0] && light[0] < glow[0], "시작 반지름 순서");
  assert.ok(world[1] < light[1] && light[1] < glow[1], "끝 반지름 순서");
  assert.ok(world[1] >= 150, "세계는 화면 대각선을 넘겨 덮어야 한다");
});

test("reduced-motion 문턱은 현행 450ms을 유지한다", () => {
  assert.equal(PORTAL_REDUCED_MS, 450);
});
