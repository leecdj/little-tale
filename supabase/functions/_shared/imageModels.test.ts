/**
 * imageModels.test.ts — 이미지 모델 배정의 **조용한 실패**를 막는 가드.
 *
 * 배경: 2026-08-30 이전에는 CHARACTER_MODEL_PRIMARY · PAGE_MODEL_PRIMARY · FALLBACK_MODEL이
 * 셋 다 같은 값이었다. 폴백 배관(`generate-images:461`, `generate-character-images:351`)은
 * 멀쩡히 있었지만 **폴백이 자기 자신이라 실효가 0**이었다 — 타입도 테스트도 이걸 못 잡았고,
 * 한 모델이 죽으면 이미지 경로 전체가 같이 죽는 상태였다.
 *
 * 그리고 그 모델(gemini-2.5-flash-image)은 2026-10-02 종료 예고를 받았다.
 * 같은 일이 다시 일어나지 않게 배정 규칙 자체를 테스트로 못박는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  IMAGE_MODELS,
  CHARACTER_MODEL_PRIMARY,
  PAGE_MODEL_PRIMARY,
  FALLBACK_MODEL,
  getImageModelUrl,
} from "./imageModels.ts";

test("폴백은 Primary와 달라야 한다 — 같으면 폴백이 없는 것이다", () => {
  assert.notEqual(
    FALLBACK_MODEL,
    PAGE_MODEL_PRIMARY,
    "FALLBACK_MODEL이 PAGE_MODEL_PRIMARY와 같다 — 본편 이미지에 폴백이 없다",
  );
  assert.notEqual(
    FALLBACK_MODEL,
    CHARACTER_MODEL_PRIMARY,
    "FALLBACK_MODEL이 CHARACTER_MODEL_PRIMARY와 같다 — 초상에 폴백이 없다",
  );
});

test("종료 예고된 모델은 어디에도 배정하지 않는다", () => {
  // gemini-2.5-flash-image: 2026-10-02 shutdown. 상수는 옛 로그 대조용으로 남기되 배정 금지.
  for (const [name, assigned] of [
    ["CHARACTER_MODEL_PRIMARY", CHARACTER_MODEL_PRIMARY],
    ["PAGE_MODEL_PRIMARY", PAGE_MODEL_PRIMARY],
    ["FALLBACK_MODEL", FALLBACK_MODEL],
  ] as const) {
    assert.notEqual(assigned, IMAGE_MODELS.BANANA, `${name}에 종료 예고 모델이 배정됐다`);
  }
});

test("배정된 모델은 전부 IMAGE_MODELS에 정의된 값이다", () => {
  const known = new Set<string>(Object.values(IMAGE_MODELS));
  for (const m of [CHARACTER_MODEL_PRIMARY, PAGE_MODEL_PRIMARY, FALLBACK_MODEL]) {
    assert.ok(known.has(m), `정의되지 않은 모델명이 배정됐다: ${m}`);
  }
});

test("endpoint URL은 v1beta generateContent 형식이다", () => {
  assert.equal(
    getImageModelUrl(PAGE_MODEL_PRIMARY),
    `https://generativelanguage.googleapis.com/v1beta/models/${PAGE_MODEL_PRIMARY}:generateContent`,
  );
});
