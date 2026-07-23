import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completedFragments,
  coverLayerVisible,
  fragmentStates,
  fragmentTargetIndex,
  TOTAL_FRAGMENTS,
} from "./storyFragments.ts";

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

test("completedFragments: 책에 꽂힌 페이지 수 = done 개수 (대화 구간 최대 4)", () => {
  assert.equal(completedFragments(1), 0); // 아직 없음
  assert.equal(completedFragments(2), 0);
  assert.equal(completedFragments(3), 1); // 1장면 완성
  assert.equal(completedFragments(10), 4); // 4장면 완성 (5번째는 Q10 피날레)
  assert.equal(completedFragments(0), 0); // 하한 방어
});

test("coverLayerVisible: 완성 조각 수 이상인 레이어만 그려짐 (표지 성장)", () => {
  assert.equal(coverLayerVisible(1, 0), false); // 아직 아무것도
  assert.equal(coverLayerVisible(1, 1), true); // 첫 조각 → 1번(해)
  assert.equal(coverLayerVisible(3, 2), false); // 2조각 → 3번(길)은 아직
  assert.equal(coverLayerVisible(3, 3), true);
  assert.equal(coverLayerVisible(0, 5), false); // 레이어 범위 밖 방어
  assert.equal(coverLayerVisible(6, 5), false);
});
