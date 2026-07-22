import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createLeafState,
  sweepAt,
  tick,
  isCleared,
  progress01,
  LEAF_TARGET,
  ON_FIELD,
  COMBO_MAX,
  SWEEP_R,
  type LeafState,
} from "./leafEngine.ts";

/** 필드의 한 낙엽 자리를 쓴다 — 성공 경로 헬퍼. 필드가 비면(클리어 후) 그대로 반환 */
function sweepOne(s: LeafState): LeafState {
  const lf = s.leaves[0];
  if (!lf) return s;
  return sweepAt(s, lf.x, lf.y);
}

/** ms만큼 tick */
function run(s: LeafState, ms: number, step = 16.67): LeafState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

test("초기 상태 — 낙엽 ON_FIELD장·gathered 0·combo 0", () => {
  const s = createLeafState();
  assert.equal(s.leaves.length, ON_FIELD);
  assert.equal(s.gathered, 0);
  assert.equal(s.combo, 0);
});

test("쓸기 = 반경 안 낙엽이 더미로 딸려온다(gathered +·콤보 +·justGathered)", () => {
  const s0 = createLeafState();
  const before = s0.leaves.length;
  const s = sweepOne(s0);
  assert.ok(s.gathered >= 1, "쓸었는데 안 모였다");
  assert.equal(s.combo, 1);
  assert.ok(s.justGathered.length >= 1, "딸려가는 연출 신호가 없다");
  assert.ok(s.leaves.length < before, "쓴 낙엽이 필드에 남아 있다");
});

test("빈 자리 쓸기 = 아무 일 없음(무벌)", () => {
  const s0 = createLeafState();
  const s = sweepAt(s0, -50, -50); // 낙엽 없는 먼 곳
  assert.equal(s.gathered, 0);
  assert.equal(s.combo, 0);
  assert.equal(s.justGathered.length, 0);
});

test("LEAF_TARGET까지 모으면 클리어", () => {
  let s = createLeafState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 200) {
    s = sweepOne(s);
    s = tick(s, 16); // 필드 보충 + 신호 비움
  }
  assert.ok(isCleared(s), "클리어까지 못 갔다");
  assert.equal(s.gathered, LEAF_TARGET);
});

test("바람 돌풍 = 게이지 -(바닥 0)·콤보 0·justGust (스테이크≠벌)", () => {
  // 먼저 좀 모은다
  let s = createLeafState();
  for (let i = 0; i < 5; i++) { s = sweepOne(s); s = tick(s, 16); }
  const g0 = s.gathered;
  assert.ok(g0 >= 2, "테스트 전제: 최소 2 모음");
  // 돌풍 주기(5200ms)를 넘긴다
  s = run(s, 8100);
  assert.ok(s.gathered < g0, "돌풍인데 게이지가 안 줄었다(스테이크)");
  assert.equal(s.combo, 0, "돌풍인데 콤보가 안 끊겼다");
  assert.ok(s.gusts >= 1, "돌풍 카운트가 없다");
});

test("gathered 0에서 돌풍 와도 음수로 안 내려간다 — 바닥 0", () => {
  const s = run(createLeafState(), 8100); // 안 모은 채 돌풍 통과
  assert.equal(s.gathered, 0);
});

test("끝판 교착 없음 — 필드가 보충돼 목표까지 항상 도달", () => {
  let s = createLeafState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 200) {
    if (s.leaves.length === 0 && s.gathered < LEAF_TARGET) assert.fail("쓸 낙엽이 사라져 교착");
    s = sweepOne(s);
    s = tick(s, 16);
  }
  assert.ok(isCleared(s));
});

test("콤보는 COMBO_MAX에서 멈춘다", () => {
  let s = createLeafState();
  for (let i = 0; i < LEAF_TARGET + 5; i++) { s = sweepOne(s); s = tick(s, 16); }
  assert.ok(s.combo <= COMBO_MAX);
});

test("gathered는 LEAF_TARGET을 안 넘는다(초과 쓸기 캡)", () => {
  let s = createLeafState();
  for (let i = 0; i < 100; i++) { s = sweepOne(s); s = tick(s, 8); }
  assert.equal(s.gathered, LEAF_TARGET);
});

test("낙엽은 살랑인다(정지 금지) — tick마다 위치가 변한다", () => {
  const s0 = createLeafState();
  const x0 = s0.leaves[0].x;
  const s1 = tick(s0, 200);
  assert.notEqual(s1.leaves[0].x, x0, "낙엽이 안 살랑인다(정적 트랩)");
});

test("결정성 — 같은 입력 시퀀스면 같은 상태", () => {
  const a = run(sweepOne(createLeafState()), 300);
  const b = run(sweepOne(createLeafState()), 300);
  assert.deepEqual(a, b);
});

test("tick은 justGathered/justGust 신호를 비운다(렌더 소비 후)", () => {
  const s = sweepOne(createLeafState());
  assert.ok(s.justGathered.length >= 1);
  const t = tick(s, 16);
  assert.equal(t.justGathered.length, 0);
});

test("progress01 — gathered/LEAF_TARGET", () => {
  const s = createLeafState();
  assert.equal(progress01(s), 0);
  const s1 = sweepOne(s);
  assert.ok(progress01(s1) > 0 && progress01(s1) <= 1);
});

test("SWEEP_R 관대함 — 낙엽 반경 안 어긋난 쓸기도 딸려온다", () => {
  const s0 = createLeafState();
  const lf = s0.leaves[0];
  const s = sweepAt(s0, lf.x + SWEEP_R * 0.7, lf.y);
  assert.ok(s.gathered >= 1, "반경 안인데 안 딸려왔다");
});
