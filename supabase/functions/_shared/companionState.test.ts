import { test } from "node:test";
import assert from "node:assert";
import { deriveCompanionState, renderCompanionState } from "./companionState.ts";

test("작전/아이템/동료 분류", () => {
  const s = deriveCompanionState([
    { question: "q", answer: "무지개 작전이야" },
    { question: "q", answer: "빛나는 열쇠를 얻었어" },
    { question: "q", answer: "용이랑 친구가 됐어" },
  ]);
  assert.ok(s.operations.some((x) => x.includes("무지개")));
  assert.ok(s.items.some((x) => x.includes("열쇠")));
  assert.ok(s.allies.some((x) => x.includes("용")));
});

test("중복 답변 dedupe (재실행/더블탭 무해)", () => {
  const a = [{ question: "q", answer: "무지개 작전" }, { question: "q", answer: "무지개 작전" }];
  const s = deriveCompanionState(a);
  assert.equal(s.operations.length, 1);
});

test("멱등: 같은 입력 N번 → 동일", () => {
  const a = [{ question: "q", answer: "빛나는 열쇠" }];
  assert.deepEqual(deriveCompanionState(a), deriveCompanionState(a));
});

test("원본 불변 + 빈 입력 안전", () => {
  const a = [{ question: "q", answer: "용 친구" }];
  const copy = JSON.parse(JSON.stringify(a));
  deriveCompanionState(a);
  assert.deepEqual(a, copy);
  assert.deepEqual(deriveCompanionState([]), { operations: [], items: [], allies: [] });
});

test("render: 있으면 '지금까지' 헤더, 없으면 빈 문자열", () => {
  assert.equal(renderCompanionState({ operations: [], items: [], allies: [] }), "");
  const r = renderCompanionState({ operations: ["무지개 작전"], items: ["열쇠"], allies: [] });
  assert.ok(r.includes("지금까지") && r.includes("무지개 작전") && r.includes("열쇠"));
});
