import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bgmSrc,
  targetBgmVolume,
  stepToward,
  BGM_DUCK_FACTOR,
  BGM_BASE_VOLUME,
  BGM_BASE_VOLUME_MOBILE,
} from "./bgmCore.ts";

test("bgmSrc: 테마 경로 + 미지/누락 폴백", () => {
  assert.equal(bgmSrc("magic"), "/bgm/magic.mp3");
  assert.equal(bgmSrc("unknown"), "/bgm/adventure.mp3");
  assert.equal(bgmSrc(undefined), "/bgm/adventure.mp3");
});

test("targetBgmVolume: 상시 일관 — 덕킹 곱·음소거 0 (진행 페이드 폐기)", () => {
  assert.equal(targetBgmVolume(false, false), 0.3);
  assert.ok(Math.abs(targetBgmVolume(true, false) - 0.3 * BGM_DUCK_FACTOR) < 1e-9);
  assert.equal(targetBgmVolume(false, true), 0);
  assert.equal(targetBgmVolume(true, true), 0);
});

test("targetBgmVolume: isMobile — 데스크톱보다 낮은 기본볼륨(2026-07-14 사용자 확정)", () => {
  assert.equal(targetBgmVolume(false, false, true), BGM_BASE_VOLUME_MOBILE);
  assert.ok(BGM_BASE_VOLUME_MOBILE < BGM_BASE_VOLUME);
  assert.ok(Math.abs(targetBgmVolume(true, false, true) - BGM_BASE_VOLUME_MOBILE * BGM_DUCK_FACTOR) < 1e-9);
  assert.equal(targetBgmVolume(false, true, true), 0); // 음소거는 모바일이어도 0
});

test("stepToward: 수렴 클램프 (오버슛 없음)", () => {
  assert.equal(stepToward(0.3, 0, 0.02), 0.28);
  assert.equal(stepToward(0.01, 0, 0.02), 0);
  assert.equal(stepToward(0.28, 0.3, 0.02), 0.3);
  assert.equal(stepToward(0.3, 0.3, 0.02), 0.3);
});
