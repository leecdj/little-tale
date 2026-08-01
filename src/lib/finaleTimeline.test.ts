import test from "node:test";
import assert from "node:assert/strict";
import { finaleTimeline, lastPieceLandsAtMs, FINALE_PIECE_COUNT } from "./finaleTimeline.ts";

/**
 * 🔴 이 화면의 주제는 한 문장이다 — **"다섯 조각이 모여 책이 된다."**
 * 아래 불변식이 깨지면 그 문장이 화면에서 성립하지 않는다(구현 전 실제로 깨져 있었다:
 * 마지막 조각 1420ms 도착 vs 책 1150ms 탄생 — 조각이 날아오는 중에 책이 덮었다).
 */

test("🔴 책은 마지막 조각이 앉은 **뒤에** 태어난다", () => {
  const t = finaleTimeline({ reduced: false });
  assert.ok(
    t.bookDelayMs > lastPieceLandsAtMs(),
    `책 등장 ${t.bookDelayMs}ms ≤ 마지막 조각 도착 ${lastPieceLandsAtMs()}ms — 조각이 모이는 게 안 보인다`,
  );
});

test("🔴 풀스크린은 책이 태어나고 **한참 뒤에** 닫힌다(탄생을 보고 나갈 시간)", () => {
  const t = finaleTimeline({ reduced: false });
  assert.ok(
    t.totalMs - t.bookDelayMs >= 1000,
    `탄생 후 ${t.totalMs - t.bookDelayMs}ms만 남는다 — 책이 나오자마자 화면이 닫힌다`,
  );
});

test("두 번째 컨페티는 책이 태어나는 그 순간", () => {
  const t = finaleTimeline({ reduced: false });
  assert.equal(t.secondBurstMs, t.bookDelayMs);
});

test("조각 5개가 하나씩 세어질 만큼 벌어져 있다", () => {
  const t = finaleTimeline({ reduced: false });
  assert.ok(t.pieceStaggerMs >= 100, `스태거 ${t.pieceStaggerMs}ms — 너무 촘촘하면 한 덩어리로 보인다`);
  // 스태거 총합이 이동시간을 넘으면 첫 조각이 사라진 뒤 마지막이 출발해 "모임"이 끊긴다.
  assert.ok(
    (FINALE_PIECE_COUNT - 1) * t.pieceStaggerMs < t.pieceTravelMs,
    "스태거 총합이 이동시간보다 길다 — 조각들이 겹치지 않아 '모인다'로 안 읽힌다",
  );
});

test("전체 길이가 과하지 않다 — 4-8세가 기다릴 수 있는 상한", () => {
  const t = finaleTimeline({ reduced: false });
  assert.ok(t.totalMs <= 6000, `${t.totalMs}ms — 6초를 넘으면 보상이 아니라 대기가 된다`);
  assert.ok(t.totalMs >= 3000, `${t.totalMs}ms — 3초 미만이면 다시 "너무 빠르다"로 돌아간다`);
});

test("모션 감소: 이동·스태거 0, 그래도 문구 읽을 시간은 남는다", () => {
  const t = finaleTimeline({ reduced: true });
  assert.equal(t.pieceTravelMs, 0);
  assert.equal(t.pieceStaggerMs, 0);
  assert.equal(t.bookDelayMs, 0);
  assert.ok(t.totalMs >= 1500, "즉시 닫히면 무슨 일이 있었는지 알 수 없다");
  assert.ok(t.totalMs < finaleTimeline({ reduced: false }).totalMs, "축약본이 더 길면 의미가 없다");
});

test("lastPieceLandsAtMs: 스태거 × (n-1) + 이동", () => {
  assert.equal(lastPieceLandsAtMs(5, 1000, 100), 1400);
  assert.equal(lastPieceLandsAtMs(1, 1000, 100), 1000); // 1개면 스태거 없음
  assert.equal(lastPieceLandsAtMs(0, 1000, 100), 1000); // 방어: 음수 클램프
});
