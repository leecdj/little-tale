import { test } from "node:test";
import assert from "node:assert/strict";
import {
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
