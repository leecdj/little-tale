import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assignPageRoles,
  INCITING_PAGE,
  DARKEST_PAGE,
  CLIMAX_PAGE,
  CIRCLE_BACK_PAGE,
  climaxRange,
  PAGE_ANCHORS,
} from "./storyStructure.ts";

test("아크 앵커 상수 (단일 소스 — 15장, 감사 P0)", () => {
  assert.equal(INCITING_PAGE, 4);
  assert.equal(DARKEST_PAGE, 9);
  assert.equal(CLIMAX_PAGE, 11);
  assert.equal(CIRCLE_BACK_PAGE, 13);
});
// 장수를 **명시**한다 — 기본값(라이브 상수)을 쓰면 컷오버 때 이 테스트가 「값이 틀렸다」로
// 붉어지는데, 실은 틀린 게 아니라 장수가 바뀐 것이다. 그 오독이 진짜 결함을 덮는다.
test("climaxRange: 15장 새싹 [10,12]·튼튼 [11,11] · 10장 [8,9]·[9,9]", () => {
  assert.deepEqual(climaxRange("sprout", 15), [10, 12]);
  assert.deepEqual(climaxRange("strong", 15), [11, 11]);
  assert.deepEqual(climaxRange("sprout", 10), [8, 9]);
  assert.deepEqual(climaxRange("strong", 10), [9, 9]);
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
test("정합: assignPageRoles climax ∈ climaxRange (등록된 장수 전부 × sprout·strong)", () => {
  for (const count of Object.keys(PAGE_ANCHORS).map(Number)) {
  const climaxPage = assignPageRoles(count).findIndex((r) => r === "climax") + 1;
  for (const level of ["sprout", "strong"] as const) {
    const [lo, hi] = climaxRange(level, count);
    assert.ok(climaxPage >= lo && climaxPage <= hi, `${count}장 ${level}: climax p${climaxPage} ∉ [${lo},${hi}]`);
  }
  }
});

test("assignPageRoles: 명시 허용한 임의 길이도 climax 1개 + coda 끝", () => {
  const roles = assignPageRoles(12, { allowUnanchored: true });
  assert.equal(roles.length, 12);
  assert.equal(roles.filter((r) => r === "climax").length, 1);
  assert.equal(roles[11], "coda");
});

// ── 무음 봉인 (10장 전환 Phase 1 · ADR-0047) ──────────────────────────────────
// 예전엔 `count !== 15`가 곧바로 비율 폴백이라, 장수를 10으로 바꾸면 설계 앵커(3·7·9) 대신
// 비율 앵커(2·6·8)가 **아무 소리 없이** 배정됐다. 이제는 표에 없는 장수 = 명시 실패다.
test("무음 봉인: 앵커표에 없는 장수는 throw — 조용한 비율 폴백 금지", () => {
  // ⚠️ 10은 더 이상 여기 못 쓴다 — Phase 2가 앵커표에 10장 줄을 넣었다(pageMap10.test.ts가 지킨다).
  //    봉인이 살아 있다는 것은 «표에 없는 장수»로 확인한다.
  assert.throws(() => assignPageRoles(12), /PAGE_ANCHORS/);
  assert.throws(() => assignPageRoles(20), /PAGE_ANCHORS/);
});

// 이 테스트가 이 커밋에서 한 번 붉어졌다 — Phase 1의 봉인이 Phase 2의 확장을 정확히 잡은 것이다.
// 앵커표에 줄을 더하는 것은 «설계했다»는 선언이므로, 더한 장수는 throw 목록에서 빠져야 한다.
test("무음 봉인: 앵커를 «설계한» 장수만 통과한다 (현재 15·10)", () => {
  assert.deepEqual(Object.keys(PAGE_ANCHORS).map(Number).sort((a, b) => a - b), [10, 15]);
  for (const count of [10, 15]) {
    assert.doesNotThrow(() => assignPageRoles(count), `${count}장은 앵커가 있는데 throw한다`);
  }
});

test("무음 봉인: 앵커표가 현행 장수를 실제로 덮는다", () => {
  const anchors = PAGE_ANCHORS[15];
  assert.ok(anchors, "현행 장수(15)의 앵커가 표에 없다 — 봉인이 전 호출부를 죽인다");
  assert.deepEqual(anchors, {
    inciting: INCITING_PAGE, darkest: DARKEST_PAGE, climax: CLIMAX_PAGE, circleBack: CIRCLE_BACK_PAGE,
  });
});
