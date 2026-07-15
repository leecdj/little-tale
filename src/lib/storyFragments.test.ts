import { test } from "node:test";
import assert from "node:assert/strict";
import { fragmentStates, fragmentTargetIndex, TOTAL_FRAGMENTS } from "./storyFragments.ts";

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

test("fragmentTargetIndex: 완성 장면(1~5) → 방금 채워진 조각의 0-기반 슬롯 인덱스 + 클램프", () => {
  // fly-to 조각이 '박히는' 대상 슬롯 = 방금 완성한 장면의 조각 (sceneIndex-1).
  assert.equal(fragmentTargetIndex(1), 0);
  assert.equal(fragmentTargetIndex(2), 1);
  assert.equal(fragmentTargetIndex(5), 4);
  assert.equal(fragmentTargetIndex(0), 0); // 하한 클램프
  assert.equal(fragmentTargetIndex(9), 4); // 상한 클램프 (조각 5개 밖 방어)
});
