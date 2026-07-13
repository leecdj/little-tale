import { test } from "node:test";
import assert from "node:assert/strict";
import {
  shouldAdvance,
  createBubbleGate,
  decideBubbleMode,
  remainingMinDisplayMs,
  textOnlyDisplayMs,
} from "./bubbleScheduler.ts";
import type { BubbleSignal } from "./bubbleScheduler.ts";

// ── shouldAdvance (순수) ─────────────────────────────────────────────────────

test("shouldAdvance: audioEnded 단독 → true", () => {
  const sigs = new Set<BubbleSignal>(["audioEnded"]);
  assert.ok(shouldAdvance(sigs));
});

test("shouldAdvance: timerFired 단독 → true (오디오 없이도 진행)", () => {
  const sigs = new Set<BubbleSignal>(["timerFired"]);
  assert.ok(shouldAdvance(sigs));
});

test("shouldAdvance: audioErrored 단독 → true (오류도 진행)", () => {
  const sigs = new Set<BubbleSignal>(["audioErrored"]);
  assert.ok(shouldAdvance(sigs));
});

test("shouldAdvance: 빈 집합 → false (아직 아무 신호 없음)", () => {
  const sigs = new Set<BubbleSignal>();
  assert.ok(!shouldAdvance(sigs));
});

test("shouldAdvance: 여러 신호 → true", () => {
  const sigs = new Set<BubbleSignal>(["audioEnded", "timerFired"]);
  assert.ok(shouldAdvance(sigs));
});

// ── createBubbleGate ─────────────────────────────────────────────────────────

test("createBubbleGate: audioEnded → onAdvance 1회 호출", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioEnded");
  assert.equal(calls, 1);
});

test("createBubbleGate: timerFired → onAdvance 호출 (오디오 꺼짐 폴백)", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("timerFired");
  assert.equal(calls, 1);
});

test("createBubbleGate: audioErrored → onAdvance 호출 (실패해도 체인 진행)", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioErrored");
  assert.equal(calls, 1);
});

test("createBubbleGate: 이중 신호 → onAdvance 1회만 (idempotent)", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioEnded");
  gate.receive("timerFired"); // 이미 진행했으므로 무시
  assert.equal(calls, 1);
});

test("createBubbleGate: audioEnded 먼저, timerFired 나중 → 1회만", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("audioEnded");
  gate.receive("audioEnded"); // 중복 무시
  gate.receive("timerFired");
  assert.equal(calls, 1);
});

test("createBubbleGate: timerFired 먼저 → audioEnded 나중 → 1회만", () => {
  let calls = 0;
  const gate = createBubbleGate(() => { calls++; });
  gate.receive("timerFired");
  gate.receive("audioEnded"); // 이미 진행했으므로 무시
  assert.equal(calls, 1);
});

// ── 체인 시뮬레이션 ─────────────────────────────────────────────────────────

test("체인: 3개 버블, 타이머만으로 완주 (오디오 없이도)", () => {
  // 시나리오: isAudioUnlocked()=false → 모든 버블이 타이머로 진행
  const order: number[] = [];
  let doneCount = 0;

  function makeGate(idx: number, onAllDone: () => void) {
    let next: (() => void) | null = null;
    const gate = createBubbleGate(() => {
      order.push(idx);
      if (next) next();
    });
    return { gate, setNext: (fn: () => void) => { next = fn; } };
  }

  const gates = [0, 1, 2].map((i) =>
    makeGate(i, () => { doneCount++; })
  );

  // 체인 연결: gate[i] 완료 → gate[i+1] 시작
  gates[0].setNext(() => gates[1].gate.receive("timerFired"));
  gates[1].setNext(() => gates[2].gate.receive("timerFired"));
  gates[2].setNext(() => { doneCount++; }); // 마지막 = onAllDone

  // 시작
  gates[0].gate.receive("timerFired");

  assert.deepEqual(order, [0, 1, 2]); // 순차 완주
  assert.equal(doneCount, 1);          // onAllDone 1회
});

test("체인: 2번째 버블 오디오 오류 → 타이머 폴백으로 체인 계속", () => {
  const completed: number[] = [];

  const gate0 = createBubbleGate(() => {
    completed.push(0);
    // gate1은 audioErrored로 진행
    gate1.receive("audioErrored");
  });
  const gate1 = createBubbleGate(() => {
    completed.push(1);
  });

  gate0.receive("audioEnded");

  assert.deepEqual(completed, [0, 1]);
});

test("체인: 마지막 버블 종료 → onAllDone 정확히 1회", () => {
  let doneCalls = 0;
  const onAllDone = () => { doneCalls++; };

  // 버블 2개 체인
  const gate1 = createBubbleGate(() => {
    gate2.receive("audioEnded");
  });
  const gate2 = createBubbleGate(() => {
    onAllDone();
  });

  gate1.receive("audioEnded");
  // 중복 신호 — onAllDone은 1회여야 함
  gate2.receive("timerFired");

  assert.equal(doneCalls, 1);
});

// ── decideBubbleMode ────────────────────────────────────────────────────────

test("decideBubbleMode: enabled+unlocked+url 전부 참 → audio", () => {
  assert.equal(decideBubbleMode({ enabled: true, unlocked: true, audioUrlReady: true }), "audio");
});

test("decideBubbleMode: 하나라도 거짓 → textOnly (읽어주기 OFF/미언락/합성실패 모두 텍스트 진행)", () => {
  assert.equal(decideBubbleMode({ enabled: false, unlocked: true, audioUrlReady: true }), "textOnly");
  assert.equal(decideBubbleMode({ enabled: true, unlocked: false, audioUrlReady: true }), "textOnly");
  assert.equal(decideBubbleMode({ enabled: true, unlocked: true, audioUrlReady: false }), "textOnly");
});

// ── remainingMinDisplayMs ──────────────────────────────────────────────────

test("remainingMinDisplayMs: 최소 노출 보장 — 경과 0→1500, 700→800, 2000→0", () => {
  assert.equal(remainingMinDisplayMs(0), 1500);
  assert.equal(remainingMinDisplayMs(700), 800);
  assert.equal(remainingMinDisplayMs(2000), 0);
});

// ── textOnlyDisplayMs (2026-07-13, ④ 버블 통합 companion 픽스) ─────────────

test("textOnlyDisplayMs: 짧은 버블은 기존 최소 1500ms 그대로", () => {
  assert.equal(textOnlyDisplayMs("우리 어떻게 출발할까?"), 1500);
});

test("textOnlyDisplayMs: 긴 버블은 글자수 비례로 늘어남", () => {
  const long = "안녕 지호! 나는 토토야! 여긴 숲속 산책길이야. 새들이 짹짹, 나뭇잎이 사락사락 노래해!";
  assert.equal(textOnlyDisplayMs(long), Math.min(5000, long.length * 90));
});

test("textOnlyDisplayMs: 아주 긴 버블도 5000ms 상한", () => {
  const veryLong = "가".repeat(200);
  assert.equal(textOnlyDisplayMs(veryLong), 5000);
});
