import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignPageRoles,
  INCITING_PAGE,
  DARKEST_PAGE,
  CLIMAX_PAGE,
  CIRCLE_BACK_PAGE,
  climaxRange,
} from "./storyStructure.ts";

test("아크 앵커 상수 (단일 소스)", () => {
  assert.equal(INCITING_PAGE, 4);
  assert.equal(DARKEST_PAGE, 12);
  assert.equal(CLIMAX_PAGE, 15);
  assert.equal(CIRCLE_BACK_PAGE, 19);
});
test("climaxRange: 새싹 [14,16], 튼튼 [15,15]", () => {
  assert.deepEqual(climaxRange("sprout"), [14, 16]);
  assert.deepEqual(climaxRange("strong"), [15, 15]);
});
test("앵커 순서 정합: inciting < darkest < climax < circleback", () => {
  assert.ok(INCITING_PAGE < DARKEST_PAGE);
  assert.ok(DARKEST_PAGE < CLIMAX_PAGE);
  assert.ok(CLIMAX_PAGE < CIRCLE_BACK_PAGE);
});

test("assignPageRoles(20): 앵커 정확 배치 + climax 정확히 1개", () => {
  const roles = assignPageRoles(20);
  assert.equal(roles.length, 20);
  assert.equal(roles[CLIMAX_PAGE - 1], "climax");
  assert.equal(roles[DARKEST_PAGE - 1], "darkest");
  assert.equal(roles[INCITING_PAGE - 1], "inciting");
  assert.equal(roles[19], "coda");
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[0], "exposition");
});

test("assignPageRoles: 임의 길이도 climax 1개 + coda 끝", () => {
  const roles = assignPageRoles(12);
  assert.equal(roles.length, 12);
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[11], "coda");
});
