import test from "node:test";
import assert from "node:assert/strict";
import { summaryRecallCards } from "./summaryRecall.ts";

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
