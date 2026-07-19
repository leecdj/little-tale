import { test } from "node:test";
import assert from "node:assert/strict";
import {
  traumaShake,
  traumaDecay,
  idleBob,
  squashStretch,
  landSquash,
  hitStopRemaining,
  isHitStopped,
  clamp,
  clamp01,
} from "./juiceMath.ts";

// ───────────────────────────── traumaShake ─────────────────────────────

test("trauma 0이면 흔들리지 않는다", () => {
  const s = traumaShake(0, 1234);
  assert.equal(s.x, 0);
  assert.equal(s.y, 0);
});

test("흔들림은 제곱 곡선이다 — 작은 충격은 작게(선형 금지)", () => {
  // trauma 0.5는 0.25배 흔들려야 한다(0.5가 아니라). 선형이면 이 테스트가 깨진다.
  const half = maxAbsShake(0.5);
  const full = maxAbsShake(1.0);
  const ratio = half / full;
  assert.ok(ratio < 0.3, `0.5 충격이 전체의 ${(ratio * 100).toFixed(0)}% — 제곱이면 ~25%여야`);
});

test("흔들림 진폭은 maxPx를 넘지 않는다", () => {
  let peak = 0;
  for (let t = 0; t < 200; t++) {
    const s = traumaShake(1, t, 16);
    peak = Math.max(peak, Math.abs(s.x), Math.abs(s.y));
  }
  assert.ok(peak <= 16.001, `진폭 ${peak} > maxPx 16`);
});

test("x축과 y축이 다른 주기로 흔들린다 — 한 방향 쏠림 방지", () => {
  // 같은 주기면 항상 x=y 비율이 고정된다. 다르면 시점마다 비율이 바뀐다.
  const ratios = [];
  for (let t = 10; t < 60; t += 10) {
    const s = traumaShake(1, t);
    if (Math.abs(s.y) > 0.01) ratios.push(s.x / s.y);
  }
  const uniq = new Set(ratios.map((r) => r.toFixed(2)));
  assert.ok(uniq.size > 1, "x/y 비율이 고정 — 두 축이 같은 주기다");
});

test("traumaDecay: 사건 순간 1, 지속 끝에 0", () => {
  assert.equal(traumaDecay(0, 400), 1);
  assert.equal(traumaDecay(400, 400), 0);
  assert.equal(traumaDecay(500, 400), 0, "지속을 넘으면 0");
  assert.equal(traumaDecay(-1, 400), 0, "음수면 0");
  assert.ok(Math.abs(traumaDecay(200, 400) - 0.5) < 1e-9, "중간은 0.5");
});

// ───────────────────────────── idleBob ─────────────────────────────

test("idleBob: 진폭 안에서 위아래로 움직인다", () => {
  let lo = Infinity;
  let hi = -Infinity;
  for (let t = 0; t < 1000; t += 20) {
    const y = idleBob(t, 3, 1000);
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  assert.ok(hi <= 3.001 && lo >= -3.001, `범위 [${lo}, ${hi}]가 ±3을 벗어남`);
  assert.ok(hi > 2.5 && lo < -2.5, "진폭을 거의 다 쓰지 않는다 — bob이 약하다");
});

test("idleBob: 한 주기 뒤 같은 값으로 돌아온다", () => {
  const a = idleBob(0, 3, 1000);
  const b = idleBob(1000, 3, 1000);
  assert.ok(Math.abs(a - b) < 1e-9, "주기성이 깨졌다");
});

test("idleBob: t=0에서 0에서 시작한다 — 튀지 않는다", () => {
  assert.ok(Math.abs(idleBob(0)) < 1e-9);
});

// ───────────────────────────── squashStretch ─────────────────────────────

test("상승 중엔 세로로 늘고 가로로 준다 (스트레치)", () => {
  const s = squashStretch(100, 100, 0.15);
  assert.ok(s.scaleY > 1, "상승인데 세로가 안 늘었다");
  assert.ok(s.scaleX < 1, "상승인데 가로가 안 줄었다");
});

test("낙하 중엔 세로로 줄고 가로로 는다 (스쿼시)", () => {
  const s = squashStretch(-100, 100, 0.15);
  assert.ok(s.scaleY < 1);
  assert.ok(s.scaleX > 1);
});

test("정지 상태(vy=0)는 변형 없음", () => {
  const s = squashStretch(0);
  assert.equal(s.scaleX, 1);
  assert.equal(s.scaleY, 1);
});

test("변형량은 maxDelta로 클램프된다 — vy가 커도 폭주 안 함", () => {
  const s = squashStretch(9999, 100, 0.15);
  assert.ok(s.scaleY <= 1.15001, `scaleY ${s.scaleY}가 상한 초과`);
  assert.ok(s.scaleX >= 0.85 - 1e-9);
});

test("스쿼시&스트레치는 대략 부피를 보존한다 — 고무공 느낌", () => {
  for (const vy of [-100, -50, 50, 100]) {
    const s = squashStretch(vy, 100, 0.15);
    const 부피 = s.scaleX * s.scaleY;
    assert.ok(Math.abs(부피 - 1) < 0.03, `vy=${vy}에서 부피 ${부피.toFixed(3)} — 1에서 벗어남`);
  }
});

// ───────────────────────────── landSquash ─────────────────────────────

test("착지 순간 최대로 납작, 지속 끝에 원상복귀", () => {
  const at0 = landSquash(0, 180, 0.18);
  assert.ok(at0.scaleY < 1, "착지 순간 안 눌렸다");
  assert.ok(at0.scaleX > 1, "착지 순간 가로로 안 퍼졌다");
  const atEnd = landSquash(180, 180, 0.18);
  assert.equal(atEnd.scaleY, 1);
  assert.equal(atEnd.scaleX, 1);
});

test("착지 전·후 범위 밖은 변형 없음", () => {
  assert.deepEqual(landSquash(-1), { scaleX: 1, scaleY: 1 });
  assert.deepEqual(landSquash(999), { scaleX: 1, scaleY: 1 });
});

// ───────────────────────────── hitStop ─────────────────────────────

test("히트스톱: 타격 순간 최대, 지속 끝에 0", () => {
  assert.equal(hitStopRemaining(0, 80), 80);
  assert.equal(hitStopRemaining(80, 80), 0);
  assert.equal(hitStopRemaining(50, 80), 30);
  assert.equal(hitStopRemaining(100, 80), 0, "지속을 넘으면 0");
});

test("isHitStopped: 지속 안에서만 참", () => {
  assert.ok(isHitStopped(0, 80));
  assert.ok(isHitStopped(79, 80));
  assert.ok(!isHitStopped(80, 80));
  assert.ok(!isHitStopped(-1, 80));
});

test("히트스톱 길이는 문헌 범위(33~100ms)를 표현할 수 있다", () => {
  // 값 자체를 강제하진 않지만, 이 범위를 인자로 받아 정상 동작하는지 확인
  for (const stop of [33, 60, 100]) {
    assert.equal(hitStopRemaining(0, stop), stop);
    assert.ok(isHitStopped(stop - 1, stop));
  }
});

// ───────────────────────────── clamp ─────────────────────────────

test("clamp / clamp01 경계", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
  assert.equal(clamp01(1.5), 1);
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(0.5), 0.5);
});

// ───────────────────────────── 헬퍼 ─────────────────────────────

function maxAbsShake(trauma: number): number {
  let peak = 0;
  for (let t = 0; t < 200; t++) {
    const s = traumaShake(trauma, t, 16);
    peak = Math.max(peak, Math.abs(s.x), Math.abs(s.y));
  }
  return peak;
}
