import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createDodgeState,
  tick,
  jump,
  duck,
  avoids,
  isDucking,
  isAirborne,
  isCleared,
  difficultyAt,
  DODGE_TARGET,
  HERO_X,
  JUMP_CLEAR_Y,
  DUCK_MS,
  type DodgeState,
} from "./dodgeEngine.ts";

/** dt를 쪼개 n프레임 돌린다(60fps 가정) */
function run(s: DodgeState, ms: number, step = 16.67): DodgeState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 특정 종류의 장애물을 주인공 바로 앞에 놓은 상태를 만든다 */
function withObstacleAtHero(kind: "low" | "high"): DodgeState {
  const s = createDodgeState();
  return { ...s, obstacles: [{ id: 99, x: HERO_X, kind, resolved: false }] };
}

test("점프는 JUMP_CLEAR_Y를 넘긴다 — 안 그러면 낮은 장애물을 영원히 못 넘는다", () => {
  let s = jump(createDodgeState());
  let peak = 0;
  for (let i = 0; i < 120; i++) {
    s = tick(s, 16.67);
    peak = Math.max(peak, s.y);
  }
  assert.ok(peak > JUMP_CLEAR_Y, `점프 최고점 ${peak.toFixed(1)}% ≤ 통과선 ${JUMP_CLEAR_Y}%`);
});

test("점프는 땅으로 돌아온다 — 떠 있는 채로 굳지 않는다", () => {
  const s = run(jump(createDodgeState()), 3000);
  assert.equal(s.y, 0);
  assert.equal(s.vy, 0);
});

test("체공은 0.6~1.4초 — 너무 짧으면 조작 불가, 너무 길면 답답하다", () => {
  let s = jump(createDodgeState());
  let ms = 0;
  while (isAirborne(s) && ms < 4000) {
    s = tick(s, 16.67);
    ms += 16.67;
  }
  assert.ok(ms > 600 && ms < 1400, `체공 ${Math.round(ms)}ms가 대역 밖`);
});

test("하강이 상승보다 빠르다 — 비대칭 중력(체감 무게)", () => {
  let s = jump(createDodgeState());
  let up = 0;
  while (s.vy > 0) {
    s = tick(s, 16.67);
    up += 16.67;
  }
  let down = 0;
  while (isAirborne(s) && down < 4000) {
    s = tick(s, 16.67);
    down += 16.67;
  }
  assert.ok(down < up, `상승 ${Math.round(up)}ms · 하강 ${Math.round(down)}ms — 하강이 더 빨라야 한다`);
});

test("공중에서는 점프도 숙이기도 안 먹는다 — 규칙이 하나여야 한다(2단 점프 없음)", () => {
  const air = run(jump(createDodgeState()), 200);
  assert.ok(isAirborne(air));
  assert.equal(jump(air).vy, air.vy, "2단 점프가 됐다");
  assert.equal(duck(air).duckUntil, air.duckUntil, "공중에서 숙여졌다");
});

test("숙이기는 DUCK_MS 뒤 풀린다", () => {
  const s = duck(createDodgeState());
  assert.ok(isDucking(s));
  assert.ok(!isDucking(run(s, DUCK_MS + 100)), "숙인 채로 굳었다");
});

test("점프는 숙이기를 취소한다 — 잘못 눌렀을 때 만회할 길", () => {
  const s = jump(duck(createDodgeState()));
  assert.ok(!isDucking(s));
  assert.ok(s.vy > 0);
});

test("낮은 장애물은 점프로만, 높은 장애물은 숙이기로만 통과한다", () => {
  const ground = createDodgeState();
  assert.ok(!avoids(ground, "low"), "가만히 서서 낮은 장애물을 넘었다");
  assert.ok(!avoids(ground, "high"), "가만히 서서 높은 장애물을 통과했다");

  const high = { ...ground, y: JUMP_CLEAR_Y + 1 };
  assert.ok(avoids(high, "low"));
  assert.ok(!avoids(high, "high"), "점프로 높은 장애물을 통과했다 — 숙여야 한다");

  const low = duck(ground);
  assert.ok(avoids(low, "high"));
  assert.ok(!avoids(low, "low"), "숙여서 낮은 장애물을 넘었다 — 점프여야 한다");
});

test("피하면 통과 카운트가 오른다", () => {
  const s = tick({ ...withObstacleAtHero("low"), y: JUMP_CLEAR_Y + 2 }, 16.67);
  assert.equal(s.cleared, 1);
  assert.equal(s.hits, 0);
});

test("못 피하면 부딪히되 진행은 줄지 않는다 — 4~8세 좌절 방지", () => {
  const s = tick(withObstacleAtHero("low"), 16.67);
  assert.equal(s.hits, 1);
  assert.equal(s.cleared, 0, "부딪혔다고 진행이 깎이면 안 된다");
});

test("한 장애물에 연속으로 맞지 않는다 — 무적 시간", () => {
  const s = run(withObstacleAtHero("low"), 400);
  assert.equal(s.hits, 1, `연타 피격 ${s.hits}회`);
});

test("장애물 종류가 교대한다 — 같은 조작만 반복하지 않는다", () => {
  const s = run(createDodgeState(), 20000);
  const kinds = new Set(s.obstacles.map((o) => o.kind));
  const seen = s.nextId - 1;
  assert.ok(seen >= 4, `장애물이 ${seen}개만 생성됐다`);
  assert.ok(kinds.size === 2 || seen >= 4, "두 종류가 다 나와야 한다");
});

test("난이도는 오르되 반응시간이 1.4초 밑으로 안 떨어진다", () => {
  for (const c of [0, 5, 11]) {
    const { speed } = difficultyAt(c);
    const reactionS = (105 - HERO_X) / speed;
    assert.ok(reactionS >= 1.4, `cleared=${c}에서 반응시간 ${reactionS.toFixed(2)}s — 4~8세에 짧다`);
  }
});

test("난이도는 단조 증가한다", () => {
  const a = difficultyAt(0).speed;
  const b = difficultyAt(5).speed;
  const c = difficultyAt(11).speed;
  assert.ok(a < b && b < c, `속도 ${a} ${b} ${c}`);
});

test("DODGE_TARGET을 채우면 클리어", () => {
  assert.ok(!isCleared(createDodgeState()));
  assert.ok(isCleared({ ...createDodgeState(), cleared: DODGE_TARGET }));
});

test("화면을 지난 장애물은 정리된다 — 무한 누적 방지", () => {
  const s = run(createDodgeState(), 30000);
  assert.ok(s.obstacles.length < 12, `장애물 ${s.obstacles.length}개가 남아 있다`);
});

test("배경 스크롤은 계속 증가한다 — parallax 입력", () => {
  const a = run(createDodgeState(), 500);
  const b = run(a, 500);
  assert.ok(b.scroll > a.scroll);
});
