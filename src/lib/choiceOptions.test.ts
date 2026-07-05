import { test } from "node:test";
import assert from "node:assert/strict";
import { toChoiceOptions, DEFAULT_CHOICE_OPTIONS } from "./choiceOptions.ts";

// ── string[] 정규화 ──────────────────────────────────────────────────────────

test("toChoiceOptions: string[] → display===value, emoji 없음", () => {
  const result = toChoiceOptions(["앞으로 가볼래!", "여기서 잠깐 볼래!"]);
  assert.deepEqual(result, [
    { display: "앞으로 가볼래!", value: "앞으로 가볼래!" },
    { display: "여기서 잠깐 볼래!", value: "여기서 잠깐 볼래!" },
  ]);
});

test("toChoiceOptions: string[] — 각 value에 이모지 없음 (display===value)", () => {
  const result = toChoiceOptions(["🌟 별 찾기", "🏡 집 가기"]);
  // string[] 경로는 display===value (백엔드가 이미 분리 안 했음)
  assert.equal(result[0].display, result[0].value);
  assert.equal(result[1].display, result[1].value);
});

// ── {display,value}[] passthrough ───────────────────────────────────────────

test("toChoiceOptions: {display,value}[] passthrough", () => {
  const input = [
    { display: "🪢 밧줄 던져 끌기", value: "밧줄을 던져 끌어당기기" },
    { display: "🔦 손전등으로 놀래키기", value: "손전등 불빛으로 놀래키기" },
  ];
  const result = toChoiceOptions(input);
  assert.deepEqual(result, input);
});

test("toChoiceOptions: display와 value가 다를 수 있음 (이모지/이모지 없음 분리)", () => {
  const result = toChoiceOptions([
    { display: "🪢 밧줄 던져 끌기", value: "밧줄을 던져 끌어당기기" },
    { display: "🐻 곰을 달래기", value: "곰을 부드럽게 달래기" },
  ]);
  assert.notEqual(result[0].display, result[0].value);
});

// ── 불량 항목 필터 + fallback ────────────────────────────────────────────────

test("toChoiceOptions: 빈 배열 → DEFAULT 폴백", () => {
  const result = toChoiceOptions([]);
  assert.deepEqual(result, DEFAULT_CHOICE_OPTIONS);
});

test("toChoiceOptions: undefined/null → DEFAULT 폴백", () => {
  assert.deepEqual(toChoiceOptions(undefined), DEFAULT_CHOICE_OPTIONS);
  assert.deepEqual(toChoiceOptions(null), DEFAULT_CHOICE_OPTIONS);
});

test("toChoiceOptions: 불량 문자열(``` 코드블록) 필터 → 유효 2개 미달 → DEFAULT 폴백", () => {
  const result = toChoiceOptions(["```json", "```"]);
  assert.deepEqual(result, DEFAULT_CHOICE_OPTIONS);
});

test("toChoiceOptions: 불량 value 필터 → 유효 1개 → DEFAULT 폴백", () => {
  // value가 불량이면 필터됨
  const result = toChoiceOptions([
    { display: "A", value: "```" },
    { display: "B", value: "좋은 선택" },
  ]);
  assert.deepEqual(result, DEFAULT_CHOICE_OPTIONS); // 1개만 유효 → fallback
});

test("toChoiceOptions: 유효 2개 이상이면 첫 2개만", () => {
  const result = toChoiceOptions(["가", "나", "다"]);
  assert.equal(result.length, 2);
  assert.equal(result[0].value, "가");
  assert.equal(result[1].value, "나");
});

test("toChoiceOptions: {display,value}[] 유효 2개 이상이면 첫 2개만", () => {
  const result = toChoiceOptions([
    { display: "A표시", value: "A값" },
    { display: "B표시", value: "B값" },
    { display: "C표시", value: "C값" },
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].value, "A값");
  assert.equal(result[1].value, "B값");
});

// ── DEFAULT_CHOICE_OPTIONS 구조 확인 ─────────────────────────────────────────

test("DEFAULT_CHOICE_OPTIONS: 2개, display===value", () => {
  assert.equal(DEFAULT_CHOICE_OPTIONS.length, 2);
  assert.equal(DEFAULT_CHOICE_OPTIONS[0].display, DEFAULT_CHOICE_OPTIONS[0].value);
  assert.equal(DEFAULT_CHOICE_OPTIONS[1].display, DEFAULT_CHOICE_OPTIONS[1].value);
});
