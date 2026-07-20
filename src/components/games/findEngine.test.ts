import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createFindState,
  tick,
  tapSpot,
  visibleTargetAtSpot,
  isCleared,
  difficultyAt,
  FIND_TARGET,
  SPOT_COUNT,
  FIND_COMBO_MAX,
  PEEK_MS_EASY,
  type FindState,
} from "./findEngine.ts";

/** dt를 쪼개 ms만큼 돌린다 */
function run(s: FindState, ms: number, step = 50): FindState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 지금 보이는 목표물이 있는 은신처를 찾아 그 인덱스를 준다(없으면 -1) */
function anyVisibleSpot(s: FindState): number {
  for (let i = 0; i < SPOT_COUNT; i++) if (visibleTargetAtSpot(s, i) !== null) return i;
  return -1;
}

test("시작하면 목표물 하나가 곧바로 보인다 — 빈 화면 방지", () => {
  const s = createFindState();
  assert.ok(anyVisibleSpot(s) >= 0, "시작 시 보이는 목표물이 없다");
});

test("보이는 목표물을 탭하면 찾는다(found·combo 증가)", () => {
  const s = createFindState();
  const spot = anyVisibleSpot(s);
  const after = tapSpot(s, spot);
  assert.equal(after.found, 1);
  assert.equal(after.combo, 1);
});

test("빈 은신처를 탭하면 페널티는 없지만 콤보가 끊긴다 — 연타 방지", () => {
  let s = createFindState();
  // 먼저 하나 찾아 콤보 1
  s = tapSpot(s, anyVisibleSpot(s));
  assert.equal(s.combo, 1);
  // 빈 곳 탭 — 안 보이는 은신처를 고른다
  let empty = -1;
  for (let i = 0; i < SPOT_COUNT; i++) if (visibleTargetAtSpot(s, i) === null) { empty = i; break; }
  const after = tapSpot(s, empty);
  assert.equal(after.found, 1, "헛탭인데 찾은 걸로 쳤다");
  assert.equal(after.combo, 0, "헛탭인데 콤보가 안 끊겼다");
});

test("안 보이는(숨은) 목표물은 탭해도 안 잡힌다 — 관찰이 핵심", () => {
  const s = createFindState();
  const spot = anyVisibleSpot(s);
  // 그 목표물이 숨을 때까지 진행
  const hidden = run(s, PEEK_MS_EASY + 100);
  // 방금 그 자리를 탭 — 이미 숨었으니 안 잡혀야
  const at = visibleTargetAtSpot(hidden, spot);
  if (at === null) {
    const after = tapSpot(hidden, spot);
    assert.equal(after.found, hidden.found, "숨은 걸 탭했는데 찾은 걸로 쳤다");
  }
});

test("목표물은 보였다 숨었다 하며 은신처를 옮긴다 — '보였다 숨었어'", () => {
  let s = createFindState();
  const spots = new Set<number>();
  for (let i = 0; i < 40; i++) {
    const v = anyVisibleSpot(s);
    if (v >= 0) spots.add(v);
    s = run(s, 300);
  }
  assert.ok(spots.size >= 2, `목표물이 한 은신처(${[...spots]})에만 머문다 — 옮겨야 관찰이 된다`);
});

test("놓치면(안 잡고 숨으면) 콤보가 끊긴다", () => {
  let s = createFindState();
  s = tapSpot(s, anyVisibleSpot(s)); // 콤보 1
  assert.equal(s.combo, 1);
  // 아무것도 안 하고 목표물이 숨을 때까지 진행 → 놓침
  s = run(s, PEEK_MS_EASY + 200);
  assert.equal(s.combo, 0, "놓쳤는데 콤보가 안 끊겼다");
});

test("난이도: 진행할수록 보이는 시간이 줄고 동시 등장이 는다", () => {
  const easy = difficultyAt(0);
  const hard = difficultyAt(FIND_TARGET);
  assert.ok(hard.peekMs < easy.peekMs, "후반에 보이는 시간이 안 줄었다");
  assert.ok(hard.onScreen > easy.onScreen, "후반에 동시 등장이 안 늘었다");
});

test("동시에 보이는 목표물은 난이도 상한을 넘지 않는다", () => {
  let s: FindState = { ...createFindState(), found: FIND_TARGET - 1 }; // 최고 난이도
  s = run(s, 3000);
  const visible = s.targets.filter(
    (tg) => !tg.found && s.t < tg.visibleUntil && s.t >= tg.hiddenUntil,
  ).length;
  // 최고 난이도 onScreen=3 + 재등장 타이밍 겹침 여유 1
  assert.ok(visible <= 4, `동시 ${visible}개가 보인다 — 너무 많다`);
});

test("콤보는 FIND_COMBO_MAX에서 멈춘다", () => {
  let s = createFindState();
  for (let i = 0; i < FIND_COMBO_MAX + 4; i++) {
    // 매번 보이는 걸 잡는다(부족하면 진행시켜 등장시킴)
    let v = anyVisibleSpot(s);
    let guard = 0;
    while (v < 0 && guard < 50) { s = run(s, 100); v = anyVisibleSpot(s); guard++; }
    if (v >= 0) s = tapSpot(s, v);
  }
  assert.ok(s.combo <= FIND_COMBO_MAX, `콤보가 ${s.combo}로 상한을 넘었다`);
});

test("FIND_TARGET개를 찾으면 클리어", () => {
  assert.ok(!isCleared(createFindState()));
  assert.ok(isCleared({ ...createFindState(), found: FIND_TARGET }));
});

test("찾은 목표물 수는 FIND_TARGET을 넘지 않는다 — 다 찾으면 새로 안 낸다", () => {
  let s = createFindState();
  let guard = 0;
  while (!isCleared(s) && guard < 500) {
    const v = anyVisibleSpot(s);
    if (v >= 0) s = tapSpot(s, v);
    else s = run(s, 80);
    guard++;
  }
  assert.ok(isCleared(s), "클리어까지 못 갔다(무한 루프 방지 확인)");
  assert.equal(s.found, FIND_TARGET, `found가 ${s.found} — 목표를 넘었다`);
});
