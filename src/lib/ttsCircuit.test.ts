import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isTtsCircuitOpen,
  recordTtsFailure,
  recordTtsSuccess,
  resetTtsCircuit,
} from "./ttsCircuit.ts";

// 2026-07-11 Typecast 403 UNUSUAL_ACTIVITY_DETECTED 인시던트 재발 방지:
// 차단된 계정을 세션 내내 계속 두드리지 않는다 (텍스트 폴백은 기존 유지).

test("초기 상태: 닫힘 (TTS 시도 허용)", () => {
  resetTtsCircuit();
  assert.equal(isTtsCircuitOpen(), false);
});

test("단발 실패(500) 1회로는 열리지 않음 — transient 허용", () => {
  resetTtsCircuit();
  recordTtsFailure(500);
  assert.equal(isTtsCircuitOpen(), false);
});

test("연속 실패 2회 → 열림 (세션 내 추가 시도 중단)", () => {
  resetTtsCircuit();
  recordTtsFailure(500);
  recordTtsFailure(500);
  assert.equal(isTtsCircuitOpen(), true);
});

test("429는 즉시 열림 — rate limit은 더 두드리면 악화", () => {
  resetTtsCircuit();
  recordTtsFailure(429);
  assert.equal(isTtsCircuitOpen(), true);
});

test("성공이 연속 실패 카운터를 리셋 — 실패·성공·실패는 안 열림", () => {
  resetTtsCircuit();
  recordTtsFailure(500);
  recordTtsSuccess();
  recordTtsFailure(500);
  assert.equal(isTtsCircuitOpen(), false);
});

test("한 번 열리면 성공 기록으로도 안 닫힘 (세션 고정 — 새로고침으로만 리셋)", () => {
  resetTtsCircuit();
  recordTtsFailure(429);
  recordTtsSuccess();
  assert.equal(isTtsCircuitOpen(), true);
});

test("네트워크 예외(status 0)도 실패로 집계", () => {
  resetTtsCircuit();
  recordTtsFailure(0);
  recordTtsFailure(0);
  assert.equal(isTtsCircuitOpen(), true);
});
