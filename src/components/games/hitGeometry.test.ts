/**
 * [판정 기하] 그림과 판정이 화면에서 같은 원인가.
 *
 * 회귀 대상(검수 2026-07-25): 정규화 좌표(가로 100·세로 100)에서 원으로 판정하고
 * 스프라이트는 가로 기준 정사각으로 그려서, 세로가 긴 폰에서 **판정만 타원**이 됐다.
 * 위험물에서는 이게 "보이지 않는 벌칙 구역"이었다.
 */
import test from "node:test";
import assert from "node:assert/strict";

import { hitDist, hitDist2, aspectOf, targetRadius, TARGET_GENEROSITY } from "./hitGeometry.ts";
import { createSparkleState, popAt, SPARKLE_R, CLOUD_R } from "./sparkleEngine.ts";

/** 아이폰 세로 390×844 */
const IPHONE = 844 / 390; // ≈ 2.164

test("aspect 기본값 1 = 옛 동작(정사각 가정) — 안 넘기면 회귀 0", () => {
  assert.equal(hitDist2(0, 0, 3, 4), 25);
  assert.equal(hitDist2(0, 0, 3, 4, 1), 25);
  assert.equal(hitDist(0, 0, 3, 4), 5);
});

test("세로 차이는 aspect만큼 커진다 — 세로로 늘어난 판정이 원으로 돌아온다", () => {
  // 가로 3 / 세로 3 — 정사각 가정에선 같은 거리지만, 세로가 2.16배 긴 화면에선 세로가 더 멀다
  assert.equal(hitDist(0, 0, 3, 0, IPHONE), 3);
  assert.ok(Math.abs(hitDist(0, 0, 0, 3, IPHONE) - 3 * IPHONE) < 1e-9);
});

test("aspectOf — 미측정·0 크기 박스는 1(옛 동작)로 안전하게 떨어진다", () => {
  assert.equal(aspectOf(null), 1);
  assert.equal(aspectOf(undefined), 1);
  assert.equal(aspectOf({ width: 0, height: 800 }), 1);
  assert.equal(aspectOf({ width: 390, height: 0 }), 1);
  assert.ok(Math.abs(aspectOf({ width: 390, height: 844 }) - IPHONE) < 1e-9);
});

test("목표물만 여유 배수 — 위험물엔 곱하지 않는다(성공은 관대, 실패는 정확)", () => {
  assert.equal(targetRadius(SPARKLE_R), SPARKLE_R * TARGET_GENEROSITY);
  assert.ok(TARGET_GENEROSITY > 1, "목표물은 그림보다 넓어야 4~8세가 잡는다");
});

test("[회귀] 먹구름 그림 밖 세로 탭이 더는 벌을 주지 않는다 (아이폰 세로)", () => {
  const s0 = createSparkleState();
  const cloud = s0.clouds[0];
  assert.ok(cloud, "먹구름이 있어야 이 회귀를 잴 수 있다");

  // 그림(반지름 CLOUD_R) **밖** 이지만, 옛 판정(정사각 가정)에서는 안에 들어오던 세로 거리.
  // CLOUD_R=8 · aspect 2.16 → 세로 8 떨어진 곳은 화면에서 17.3 만큼 멀다 = 그림의 2배 밖.
  const yOutside = cloud.y + CLOUD_R * 0.9;

  // 옛 동작(aspect 미지정) — 벌을 준다: 진행 -1
  const before = { ...s0, popped: 5 };
  const oldHit = popAt(before, cloud.x, yOutside);
  assert.equal(oldHit.popped, 4, "옛 판정에서는 그림 밖인데도 먹구름에 맞았다(=이 버그)");

  // 고친 뒤(aspect 전달) — 그림 밖이므로 아무 일 없음
  const fixed = popAt(before, cloud.x, yOutside, IPHONE);
  assert.equal(fixed.popped, 5, "그림 밖 빈 하늘을 눌렀는데 칸이 깎이면 안 된다");
  assert.equal(fixed.justZapped.length, 0, "보이지 않는 벌칙 구역이 남아 있으면 안 된다");
});

test("[유지] 먹구름 그림 **안**은 여전히 벌을 준다 — 스테이크는 살아 있다", () => {
  const s0 = createSparkleState();
  const cloud = s0.clouds[0];
  const before = { ...s0, popped: 5 };
  const hit = popAt(before, cloud.x, cloud.y, IPHONE);
  assert.equal(hit.popped, 4, "그림 안을 눌렀으면 스테이크가 있어야 한다");
});

test("[유지] 방울은 아이폰 세로에서도 관대하다 — 가로로 그림 밖까지 잡힌다", () => {
  const s0 = createSparkleState();
  const sp = s0.sparkles.find((x) => !x.popped)!;
  // 그림 가장자리보다 살짝 바깥(여유 배수 안) — 4~8세 손가락 오차 흡수
  const xEdge = sp.x + SPARKLE_R * 1.1;
  const hit = popAt(s0, xEdge, sp.y, IPHONE);
  assert.equal(hit.popped, 1, "그림 가장자리 살짝 밖도 잡혀야 아이가 좌절하지 않는다");
});
