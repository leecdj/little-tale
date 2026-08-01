import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bgmSrc,
  targetBgmVolume,
  stepToward,
  loopStep,
  fadeStepFor,
  BGM_DUCK_FACTOR,
  BGM_DUCK_FACTOR_MOBILE,
  BGM_BASE_VOLUME,
  BGM_BASE_VOLUME_MOBILE,
  BGM_READING_SCALE,
  BGM_LOOP_CROSSFADE_S,
  FADE_STEP,
  FADE_TICK_MS,
} from "./bgmCore.ts";
import { PORTAL_POOL_MS } from "../components/games/portalTiming.ts";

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

test("targetBgmVolume: isMobile — 모바일 전용 기본볼륨·덕킹 (2026-07-30 실기기 상향)", () => {
  assert.equal(targetBgmVolume(false, false, true), BGM_BASE_VOLUME_MOBILE);
  assert.ok(BGM_BASE_VOLUME_MOBILE < BGM_BASE_VOLUME);
  assert.ok(Math.abs(targetBgmVolume(true, false, true) - BGM_BASE_VOLUME_MOBILE * BGM_DUCK_FACTOR_MOBILE) < 1e-9);
  assert.equal(targetBgmVolume(false, true, true), 0); // 음소거는 모바일이어도 0
});

test("[T2·실기기 2026-07-30] 모바일 덕킹 게인은 가청 하한 위 — '끊김' 지각 방지", () => {
  // 종전 0.18×0.35=0.063이 아이폰 스피커에서 사실상 무음이라 버블 내내 "BGM 끊김"으로
  // 지각됐다(CEO 실기기). 덕킹 중에도 0.1 이상을 유지한다(어림 가청 하한 — 재조정 가능).
  assert.ok(targetBgmVolume(true, false, true) >= 0.1);
  // 덕킹은 여전히 유효해야 한다 — 목소리가 BGM에 묻히면 안 됨
  assert.ok(targetBgmVolume(true, false, true) < targetBgmVolume(false, false, true));
});

test("[읽는 화면] scale은 챗을 안 건드리고 뷰어만 낮춘다", () => {
  // 기본값 1 = 챗. 이게 깨지면 무대 BGM이 같이 작아진다(공유 함수라 회귀가 조용하다).
  assert.equal(targetBgmVolume(false, false), BGM_BASE_VOLUME);
  assert.equal(targetBgmVolume(false, false, true), BGM_BASE_VOLUME_MOBILE);
  // 뷰어 배율
  assert.ok(Math.abs(targetBgmVolume(false, false, false, BGM_READING_SCALE) - BGM_BASE_VOLUME * BGM_READING_SCALE) < 1e-9);
  assert.ok(Math.abs(targetBgmVolume(false, false, true, BGM_READING_SCALE) - BGM_BASE_VOLUME_MOBILE * BGM_READING_SCALE) < 1e-9);
});

test("[읽는 화면] 음소거는 배율보다 우선 — scale이 뮤트를 뚫지 않는다", () => {
  assert.equal(targetBgmVolume(false, true, false, BGM_READING_SCALE), 0);
  assert.equal(targetBgmVolume(true, true, true, BGM_READING_SCALE), 0);
});

test("[읽는 화면] 배율은 챗보다 낮되 0은 아니다 — 0이면 BGM을 넣은 의미가 없다", () => {
  assert.ok(BGM_READING_SCALE > 0 && BGM_READING_SCALE < 1, `BGM_READING_SCALE=${BGM_READING_SCALE}`);
  // 낭독 덕킹까지 곱해진 최악값이 가청 하한 아래로 떨어지지 않는지 — 모바일 덕킹 계수 상향
  // (2026-07-30 실기기)의 취지를 이 배율이 되돌리면 안 된다.
  const worst = targetBgmVolume(true, false, true, BGM_READING_SCALE);
  assert.ok(worst > 0.05, `모바일 낭독 중 게인 ${worst.toFixed(3)} — 실기기에서 '끊김'으로 지각될 수 있다`);
});

test("stepToward: 수렴 클램프 (오버슛 없음)", () => {
  assert.equal(stepToward(0.3, 0, 0.02), 0.28);
  assert.equal(stepToward(0.01, 0, 0.02), 0);
  assert.equal(stepToward(0.28, 0.3, 0.02), 0.3);
  assert.equal(stepToward(0.3, 0.3, 0.02), 0.3);
});

test("loopStep: 다음 시작 간격 = 길이 − 오버랩 (오버랩≥길이 클램프)", () => {
  assert.ok(Math.abs(loopStep(30, BGM_LOOP_CROSSFADE_S) - 29.7) < 1e-9); // 30초 트랙
  assert.ok(Math.abs(loopStep(25, BGM_LOOP_CROSSFADE_S) - 24.7) < 1e-9); // nature(25초)
  assert.equal(loopStep(0.2, 0.3), 0.01); // 오버랩이 길이보다 큰 비정상 입력 → 클램프
  assert.equal(BGM_LOOP_CROSSFADE_S, 0.3); // 에셋 afade 규격과 동기
});

test("빠른 페이드는 데스크탑·모바일 모두 뜸(PORTAL_POOL_MS) 안에 0에 닿는다", () => {
  for (const base of [BGM_BASE_VOLUME, BGM_BASE_VOLUME_MOBILE]) {
    let v = base;
    let ticks = 0;
    while (v > 0 && ticks < 50) {
      v = stepToward(v, 0, fadeStepFor(true));
      ticks++;
    }
    assert.equal(v, 0, `base ${base}가 0에 수렴하지 않았다`);
    assert.ok(
      ticks * FADE_TICK_MS <= PORTAL_POOL_MS,
      `base ${base}: ${ticks * FADE_TICK_MS}ms > 뜸 ${PORTAL_POOL_MS}ms`,
    );
  }
});

test("느린 페이드는 기존 값 그대로 — 낭독 덕킹·일반 전환의 부드러움을 안 건드린다", () => {
  assert.equal(fadeStepFor(false), FADE_STEP);
});
