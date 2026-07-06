import { test } from "node:test";
import assert from "node:assert/strict";
import { mapCompanionResponse } from "./companionResponse.ts";

const CHOICES = [
  { display: "🪢 밧줄 던지기", value: "밧줄을 던져 끌어당기기" },
  { display: "🔦 손전등 비추기", value: "손전등으로 길을 비추기" },
];

test("mapCompanionResponse: 유효 → question은 say를 공백으로 join", () => {
  const r = mapCompanionResponse(["나 왔어.", "여긴 깜깜해.", "지은아 나 어떻게 갈까?"], CHOICES, "direction");
  assert.equal(r.question, "나 왔어. 여긴 깜깜해. 지은아 나 어떻게 갈까?");
});

test("mapCompanionResponse: 유효 → sayBubbles는 배열 그대로", () => {
  const say = ["나 왔어.", "여긴 깜깜해.", "지은아 나 어떻게 갈까?"];
  const r = mapCompanionResponse(say, CHOICES, "direction");
  assert.deepEqual(r.sayBubbles, say);
});

test("mapCompanionResponse: 유효 → hints는 choices({display,value}) 그대로", () => {
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], CHOICES, "direction");
  assert.deepEqual(r.hints, CHOICES);
});

test("mapCompanionResponse: hintType 없으면 direction 폴백", () => {
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], CHOICES, undefined);
  assert.equal(r.hintType, "direction");
});

test("mapCompanionResponse: hintType 'answer'면 유지", () => {
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], CHOICES, "answer");
  assert.equal(r.hintType, "answer");
});

test("mapCompanionResponse: say 빈배열 → 폴백(question만, hints/sayBubbles 없음)", () => {
  const r = mapCompanionResponse([], CHOICES, "direction");
  assert.equal(r.question, "");
  assert.equal(r.sayBubbles, undefined);
  assert.equal(r.hints, undefined);
  assert.equal(r.hintType, undefined);
});

test("mapCompanionResponse: say undefined → 폴백(question은 빈 문자열)", () => {
  const r = mapCompanionResponse(undefined, CHOICES, "direction");
  assert.equal(r.question, "");
  assert.equal(r.hints, undefined);
});

test("mapCompanionResponse: choices 누락 → 폴백(question 유지, hints 없음)", () => {
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], undefined, "direction");
  assert.equal(r.question, "나 왔어. 나 어떻게 할까?");
  assert.equal(r.hints, undefined);
  assert.equal(r.sayBubbles, undefined);
});

test("mapCompanionResponse: choices 1개(개수 부족) → 폴백", () => {
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], [CHOICES[0]], "direction");
  assert.equal(r.hints, undefined);
});

test("mapCompanionResponse: choices 3개 → 폴백(정확히 2개만 허용)", () => {
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], [...CHOICES, CHOICES[0]], "direction");
  assert.equal(r.hints, undefined);
});

test("mapCompanionResponse: choice.value 빈문자열 → 폴백", () => {
  const bad = [CHOICES[0], { display: "🔦 비추기", value: "  " }];
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], bad, "direction");
  assert.equal(r.hints, undefined);
});

test("mapCompanionResponse: choice.display 누락 → 폴백", () => {
  const bad = [CHOICES[0], { value: "손전등 비추기" }];
  const r = mapCompanionResponse(["나 왔어.", "나 어떻게 할까?"], bad, "direction");
  assert.equal(r.hints, undefined);
});

test("mapCompanionResponse: say 안의 빈/공백 원소는 제거 후 join", () => {
  const r = mapCompanionResponse(["나 왔어.", "  ", "나 어떻게 할까?"], CHOICES, "direction");
  assert.equal(r.question, "나 왔어. 나 어떻게 할까?");
  assert.deepEqual(r.sayBubbles, ["나 왔어.", "나 어떻게 할까?"]);
});

test("mapCompanionResponse: id 보존", () => {
  const r = mapCompanionResponse(["버블", "질문?"], [
    { display: "d1", value: "v1", id: "adventure.goal.0" }, { display: "d2", value: "v2", id: "adventure.goal.1" },
  ], "direction");
  assert.equal(r.hints?.[0].id, "adventure.goal.0");
});
