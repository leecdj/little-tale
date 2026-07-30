import { test } from "node:test";
import assert from "node:assert/strict";
import {
  choiceCardArt,
  firstEmoji,
  stripLeadingEmoji,
  nextImgRetryDelayMs,
  CARD_IMG_MAX_RETRIES,
} from "./choiceCardArt.ts";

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

// ── nextImgRetryDelayMs (T3 2026-07-30) ─────────────────────────────────────
// 프로덕션 실측: 카드·그림·id·서빙 전부 무결한데 모바일 순단 1회로 그림이 영구히
// 글리프로 떨어졌다(재시도 0회). 일시 실패는 재시도로 흡수하고, 소진 후에만 글리프 확정.

test("nextImgRetryDelayMs: 실패 0·1회차 → 점증 지연으로 재시도", () => {
  assert.equal(nextImgRetryDelayMs(0), 1_500);
  assert.equal(nextImgRetryDelayMs(1), 3_000);
});

test("nextImgRetryDelayMs: 최대 재시도 소진 → null (글리프 확정)", () => {
  assert.equal(nextImgRetryDelayMs(CARD_IMG_MAX_RETRIES), null);
  assert.equal(nextImgRetryDelayMs(CARD_IMG_MAX_RETRIES + 5), null);
});
