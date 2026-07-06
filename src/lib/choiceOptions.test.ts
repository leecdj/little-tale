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

// ── Task 12: id passthrough (optionId round-trip) ───────────────────────────

test("toChoiceOptions: {display,value,id}[] — id가 그대로 보존됨", () => {
  const input = [
    { display: "💎 보물 찾기!", value: "반짝이는 보물을 찾으러 가기", id: "adventure.goal.0" },
    { display: "🐰 아기 동물을 구하러 가자!", value: "길 잃은 아기 동물을 구하러 가기", id: "adventure.goal.1" },
  ];
  const result = toChoiceOptions(input);
  assert.equal(result[0].id, "adventure.goal.0");
  assert.equal(result[1].id, "adventure.goal.1");
});

test("toChoiceOptions: id 없는 {display,value}[] → id는 undefined (하위호환)", () => {
  const result = toChoiceOptions([
    { display: "A표시", value: "A값" },
    { display: "B표시", value: "B값" },
  ]);
  assert.equal(result[0].id, undefined);
  assert.equal(result[1].id, undefined);
});

test("toChoiceOptions: id가 문자열이 아니면 무시(방어) — display/value만 보존", () => {
  const result = toChoiceOptions([
    { display: "A표시", value: "A값", id: 123 },
    { display: "B표시", value: "B값", id: null },
  ]);
  assert.equal(result[0].id, undefined);
  assert.equal(result[1].id, undefined);
});

test("toChoiceOptions: string[] 경로는 id 없음 (레거시)", () => {
  const result = toChoiceOptions(["앞으로 가볼래!", "여기서 잠깐 볼래!"]);
  assert.equal(result[0].id, undefined);
  assert.equal(result[1].id, undefined);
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
