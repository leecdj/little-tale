import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceCardArt, firstEmoji, stripLeadingEmoji } from "./choiceCardArt.ts";

// ── firstEmoji ──────────────────────────────────────────────────────────────

test("firstEmoji: 이모지 선두 display → 그 이모지", () => {
  assert.equal(firstEmoji("🥾 신발 끈 꽉 묶고 출발!"), "🥾");
  assert.equal(firstEmoji("📣 야호~ 하고 외치고 출발!"), "📣");
});

test("firstEmoji: 이모지 없음/빈 문자열 → null", () => {
  assert.equal(firstEmoji("앞으로 가볼래!"), null);
  assert.equal(firstEmoji(""), null);
});

test("firstEmoji: 변형 선택자(FE0F) 붙은 이모지도 통째로", () => {
  assert.equal(firstEmoji("⭐️ 반짝 조약돌"), "⭐️");
});

// ── stripLeadingEmoji ───────────────────────────────────────────────────────

test("stripLeadingEmoji: 선두 이모지+공백 제거", () => {
  assert.equal(stripLeadingEmoji("🥾 신발 끈 꽉 묶고 출발!"), "신발 끈 꽉 묶고 출발!");
});

test("stripLeadingEmoji: 이모지 없으면 원문 유지", () => {
  assert.equal(stripLeadingEmoji("앞으로 가볼래!"), "앞으로 가볼래!");
});

// ── choiceCardArt ───────────────────────────────────────────────────────────

test("choiceCardArt: id 있으면 image kind + webp 경로", () => {
  assert.deepEqual(choiceCardArt({ id: "adventure.goal.0" }), {
    kind: "image",
    src: "/assets/choice-cards/adventure.goal.0.webp",
  });
});

test("choiceCardArt: id 없으면 glyph 폴백 (레거시 string[] 경로) — 절대 깨지지 않음", () => {
  assert.deepEqual(choiceCardArt({}), { kind: "glyph" });
  assert.deepEqual(choiceCardArt({ id: "" }), { kind: "glyph" });
});
