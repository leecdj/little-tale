import test from "node:test";
import assert from "node:assert/strict";
import {
  summaryRecallCards,
  recallGateHoldMs,
  CARD_CYCLE_MS,
  RECALL_GATE_MAX_CARDS,
} from "./summaryRecall.ts";

test("summaryRecallCards: hintCard 달린 사용자 메시지만 순서대로 추출", () => {
  const cards = summaryRecallCards([
    { isAI: true, text: "무엇을 찾으러 갈까?" },
    { isAI: false, text: "반짝이는 보물", hintCard: { id: "adventure.goal.0" } },
    { isAI: true, text: "누가 함께 갈까?" },
    { isAI: false, text: "아기 여우", hintCard: { id: "adventure.helper.1" } },
  ]);
  assert.deepEqual(cards, [
    { id: "adventure.goal.0", label: "반짝이는 보물" },
    { id: "adventure.helper.1", label: "아기 여우" },
  ]);
});

test("summaryRecallCards: 타이핑 답변(hintCard 없음)은 제외", () => {
  const cards = summaryRecallCards([
    { isAI: false, text: "직접 쓴 답변" },
    { isAI: false, text: "카드 답변", hintCard: { id: "magic.goal.2" } },
  ]);
  assert.deepEqual(cards, [{ id: "magic.goal.2", label: "카드 답변" }]);
});

test("summaryRecallCards: id 없는 hintCard는 라벨만 유지(글리프 폴백 경로)", () => {
  const cards = summaryRecallCards([{ isAI: false, text: "옛 카드", hintCard: {} }]);
  assert.deepEqual(cards, [{ label: "옛 카드" }]);
});

test("summaryRecallCards: block 메시지·빈 라벨은 제외", () => {
  const cards = summaryRecallCards([
    { isAI: false, text: "티저", hintCard: { id: "x" }, block: "preview-offer" },
    { isAI: false, text: "   ", hintCard: { id: "adventure.goal.1" } },
  ]);
  assert.deepEqual(cards, []);
});

test("summaryRecallCards: AI 메시지는 hintCard가 있어도 제외(방어)", () => {
  const cards = summaryRecallCards([
    { isAI: true, text: "질문", hintCard: { id: "adventure.goal.0" } },
  ]);
  assert.deepEqual(cards, []);
});

test("summaryRecallCards: 빈 로그 → 빈 배열 (호출부는 점 3개 유지)", () => {
  assert.deepEqual(summaryRecallCards([]), []);
});

test("summaryRecallCards: 팔레트 display 원문의 선두 이모지는 strip — 챗 렌더(ChatBubble)와 동일 문구", () => {
  const cards = summaryRecallCards([
    { isAI: false, text: "💎 반짝이는 보물을 찾자!", hintCard: { id: "adventure.goal.0" } },
    { isAI: false, text: "🗺️ 조각을 자세히 보자!", hintCard: { id: "adventure.explore.2.a" } },
  ]);
  assert.deepEqual(cards, [
    { id: "adventure.goal.0", label: "반짝이는 보물을 찾자!" },
    { id: "adventure.explore.2.a", label: "조각을 자세히 보자!" },
  ]);
});

test("summaryRecallCards: 이모지만 있는 라벨은 strip 후 비므로 제외", () => {
  assert.deepEqual(summaryRecallCards([{ isAI: false, text: "💎", hintCard: { id: "x.y.0" } }]), []);
});

// ── [2026-08-01] 제목 팝업 게이트: 회상 한 바퀴 ────────────────────────────────
// 🔴 지키는 것: 이 값은 **지연**이지 차단이 아니다. 0을 돌려주는 경로에서 호출부가
//    게이트를 즉시 열지 않으면 제목 팝업이 안 떠서 여정이 통째로 막힌다.

test("recallGateHoldMs: 카드 0장 → 0 (회상 대신 점 3개 — 기다릴 연출이 없다)", () => {
  assert.equal(recallGateHoldMs({ cardCount: 0, reduced: false }), 0);
});

test("recallGateHoldMs: 모션 감소 → 0 (정적 썸네일 줄 — 기다려도 안 변한다)", () => {
  assert.equal(recallGateHoldMs({ cardCount: 5, reduced: true }), 0);
});

test("recallGateHoldMs: 장수 × 주기", () => {
  assert.equal(recallGateHoldMs({ cardCount: 1, reduced: false }), CARD_CYCLE_MS);
  assert.equal(recallGateHoldMs({ cardCount: 2, reduced: false }), 2 * CARD_CYCLE_MS);
});

test("recallGateHoldMs: 상한 — 조각이 많아도 RECALL_GATE_MAX_CARDS바퀴까지만", () => {
  const cap = RECALL_GATE_MAX_CARDS * CARD_CYCLE_MS;
  assert.equal(recallGateHoldMs({ cardCount: RECALL_GATE_MAX_CARDS, reduced: false }), cap);
  assert.equal(recallGateHoldMs({ cardCount: 10, reduced: false }), cap);
  // 4-8세가 아무 할 일 없이 기다리는 시간이다 — 상한이 풀리면 이탈 구간이 된다.
  assert.ok(cap <= 8000, `게이트 상한이 ${cap}ms — 8초를 넘으면 대기가 연출이 아니라 벽이 된다`);
});

test("recallGateHoldMs: 음수 장수 방어(계산 실수) → 0", () => {
  assert.equal(recallGateHoldMs({ cardCount: -3, reduced: false }), 0);
});
