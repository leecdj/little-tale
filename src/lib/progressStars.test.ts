import { test } from "node:test";
import assert from "node:assert/strict";
import { starStates } from "./progressStars.ts";

test("starStates: 중간 진행 → done/current/upcoming", () => {
  assert.deepEqual(starStates(3, 2), ["done", "current", "upcoming"]);
});

test("starStates: 첫 단계", () => {
  assert.deepEqual(starStates(3, 1), ["current", "upcoming", "upcoming"]);
});

test("starStates: 마지막 단계", () => {
  assert.deepEqual(starStates(3, 3), ["done", "done", "current"]);
});

test("starStates: current가 total 초과 → 클램프", () => {
  assert.deepEqual(starStates(3, 9), ["done", "done", "current"]);
});

test("starStates: current 0/음수 → 1로 클램프", () => {
  assert.deepEqual(starStates(3, 0), ["current", "upcoming", "upcoming"]);
});

test("starStates: total 0 → 빈 배열", () => {
  assert.deepEqual(starStates(0, 1), []);
});
