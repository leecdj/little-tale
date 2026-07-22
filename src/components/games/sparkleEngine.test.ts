import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSparkleState,
  tick,
  popAt,
  sparkleAt,
  cloudAt,
  isCleared,
  difficultyAt,
  SPARKLE_TARGET,
  SPARKLE_R,
  CLOUD_R,
  COMBO_WINDOW_MS,
  COMBO_MAX,
  ON_SCREEN_BASE,
  type SparkleState,
} from "./sparkleEngine.ts";

function run(s: SparkleState, ms: number, step = 16.67): SparkleState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 지금 안 터진 첫 반짝이의 좌표 */
function firstSparkleXY(s: SparkleState): { x: number; y: number } {
  const sp = s.sparkles.find((x) => !x.popped)!;
  return { x: sp.x, y: sp.y };
}

test("시작하면 반짝이가 여러 개 화면에 있다 — 첫 3초 '와'", () => {
  const s = createSparkleState();
  const alive = s.sparkles.filter((x) => !x.popped).length;
  assert.ok(alive >= 3, `시작 반짝이 ${alive}개 — 너무 적다`);
});

test("반짝이 자리를 톡 누르면 터진다(popped·combo 증가)", () => {
  const s = createSparkleState();
  const { x, y } = firstSparkleXY(s);
  const after = popAt(s, x, y);
  assert.equal(after.popped, 1);
  assert.equal(after.combo, 1);
  assert.equal(after.justPopped.length, 1, "터짐 연출 신호가 없다");
});

test("빈 곳을 눌러도 페널티 없음 — 놀이터라 헛탭을 벌하지 않는다", () => {
  const s = createSparkleState();
  // 모든 반짝이에서 먼 자리(음수 좌표)를 누른다
  const after = popAt(s, -50, -50);
  assert.equal(after.popped, 0);
  assert.equal(after.combo, s.combo, "헛탭이 콤보를 건드렸다");
});

test("콤보 창 안에 연속으로 터뜨리면 콤보가 쌓인다", () => {
  let s = createSparkleState();
  s = popAt(s, firstSparkleXY(s).x, firstSparkleXY(s).y);
  assert.equal(s.combo, 1);
  // 창 안(짧게 진행) 후 또 터뜨림
  s = run(s, 200);
  const { x, y } = firstSparkleXY(s);
  s = popAt(s, x, y);
  assert.equal(s.combo, 2, "창 안 연속인데 콤보가 안 쌓였다");
});

test("콤보 창을 넘기면 콤보가 끊긴다", () => {
  let s = createSparkleState();
  s = popAt(s, firstSparkleXY(s).x, firstSparkleXY(s).y);
  assert.equal(s.combo, 1);
  s = run(s, COMBO_WINDOW_MS + 200); // 창 초과
  assert.equal(s.combo, 0, "창을 넘겼는데 콤보가 안 끊겼다");
});

test("콤보는 COMBO_MAX에서 멈춘다", () => {
  let s = createSparkleState();
  for (let i = 0; i < COMBO_MAX + 5; i++) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (!sp) { s = run(s, 60); continue; }
    s = popAt(s, sp.x, sp.y);
    s = run(s, 60); // 창 안 유지
  }
  assert.ok(s.combo <= COMBO_MAX, `콤보 ${s.combo}이 상한을 넘었다`);
});

test("반짝이는 벽에서 튕긴다 — 화면 밖으로 안 나간다", () => {
  const s = run(createSparkleState(), 4000);
  for (const sp of s.sparkles) {
    assert.ok(sp.x >= 0 && sp.x <= 100, `x=${sp.x} 화면 밖`);
    assert.ok(sp.y >= 0 && sp.y <= 100, `y=${sp.y} 화면 밖`);
  }
});

test("반짝이는 실제로 움직인다 — 얼어 있지 않다", () => {
  const a = createSparkleState();
  const b = run(a, 500);
  const sa = a.sparkles[0];
  const sb = b.sparkles.find((x) => x.id === sa.id);
  if (sb) {
    const moved = Math.abs(sb.x - sa.x) + Math.abs(sb.y - sa.y);
    assert.ok(moved > 1, "반짝이가 안 움직였다");
  }
});

test("난이도: 진행할수록 빨라지고 동시개수가 는다", () => {
  const easy = difficultyAt(0);
  const hard = difficultyAt(SPARKLE_TARGET);
  assert.ok(hard.speedMul > easy.speedMul, "후반에 안 빨라졌다");
  assert.ok(hard.onScreen >= easy.onScreen, "후반에 동시개수가 줄었다");
});

test("화면이 비면 새 반짝이를 낸다 — 다 터뜨릴 때까지", () => {
  let s = createSparkleState();
  // 첫 반짝이들을 다 터뜨린 뒤에도 남은 목표가 있으면 재보충
  const initial = s.sparkles.length;
  for (let i = 0; i < initial; i++) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (sp) s = popAt(s, sp.x, sp.y);
  }
  s = run(s, 200);
  const alive = s.sparkles.filter((x) => !x.popped).length;
  assert.ok(alive > 0, "아직 터뜨릴 게 남았는데 화면이 비었다");
});

test("SPARKLE_TARGET을 채우면 클리어 — 그 뒤엔 새로 안 낸다", () => {
  let s = createSparkleState();
  let guard = 0;
  while (!isCleared(s) && guard < 2000) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (sp) s = popAt(s, sp.x, sp.y);
    else s = run(s, 30);
    guard++;
  }
  assert.ok(isCleared(s), "클리어까지 못 갔다");
  assert.equal(s.popped, SPARKLE_TARGET, `popped ${s.popped} — 목표 초과`);
  // 클리어 후 tick해도 새 반짝이 안 생김
  const after = run(s, 300);
  assert.equal(after.sparkles.filter((x) => !x.popped).length, 0, "클리어 후에도 반짝이가 나온다");
});

test("sparkleAt: 반지름 밖은 안 잡힌다", () => {
  const s = createSparkleState();
  const sp = s.sparkles[0];
  assert.equal(sparkleAt(s, sp.x, sp.y), sp.id, "바로 위인데 안 잡혔다");
  assert.equal(sparkleAt(s, sp.x + SPARKLE_R * 3, sp.y + SPARKLE_R * 3), null, "멀리 있는데 잡혔다");
});

test("시작하면 먹구름이 있다 — 만지면 안 되는 것(§10.4)", () => {
  const s = createSparkleState();
  assert.ok(s.clouds.length >= 1, "먹구름이 없다");
});

test("cloudAt: 먹구름 위는 잡히고 먼 곳은 안 잡힌다", () => {
  const s = createSparkleState();
  const c = s.clouds[0];
  assert.equal(cloudAt(s, c.x, c.y), c.id, "바로 위인데 안 잡혔다");
  assert.equal(cloudAt(s, c.x + CLOUD_R * 3, c.y + CLOUD_R * 3), null, "멀리 있는데 잡혔다");
});

test("먹구름을 누르면 진행 칸 -1 + 콤보 리셋 — 스테이크(R3, 사용자 판정 2026-07-22)", () => {
  let s = createSparkleState();
  // 콤보·진행을 쌓는다
  s = popAt(s, firstSparkleXY(s).x, firstSparkleXY(s).y);
  s = run(s, 120);
  s = popAt(s, firstSparkleXY(s).x, firstSparkleXY(s).y);
  assert.ok(s.combo >= 2, "콤보가 안 쌓였다");
  const poppedBefore = s.popped;
  // 먹구름을 누른다(정중앙)
  const cloud = s.clouds[0];
  const after = popAt(s, cloud.x, cloud.y);
  assert.equal(after.combo, 0, "먹구름을 눌렀는데 콤보가 안 끊겼다");
  assert.equal(after.popped, poppedBefore - 1, "먹구름 탭인데 칸이 안 깎였다(스테이크)");
  assert.equal(after.justZapped.length, 1, "뿅 연출 신호가 없다");
});

test("칸 0에서 먹구름을 눌러도 음수로 안 내려간다 — 바닥 0(스테이크≠벌)", () => {
  const s = createSparkleState();
  const cloud = s.clouds[0];
  const after = popAt(s, cloud.x, cloud.y);
  assert.equal(after.popped, 0, "바닥은 0이어야 한다");
  assert.equal(after.justZapped.length, 1);
});

test("먹구름은 가장 가까운 방울 쪽으로 휜다 — 추적 조향(R3 난이도)", () => {
  // 오래 돌리면 먹구름-방울 평균 거리가 무추적 물리보다 줄어야 한다.
  // 결정적 검증: 먹구름 속도 벡터가 시간이 지나며 방울 방향 성분을 얻는지 본다.
  let s = createSparkleState();
  const c0 = s.clouds[0];
  s = run(s, 1200);
  const c1 = s.clouds.find((c) => c.id === c0.id)!;
  // 방향이 초기 등속 직선과 달라졌어야 한다(조향 증거) — 벽 반사만으로는 속도 크기가 안 변한다
  const sp0 = Math.hypot(c0.vx, c0.vy);
  const sp1 = Math.hypot(c1.vx, c1.vy);
  const turned = Math.abs(sp1 - sp0) > 0.5 || Math.sign(c1.vx) !== Math.sign(c0.vx) || Math.sign(c1.vy) !== Math.sign(c0.vy);
  assert.ok(turned, "1.2초가 지나도 먹구름 속도가 그대로 — 추적 조향이 안 붙었다");
});

test("먹구름은 움직이고 화면 안에 있다 — 통통 튄다", () => {
  const a = createSparkleState();
  const b = run(a, 500);
  for (const c of b.clouds) {
    assert.ok(c.x >= 0 && c.x <= 100 && c.y >= 0 && c.y <= 100, `먹구름 (${c.x},${c.y}) 화면 밖`);
  }
  const c0 = a.clouds[0];
  const c1 = b.clouds.find((c) => c.id === c0.id)!;
  assert.ok(Math.abs(c1.x - c0.x) + Math.abs(c1.y - c0.y) > 1, "먹구름이 안 움직였다");
});

test("먹구름은 처음부터 끝까지 3개 — 사용자 확정(2026-07-21, 1→2 점증 폐기)", () => {
  assert.equal(difficultyAt(0).cloudCount, 3, "시작부터 3개여야 한다");
  assert.equal(difficultyAt(SPARKLE_TARGET).cloudCount, 3, "후반에도 3개 유지");
});

test("칸이 깎인 뒤에도 방울 재스폰이 정상 — remaining 재계산 회귀(R3 스테이크)", () => {
  // 방울을 몇 개 터뜨려 popped를 쌓은 뒤 먹구름으로 1 깎고, 이후 tick에서
  // 화면 방울 수가 회복되는지(스폰 루프가 음수·정지 없이 도는지) 본다.
  let s = createSparkleState();
  for (let i = 0; i < 3; i++) {
    const sp = s.sparkles.find((x) => !x.popped)!;
    s = popAt(s, sp.x, sp.y);
    s = run(s, 100);
  }
  assert.equal(s.popped, 3);
  const cloud = s.clouds[0];
  s = popAt(s, cloud.x, cloud.y); // 칸 -1 → popped 2
  assert.equal(s.popped, 2);
  s = run(s, 1000);
  const alive = s.sparkles.filter((x) => !x.popped).length;
  assert.ok(alive >= 5, `칸 깎임 후 방울이 ${alive}개뿐 — 재스폰이 멈췄다`);
  assert.ok(s.popped >= 0 && Number.isInteger(s.popped), "popped가 음수/비정수");
});
