import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createCatchState,
  tapAt,
  tick,
  isCleared,
  progress01,
  CATCH_TARGET,
  ON_SCREEN,
  COMBO_MAX,
  HIT_R,
  type CatchState,
} from "./catchEngine.ts";

/** 화면의 첫 물건을 정확히 톡 — 성공 경로 헬퍼 */
function catchOne(s: CatchState): CatchState {
  const it = s.items[0];
  return tapAt(s, it.x, it.y);
}

/** ms만큼 tick */
function run(s: CatchState, ms: number, step = 16.67): CatchState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

test("초기 상태 — 물건 ON_SCREEN개·caught 0·combo 0", () => {
  const s = createCatchState();
  assert.equal(s.items.length, ON_SCREEN);
  assert.equal(s.caught, 0);
  assert.equal(s.combo, 0);
});

test("물건 톡 = 잡음 +1 · 콤보 +1 · justCaught 신호 · 그 물건은 판에서 빠진다", () => {
  const s0 = createCatchState();
  const targetId = s0.items[0].id;
  const s = tapAt(s0, s0.items[0].x, s0.items[0].y);
  assert.equal(s.caught, 1);
  assert.equal(s.combo, 1);
  assert.equal(s.justCaught.length, 1, "돗자리로 쏙 신호가 없다");
  assert.ok(!s.items.some((it) => it.id === targetId), "잡은 물건이 판에 남아 있다");
});

test("빈 곳 톡 = 아무 일 없음(무벌) — 진행·콤보 불변", () => {
  const s0 = tick(catchOne(createCatchState()), 16); // caught 1, combo 1, 신호는 tick이 비움
  assert.equal(s0.justCaught.length, 0, "tick이 신호를 안 비웠다");
  const s = tapAt(s0, -50, -50); // 아무 물건도 없는 먼 곳
  assert.equal(s.caught, 1);
  assert.equal(s.combo, 1);
  assert.equal(s.justCaught.length, 0, "빈 곳 톡이 신호를 만들었다");
});

test("CATCH_TARGET까지 잡으면 클리어", () => {
  let s = createCatchState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 60) s = catchOne(s);
  assert.ok(isCleared(s), "클리어까지 못 갔다");
  assert.equal(s.caught, CATCH_TARGET);
});

test("물건은 떠오른다(y 증가) — tick마다 위로", () => {
  const s0 = createCatchState();
  const y0 = s0.items[0].y;
  const s1 = tick(s0, 100);
  assert.ok(s1.items[0].y > y0, "물건이 안 떠오른다");
});

test("놓침(ESCAPE_Y 초과) = 콤보 0 · justEscaped · 물건은 소멸 안 하고 되돌아온다(칸 불감)", () => {
  let s = catchOne(catchOne(createCatchState())); // caught 2, combo 2
  const before = s.items.length;
  // 충분히 떠올려 놓치게 한다(y=-6→88 @ ~15%/s ≈ 6.3s)
  s = run(s, 7000);
  assert.equal(s.caught, 2, "놓쳤는데 칸이 깎였다(스테이크≠벌 위반)");
  assert.equal(s.combo, 0, "놓쳤는데 콤보가 안 끊겼다");
  assert.equal(s.items.length, before, "놓친 물건이 소멸했다(되돌려야 함)");
  // 되돌아온 물건은 다시 아래에서 떠오른다
  assert.ok(s.items.some((it) => it.y < 40), "되돌아온 물건이 아래에 없다");
});

test("끝판 교착 없음 — 잡을 때마다 보충돼 목표까지 항상 도달", () => {
  let s = createCatchState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 60) {
    if (s.items.length === 0 && s.caught < CATCH_TARGET) assert.fail("잡을 물건이 사라져 교착");
    s = catchOne(s);
  }
  assert.ok(isCleared(s));
});

test("콤보는 COMBO_MAX에서 멈춘다", () => {
  let s = createCatchState();
  for (let i = 0; i < CATCH_TARGET; i++) s = catchOne(s);
  assert.ok(s.combo <= COMBO_MAX);
});

test("결정성 — 같은 입력 시퀀스면 같은 상태", () => {
  const a = run(catchOne(createCatchState()), 500);
  const b = run(catchOne(createCatchState()), 500);
  assert.deepEqual(a, b);
});

test("놓친 뒤 재도전 — 되돌아온 물건을 다시 잡아 클리어까지 갈 수 있다(교착 없음)", () => {
  let s = run(createCatchState(), 7000); // 다 놓쳐 되돌아옴
  assert.equal(s.caught, 0);
  let guard = 0;
  while (!isCleared(s) && guard++ < 60) s = catchOne(s);
  assert.ok(isCleared(s), "놓친 뒤 클리어 불가 — 교착");
});

test("tick은 justCaught/justEscaped 신호를 비운다(렌더 소비 후)", () => {
  const s = catchOne(createCatchState());
  assert.equal(s.justCaught.length, 1);
  const t = tick(s, 16);
  assert.equal(t.justCaught.length, 0);
  assert.equal(t.caught, 1, "tick이 진행을 건드렸다");
});

test("progress01 — caught/CATCH_TARGET", () => {
  let s = createCatchState();
  assert.equal(progress01(s), 0);
  s = catchOne(s);
  assert.ok(Math.abs(progress01(s) - 1 / CATCH_TARGET) < 1e-9);
});

test("HIT_R 넉넉함 — 물건 근처(반경 안) 어긋난 톡도 잡힌다(움직이는 타깃)", () => {
  const s0 = createCatchState();
  const it = s0.items[0];
  const s = tapAt(s0, it.x + HIT_R * 0.7, it.y);
  assert.equal(s.caught, 1, "반경 안인데 안 잡혔다");
});
