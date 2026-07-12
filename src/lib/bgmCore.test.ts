import { test } from "node:test";
import assert from "node:assert/strict";
import { bgmSrc, bgmVolumeForQuestion, targetBgmVolume, stepToward, BGM_DUCK_FACTOR } from "./bgmCore.ts";

test("bgmSrc: 테마 경로 + 미지/누락 폴백", () => {
  assert.equal(bgmSrc("magic"), "/bgm/magic.mp3");
  assert.equal(bgmSrc("unknown"), "/bgm/adventure.mp3");
  assert.equal(bgmSrc(undefined), "/bgm/adventure.mp3");
});

test("bgmVolumeForQuestion: 스펙 §4 페이드 곡선 q≤8=0.3, q9=0.1, q10+=0", () => {
  assert.equal(bgmVolumeForQuestion(1), 0.3);
  assert.equal(bgmVolumeForQuestion(8), 0.3);
  assert.equal(bgmVolumeForQuestion(9), 0.1);
  assert.equal(bgmVolumeForQuestion(10), 0);
  assert.equal(bgmVolumeForQuestion(15), 0);
});

test("targetBgmVolume: 덕킹 곱·음소거 0", () => {
  assert.equal(targetBgmVolume(3, false, false), 0.3);
  assert.ok(Math.abs(targetBgmVolume(3, true, false) - 0.3 * BGM_DUCK_FACTOR) < 1e-9);
  assert.equal(targetBgmVolume(3, false, true), 0);
});

test("stepToward: 수렴 클램프 (오버슛 없음)", () => {
  assert.equal(stepToward(0.3, 0, 0.02), 0.28);
  assert.equal(stepToward(0.01, 0, 0.02), 0);
  assert.equal(stepToward(0.28, 0.3, 0.02), 0.3);
  assert.equal(stepToward(0.3, 0.3, 0.02), 0.3);
});
