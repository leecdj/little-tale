import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createLureState,
  tick,
  dropAcorn,
  nearestHidden,
  isCleared,
  allGathered,
  progress01,
  LURE_TARGET,
  SQUIRREL_W,
  type LureState,
} from "./lureEngine.ts";

function run(s: LureState, ms: number, step = 16.67): LureState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 다람쥐 한 마리를 도토리로 완전히 유인해 친구로 만든다 */
function befriendOne(s: LureState): LureState {
  const sq = s.squirrels.find((x) => x.phase === "hidden");
  if (!sq) return s;
  let out = dropAcorn(s, sq.x, sq.y); // 제자리에 도토리 → 즉시 근접
  let guard = 0;
  const before = out.befriended;
  while (out.befriended === before && guard < 600) {
    out = tick(out, 16.67);
    guard++;
  }
  return out;
}

test("시작하면 다람쥐가 여러 마리 보인다 — 첫 3초 '와'", () => {
  const s = createLureState();
  assert.equal(s.squirrels.length, LURE_TARGET);
  assert.ok(s.squirrels.every((sq) => sq.phase === "hidden"), "처음엔 다 수줍게 대기");
});

test("다람쥐끼리 안 겹친다 — 마리 수를 늘려도 간격이 스프라이트보다 크다", () => {
  // 반복되는 버그 유형: **간격은 개수에 반비례하는데 스프라이트 크기는 고정**이다.
  // 5→8로 늘렸을 때 실제로 터졌다 — 390px에서 간격 39px에 스프라이트 59px,
  // 이웃끼리 20px씩 겹쳤다(2026-07-26 브라우저 실측). LURE_TARGET을 또 올리는 사람이
  // 같은 걸 밟지 않도록 여기서 막는다.
  //
  // 스프라이트 폭은 엔진이 SQUIRREL_W로 들고 있다(배치가 이 값에서 파생된다).
  // 화면은 세로가 기니(844/390)
  // 세로 1%는 가로 1%보다 짧다 — 겹침은 **가로 기준**으로 보수적으로 본다.
  const SPRITE_W_PCT = SQUIRREL_W;
  const s = createLureState();
  for (let i = 0; i < s.squirrels.length; i++) {
    for (let j = i + 1; j < s.squirrels.length; j++) {
      const a = s.squirrels[i];
      const b = s.squirrels[j];
      const dx = Math.abs(a.homeX - b.homeX);
      // 세로 1%는 가로 약 2.16%에 해당(844/390) — 세로로 벌어진 건 후하게 쳐준다
      const dy = Math.abs(a.homeY - b.homeY) * 2.16;
      assert.ok(
        dx >= SPRITE_W_PCT || dy >= SPRITE_W_PCT,
        `다람쥐 ${a.id}·${b.id}가 겹친다 (dx=${dx.toFixed(1)}%, dy=${dy.toFixed(1)}%)`,
      );
    }
  }
});

test("도토리를 놓으면 가장 가까운 수줍은 다람쥐가 다가온다", () => {
  const s = createLureState();
  const sq = s.squirrels[0];
  const after = dropAcorn(s, sq.x + 5, sq.y + 5);
  const moved = after.squirrels.find((x) => x.phase === "approaching");
  assert.ok(moved, "다가오는 다람쥐가 없다");
  assert.equal(after.acorns.length, 1, "도토리가 안 놓였다");
});

test("가장 가까운 다람쥐가 배정된다 (nearestHidden)", () => {
  const s = createLureState();
  const target = s.squirrels[2];
  const id = nearestHidden(s, target.x, target.y);
  assert.equal(id, target.id);
});

test("다람쥐가 도토리에 도착하면 먹고 친구가 된다", () => {
  const s = createLureState();
  const after = befriendOne(s);
  assert.equal(after.befriended, 1, "친구가 안 됐다");
  assert.ok(after.squirrels.some((x) => x.phase === "befriended"), "befriended 상태가 없다");
});

test("먹는 순간 하트 연출 신호(justFed)가 뜬다", () => {
  const s = createLureState();
  const sq = s.squirrels[0];
  let out = dropAcorn(s, sq.x, sq.y);
  let sawFed = false;
  for (let i = 0; i < 400 && !sawFed; i++) {
    out = tick(out, 16.67);
    if (out.justFed.length > 0) sawFed = true;
  }
  assert.ok(sawFed, "먹는 순간 justFed 신호가 없었다");
});

test("모두 다 온 상태에서 도토리 놓아도 페널티 없음 — 놀이터", () => {
  let s = createLureState();
  // 전부 approaching으로 보낸다
  for (const sq of s.squirrels) s = dropAcorn(s, sq.x, sq.y);
  const acornsBefore = s.acorns.length;
  const after = dropAcorn(s, 50, 50); // 수줍은 다람쥐 0 → no-op
  assert.equal(after.acorns.length, acornsBefore, "헛 도토리가 놓였다");
});

test("LURE_TARGET을 다 친구로 만들면 클리어", () => {
  let s = createLureState();
  let guard = 0;
  while (!isCleared(s) && guard < 50) {
    s = befriendOne(s);
    guard++;
  }
  assert.ok(isCleared(s), "클리어까지 못 갔다");
  assert.equal(s.befriended, LURE_TARGET);
  assert.equal(progress01(s), 1);
});

test("친구가 된 다람쥐는 모임 자리로 이동한다", () => {
  const s0 = befriendOne(createLureState());
  const friend0 = s0.squirrels.find((x) => x.phase === "befriended")!;
  const s1 = run(s0, 800);
  const friend1 = s1.squirrels.find((x) => x.id === friend0.id)!;
  const moved = Math.abs(friend1.x - friend0.x) + Math.abs(friend1.y - friend0.y);
  assert.ok(moved > 1, "친구가 모임 자리로 안 움직였다");
});

test("콤보 — 창 안에 연속으로 친구가 되면 콤보가 쌓인다", () => {
  let s = createLureState();
  s = befriendOne(s); // 첫 친구 → combo 1
  assert.equal(s.combo, 1);
  s = befriendOne(s); // 곧바로 둘째(창 안) → combo 2
  assert.equal(s.combo, 2, "창 안 연쇄인데 콤보가 안 쌓였다");
});

test("콤보 창을 넘기면 콤보가 끊긴다(벌 아님 — 진행은 유지)", () => {
  let s = befriendOne(createLureState());
  assert.equal(s.combo, 1);
  s = run(s, 2000); // 창 초과
  assert.equal(s.combo, 0, "창을 넘겼는데 콤보가 안 끊겼다");
  assert.equal(s.befriended, 1, "콤보가 끊겼다고 친구가 사라지면 안 된다");
});

test("다람쥐는 화면 안에 있다", () => {
  const s = run(createLureState(), 100);
  for (const sq of s.squirrels) {
    assert.ok(sq.x >= 0 && sq.x <= 100, `x=${sq.x} 화면 밖`);
    assert.ok(sq.y >= 0 && sq.y <= 100, `y=${sq.y} 화면 밖`);
  }
});

test("결정성 — 같은 입력이면 같은 상태", () => {
  const a = befriendOne(createLureState());
  const b = befriendOne(createLureState());
  assert.deepEqual(a.squirrels, b.squirrels);
  assert.equal(a.befriended, b.befriended);
});

test("클리어 순간엔 아직 전원이 안 모였다 — 클리어 조건 ≠ 종료 조건(R3-1)", () => {
  let s = createLureState();
  for (let i = 0; i < LURE_TARGET; i++) s = befriendOne(s);
  assert.ok(isCleared(s), "전원 친구인데 클리어가 아니다");
  // 마지막 다람쥐는 먹은 자리에서 이제 막 모임 자리로 출발 — 이 시점에 종료하면 잘린다(실제 사고)
  assert.equal(allGathered(s), false, "먹은 직후인데 벌써 '다 모였다'로 판정되면 조기 종료가 재발한다");
});

test("클리어 후 계속 tick하면 전원이 모임 자리에 도착한다 — allGathered(R3-1 종료 조건)", () => {
  let s = createLureState();
  for (let i = 0; i < LURE_TARGET; i++) s = befriendOne(s);
  s = run(s, 6000); // 모임 슬라이드(GATHER_SPEED 30%/s) 충분히
  assert.ok(allGathered(s), "6초를 줘도 전원이 모임 자리에 못 모였다");
});
