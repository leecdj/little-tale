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

test("아크 앵커 상수 (단일 소스 — 15장, 감사 P0)", () => {
  assert.equal(INCITING_PAGE, 4);
  assert.equal(DARKEST_PAGE, 9);
  assert.equal(CLIMAX_PAGE, 11);
  assert.equal(CIRCLE_BACK_PAGE, 13);
});
test("climaxRange: 새싹 [10,12], 튼튼 [11,11]", () => {
  assert.deepEqual(climaxRange("sprout"), [10, 12]);
  assert.deepEqual(climaxRange("strong"), [11, 11]);
});
test("앵커 순서 정합: inciting < darkest < climax < circleback", () => {
  assert.ok(INCITING_PAGE < DARKEST_PAGE);
  assert.ok(DARKEST_PAGE < CLIMAX_PAGE);
  assert.ok(CLIMAX_PAGE < CIRCLE_BACK_PAGE);
});

test("assignPageRoles(15): 앵커 정확 배치 + climax 정확히 1개", () => {
  const roles = assignPageRoles(15);
  assert.equal(roles.length, 15);
  assert.equal(roles[CLIMAX_PAGE - 1], "climax");
  assert.equal(roles[DARKEST_PAGE - 1], "darkest");
  assert.equal(roles[INCITING_PAGE - 1], "inciting");
  assert.equal(roles[14], "coda");
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[0], "exposition");
});

// [감사 P0 재발 방지] 배정된 climax가 검증 허용범위 안 — 어긋나면 STORY_GEN_V2 게이트가
// 100% 오탐("클라이맥스 위치 이탈")을 낸다. 15장 전환에서 실제로 있었던 이원화.
test("정합: assignPageRoles climax ∈ climaxRange (sprout·strong)", () => {
  const climaxPage = assignPageRoles(15).findIndex((r) => r === "climax") + 1;
  for (const level of ["sprout", "strong"] as const) {
    const [lo, hi] = climaxRange(level);
    assert.ok(climaxPage >= lo && climaxPage <= hi, `${level}: climax p${climaxPage} ∉ [${lo},${hi}]`);
  }
});

test("assignPageRoles: 임의 길이도 climax 1개 + coda 끝", () => {
  const roles = assignPageRoles(12);
  assert.equal(roles.length, 12);
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[11], "coda");
});
