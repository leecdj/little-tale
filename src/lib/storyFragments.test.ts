import { test } from "node:test";
import assert from "node:assert/strict";
import { fragmentStates, TOTAL_FRAGMENTS } from "./storyFragments.ts";

test("fragmentStates: q1~2=1장면 진행 중", () => {
  assert.deepEqual(fragmentStates(1), ["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  assert.deepEqual(fragmentStates(2), ["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
});

test("fragmentStates: q3=1장면 완료·2장면 진행 (인터스티셜 후 조각이 박힘)", () => {
  assert.deepEqual(fragmentStates(3), ["done", "current", "upcoming", "upcoming", "upcoming"]);
});

test("fragmentStates: q10=4개 완료·5장면 진행", () => {
  assert.deepEqual(fragmentStates(10), ["done", "done", "done", "done", "current"]);
});

test("fragmentStates: 범위 밖 방어 (0, 11+)", () => {
  assert.equal(fragmentStates(0)[0], "current");
  assert.equal(fragmentStates(15).filter((s) => s === "done").length, 4);
  assert.equal(TOTAL_FRAGMENTS, 5);
});
