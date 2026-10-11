import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acquireTtsAttempt,
  isTtsCircuitOpen,
  recordTtsFailure,
  recordTtsSuccess,
  recordTtsTurnRateLimited,
  resetTtsCircuit,
  TTS_RETRY_COOLDOWN_MS,
  TTS_RATE_LIMIT_COOLDOWN_MS,
  TTS_PROBE_TIMEOUT_MS,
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

test("스트래글러 성공(프로브 아님)은 열린 회로를 닫지 않음 — 열리기 전 발사된 요청의 뒤늦은 200", () => {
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

// ── half-open 복구 (T1 2026-07-30): 영구 무음 제거 — 쿨다운 후 프로브 1건으로 회복 기회 ──
// 모바일 일시 실패 2회로 세션 전체가 새로고침까지 무음이 되던 문제(RC1)의 수정.
// 버스트 방지 의도(2026-07-11 Typecast 403)는 유지: 쿨다운 동안 차단 + 한 번에 프로브 1건만.
// 프로브에는 신원 토큰이 있다 — stale 요청의 결과 오귀속 방지(검수 지적, 아래 회귀 테스트).

test("닫힌 회로: acquire는 항상 허용, 토큰은 0(비프로브)", () => {
  resetTtsCircuit();
  const a = acquireTtsAttempt(0);
  assert.equal(a.allowed, true);
  assert.equal(a.token, 0);
});

test("half-open: 일반 실패로 열린 뒤 60s 쿨다운 경과 → 프로브 1건만 허용", () => {
  resetTtsCircuit();
  recordTtsFailure(500, 1_000);
  recordTtsFailure(500, 2_000);
  assert.equal(acquireTtsAttempt(2_001).allowed, false, "쿨다운 전엔 차단");
  const probe = acquireTtsAttempt(2_000 + TTS_RETRY_COOLDOWN_MS);
  assert.equal(probe.allowed, true, "쿨다운 경과 → 프로브 허용");
  assert.notEqual(probe.token, 0, "프로브는 신원 토큰을 받는다");
  assert.equal(acquireTtsAttempt(2_001 + TTS_RETRY_COOLDOWN_MS).allowed, false, "프로브 진행 중 — 추가 시도 차단");
});

test("프로브 성공(같은 토큰) → 회로 닫힘 (세션 내 복구)", () => {
  resetTtsCircuit();
  recordTtsFailure(500, 0);
  recordTtsFailure(500, 0);
  const probe = acquireTtsAttempt(TTS_RETRY_COOLDOWN_MS);
  assert.equal(probe.allowed, true);
  recordTtsSuccess(probe.token);
  assert.equal(isTtsCircuitOpen(TTS_RETRY_COOLDOWN_MS + 1), false, "프로브 성공 = 닫힘");
  assert.equal(acquireTtsAttempt(TTS_RETRY_COOLDOWN_MS + 2).token, 0, "닫힌 뒤 시도는 비프로브");
});

test("프로브 실패(같은 토큰) → 재개방 + 쿨다운 재시작", () => {
  resetTtsCircuit();
  recordTtsFailure(500, 0);
  recordTtsFailure(500, 0);
  const probeAt = TTS_RETRY_COOLDOWN_MS;
  const probe = acquireTtsAttempt(probeAt);
  assert.equal(probe.allowed, true);
  recordTtsFailure(500, probeAt + 2_000, probe.token); // 프로브 실패 — 1회지만 즉시 재개방
  assert.equal(acquireTtsAttempt(probeAt + 2_001).allowed, false);
  assert.equal(acquireTtsAttempt(probeAt + 2_000 + TTS_RETRY_COOLDOWN_MS - 1).allowed, false, "새 쿨다운 전");
  assert.equal(acquireTtsAttempt(probeAt + 2_000 + TTS_RETRY_COOLDOWN_MS).allowed, true, "새 쿨다운 후 재프로브");
});

test("429는 쿨다운 5분 — rate limit 창(10분)을 더 두드리지 않음", () => {
  resetTtsCircuit();
  recordTtsFailure(429, 0);
  assert.equal(acquireTtsAttempt(TTS_RETRY_COOLDOWN_MS).allowed, false, "일반 쿨다운(60s)으론 부족");
  assert.equal(acquireTtsAttempt(TTS_RATE_LIMIT_COOLDOWN_MS).allowed, true, "5분 후 프로브 허용");
});

test("프로브 응답 유실(언마운트 등) → 만료 후 다음 프로브 재허용 — 영구 고착 방지", () => {
  resetTtsCircuit();
  recordTtsFailure(429, 0);
  const lost = acquireTtsAttempt(TTS_RATE_LIMIT_COOLDOWN_MS); // 응답은 영영 안 옴
  assert.equal(lost.allowed, true);
  assert.equal(acquireTtsAttempt(TTS_RATE_LIMIT_COOLDOWN_MS + 1).allowed, false, "프로브 진행 중");
  const next = acquireTtsAttempt(TTS_RATE_LIMIT_COOLDOWN_MS + TTS_PROBE_TIMEOUT_MS);
  assert.equal(next.allowed, true, "만료 → 재프로브 허용");
  assert.notEqual(next.token, lost.token, "유실된 프로브와 다른 신원");
});

// ── [회귀 · 검수 FAIL 재현] 프로브 신원 오귀속 방지 ──
// AbortController 없는 stale fetch(탭-스킵·턴 전환으로 버려진 요청)가 프로브 대기 창 안에서
// settle되어도 프로브 자격을 훔치지 못해야 한다. 신원 없는 전역 boolean이던 시절엔
// 아래 시퀀스에서 진짜 프로브의 성공이 무시돼 회로가 계속 열려 있었다(무음 지속 재발).

test("[회귀] stale 실패가 프로브 신원을 못 훔친다 — 진짜 프로브 성공이 회로를 닫음", () => {
  resetTtsCircuit();
  recordTtsFailure(500, 0);
  recordTtsFailure(500, 1_000); // 회로 open
  const probe = acquireTtsAttempt(TTS_RETRY_COOLDOWN_MS + 1_000); // 진짜 프로브 발사
  assert.equal(probe.allowed, true);
  recordTtsFailure(500, TTS_RETRY_COOLDOWN_MS + 1_500); // 무관한 stale 실패 (토큰 없음)
  recordTtsSuccess(probe.token); // 진짜 프로브 성공
  assert.equal(isTtsCircuitOpen(TTS_RETRY_COOLDOWN_MS + 1_501), false, "회로 닫힘 — 복구 신호 유실 없음");
});

test("[회귀] 프로브 진행 중 stale 성공(토큰 없음)은 회로를 못 닫는다 — 프로브 결과만 유효", () => {
  resetTtsCircuit();
  recordTtsFailure(429, 0);
  const probe = acquireTtsAttempt(TTS_RATE_LIMIT_COOLDOWN_MS);
  assert.equal(probe.allowed, true);
  recordTtsSuccess(); // 회로 열리기 전 발사됐던 요청의 뒤늦은 200 (캐시 히트 등)
  assert.equal(isTtsCircuitOpen(TTS_RATE_LIMIT_COOLDOWN_MS + 1), true, "프로브 결과 대기 중 — 안 닫힘");
  recordTtsFailure(500, TTS_RATE_LIMIT_COOLDOWN_MS + 2_000, probe.token); // 프로브 실패
  assert.equal(acquireTtsAttempt(TTS_RATE_LIMIT_COOLDOWN_MS + 2_001).allowed, false, "재개방 + 새 쿨다운");
});

test("[회귀] 열린 회로의 쿨다운을 stale 일반 실패가 못 미룬다 — 다음 프로브 시점 보존", () => {
  resetTtsCircuit();
  recordTtsFailure(500, 0);
  recordTtsFailure(500, 0); // open, 쿨다운 = 60s
  recordTtsFailure(500, 30_000); // stale 실패 — 쿨다운을 30s+60s로 밀면 안 됨
  assert.equal(acquireTtsAttempt(TTS_RETRY_COOLDOWN_MS).allowed, true, "원래 시점에 프로브 허용");
});

// [챗 무음 2026-10-11] 턴 경로의 429 는 «합성 한 건이 한도에 걸렸다»일 뿐 — 히트 조회까지 5분 막으면
// 씨딩된 턴이 줄줄이 무음이 된다(힌트 카드 콜드 합성이 본 대화를 끄던 모양).
test("턴 429 는 회로를 열지 않는다 — 다음 턴(캐시 히트) 요청은 그대로 나간다", () => {
  resetTtsCircuit();
  const a = acquireTtsAttempt(0);
  recordTtsTurnRateLimited(a.token);
  recordTtsTurnRateLimited(0);
  assert.equal(isTtsCircuitOpen(0), false);
  assert.equal(acquireTtsAttempt(0).allowed, true);
});

test("열린 회로의 프로브가 턴 429 를 받으면 닫는다 — 서버는 살아 있다", () => {
  resetTtsCircuit();
  recordTtsFailure(500, 0);
  recordTtsFailure(500, 0);
  assert.equal(isTtsCircuitOpen(1), true);
  const probe = acquireTtsAttempt(TTS_RETRY_COOLDOWN_MS + 1);
  assert.ok(probe.token > 0);
  recordTtsTurnRateLimited(probe.token);
  assert.equal(isTtsCircuitOpen(TTS_RETRY_COOLDOWN_MS + 2), false);
});
