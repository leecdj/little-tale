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
  sparkleMotionStep,
  type SparkleState,
  type Sparkle,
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
  // 결정적 구성: 방울 3개를 위쪽(y=80)에 모으고 먹구름을 아래(50,20)에서 수평 이동시킨다.
  // 조향이 있으면 vy가 방울 쪽(+y) 성분을 얻는다. (거리 60 — R4 근접 컷오프와 간섭 없음)
  let s = createSparkleState();
  const keep = s.sparkles.slice(0, 3).map((x) => x.id);
  s = {
    ...s,
    sparkles: s.sparkles.map((sp, i) =>
      keep.includes(sp.id) ? { ...sp, x: 48 + i * 2, y: 80, vx: 0, vy: 0 } : { ...sp, popped: true },
    ),
    clouds: [{ ...s.clouds[0], x: 50, y: 20, vx: 15, vy: 0 }],
  };
  const after = run(s, 600);
  assert.ok(after.clouds[0].vy > 2, `조향 후 vy=${after.clouds[0].vy.toFixed(2)} — 방울 쪽(+y)으로 안 휘었다`);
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

test("끝판(남은 방울 ≤2)에는 추적이 꺼진다 — 교착 방지(R4)", () => {
  // 마지막 방울에 먹구름 3개가 몰려 겹치면 "실패해야 새 방울이 생기는" 역설로 클리어 불가(실플레이).
  let s = createSparkleState();
  // 2개만 남기고 popped 처리(칸 카운트와 무관 — alive 수만 만든다)
  const aliveIds = s.sparkles.filter((x) => !x.popped).slice(0, 2).map((x) => x.id);
  s = { ...s, sparkles: s.sparkles.map((sp) => (aliveIds.includes(sp.id) ? sp : { ...sp, popped: true })), popped: SPARKLE_TARGET - 2 };
  const speeds0 = s.clouds.map((c) => Math.hypot(c.vx, c.vy));
  const after = run(s, 800);
  after.clouds.forEach((c, i) => {
    const spd = Math.hypot(c.vx, c.vy);
    assert.ok(Math.abs(spd - speeds0[i]) < 1e-6, `끝판인데 먹구름 ${c.id} 속도가 변했다(${speeds0[i].toFixed(2)}→${spd.toFixed(2)}) — 추적이 안 꺼짐`);
  });
});

test("방울에 겹칠 만큼 가까우면 조향을 멈춘다 — 캠핑 방지(R4)", () => {
  let s = createSparkleState();
  const sp = s.sparkles.find((x) => !x.popped)!;
  // 먹구름을 방울 바로 옆(반지름 합 이내)에 붙인다
  s = { ...s, clouds: [{ ...s.clouds[0], x: sp.x + 2, y: sp.y }] };
  const spd0 = Math.hypot(s.clouds[0].vx, s.clouds[0].vy);
  const after = tick(s, 16.67);
  const spd1 = Math.hypot(after.clouds[0].vx, after.clouds[0].vy);
  assert.ok(Math.abs(spd1 - spd0) < 1e-6, `겹침 거리인데 가속했다(${spd0.toFixed(3)}→${spd1.toFixed(3)}) — 방울 위에 눌러앉는다`);
});

test("끝판 오탭으로 추적이 재점화돼도 클리어에 도달한다 — 재점화 안전 여백 고정(R5)", () => {
  // R4 리뷰 지적: 끝판(추적 OFF)에서 먹구름 오탭 → popped -1 → 방울 3개로 재보충 → 추적 재점화.
  // 이 순환이 교착으로 돌아가지 않음을 회귀로 고정한다(임계값·스테이크 튜닝이 깨면 여기서 잡힘).
  let s = createSparkleState();
  let guard = 0;
  while (s.popped < SPARKLE_TARGET - 2 && guard++ < 3000) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (sp) s = popAt(s, sp.x, sp.y);
    else s = run(s, 30);
  }
  assert.equal(s.popped, SPARKLE_TARGET - 2, "끝판 진입 실패");
  const cloud = s.clouds[0];
  s = popAt(s, cloud.x, cloud.y); // 오탭 — 칸 -1, 재보충, 추적 재점화
  assert.equal(s.popped, SPARKLE_TARGET - 3);
  s = run(s, 300);
  guard = 0;
  while (!isCleared(s) && guard++ < 3000) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (sp) s = popAt(s, sp.x, sp.y);
    else s = run(s, 30);
  }
  assert.ok(isCleared(s), "재점화 후 클리어 불가 — 끝판 교착 재발");
});

// ─────────────────────────── [ST-G G-4] 목표물 거동 프리셋 ───────────────────────────

/** 중앙(벽 무관)의 반짝이 — 거동 단위 테스트용 */
function centerSparkle(vx: number, vy: number): Sparkle {
  return { id: 1, x: 50, y: 50, vx, vy, popped: false, phase: 0, big: false };
}

/** 거동별 오토플레이 — 매 프레임 가장 가까운 반짝이를 톡(완주 가능성) */
function autoPlaySparkle(motion: "bounce" | "drift" | "spiral", maxMs = 60000, step = 16.67): SparkleState {
  let s = createSparkleState({ motion });
  for (let e = 0; e < maxMs && !isCleared(s); e += step) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (sp) s = popAt(s, sp.x, sp.y);
    s = tick(s, step);
  }
  return s;
}

test("기본 거동은 bounce (회귀)", () => {
  assert.equal(createSparkleState().motion, "bounce");
  assert.equal(createSparkleState({ motion: "drift" }).motion, "drift");
});

test("drift는 bounce보다 수평 이동이 느리다(속도 절반)", () => {
  const sp = centerSparkle(24, 0);
  const b = sparkleMotionStep(sp, "bounce", 0.05, 100);
  const d = sparkleMotionStep(sp, "drift", 0.05, 100);
  assert.ok(Math.abs(d.x - 50) < Math.abs(b.x - 50), "drift가 bounce만큼 빠르다(차별 실패)");
});

test("spiral은 속도 벡터가 회전한다(곡선 — 직선 bounce와 다름)", () => {
  const sp = centerSparkle(20, 0); // 오른쪽으로 진행
  const b = sparkleMotionStep(sp, "bounce", 0.05, 100);
  const p = sparkleMotionStep(sp, "spiral", 0.05, 100);
  const angB = Math.atan2(b.vy, b.vx);
  const angP = Math.atan2(p.vy, p.vx);
  assert.ok(Math.abs(angB) < 1e-9, "bounce는 방향 유지여야");
  assert.ok(Math.abs(angP) > 1e-3, "spiral인데 속도 방향이 안 휜다");
});

test("세 거동 전부 완주 가능(판정 불변 — 5축 #2)", () => {
  for (const motion of ["bounce", "drift", "spiral"] as const) {
    assert.ok(isCleared(autoPlaySparkle(motion)), `${motion} 거동이 완주 불가`);
  }
});

test("거동은 결정적 — 같은 입력 시퀀스면 같은 상태", () => {
  const a = run(createSparkleState({ motion: "spiral" }), 500);
  const b = run(createSparkleState({ motion: "spiral" }), 500);
  assert.deepEqual(a, b);
});

// ─────────────────────────── [ST-G G-5] 2단 팝(큰 방울 분열) ───────────────────────────

test("기본은 큰 방울 없음(회귀) — twoStage 프리셋만", () => {
  const s = createSparkleState();
  assert.equal(s.twoStage, false);
  assert.equal(s.sparkles.some((sp) => sp.big), false, "twoStage 아닌데 큰 방울이 있다");
});

test("twoStage — 큰 방울이 섞여 있다", () => {
  const s = createSparkleState({ twoStage: true });
  assert.equal(s.twoStage, true);
  assert.ok(s.sparkles.some((sp) => sp.big), "twoStage인데 큰 방울이 없다");
  assert.ok(s.sparkles.some((sp) => !sp.big), "전부 큰 방울이면 안 된다(섞여야)");
});

test("큰 방울을 터뜨리면 작은 2개로 분열(연쇄) — 산물은 작다", () => {
  let s = createSparkleState({ twoStage: true });
  const big = s.sparkles.find((sp) => sp.big && !sp.popped)!;
  const aliveBefore = s.sparkles.filter((sp) => !sp.popped).length;
  const idsBefore = new Set(s.sparkles.map((sp) => sp.id));
  s = popAt(s, big.x, big.y);
  const aliveAfter = s.sparkles.filter((sp) => !sp.popped);
  assert.equal(aliveAfter.length, aliveBefore - 1 + 2, "큰 방울 분열이 +2가 아니다");
  const born = aliveAfter.filter((sp) => !idsBefore.has(sp.id));
  assert.equal(born.length, 2, "분열 산물이 2개가 아니다");
  assert.ok(born.every((sp) => !sp.big), "분열 산물이 또 크다(무한 분열 위험)");
  // 산물은 큰 방울 자리 근처에서 태어난다
  assert.ok(born.every((sp) => Math.abs(sp.x - big.x) < 1 && Math.abs(sp.y - big.y) < 1), "산물이 엉뚱한 자리");
});

test("작은 방울(분열 산물·일반)을 터뜨리면 분열 안 한다", () => {
  let s = createSparkleState({ twoStage: true });
  const small = s.sparkles.find((sp) => !sp.big && !sp.popped)!;
  const aliveBefore = s.sparkles.filter((sp) => !sp.popped).length;
  s = popAt(s, small.x, small.y);
  const aliveAfter = s.sparkles.filter((sp) => !sp.popped).length;
  assert.equal(aliveAfter, aliveBefore - 1, "작은 방울인데 분열했다");
});

test("2단 팝도 클리어 목표는 SPARKLE_TARGET 그대로 — 난이도 회귀 없음", () => {
  let s = createSparkleState({ twoStage: true });
  let guard = 0;
  while (!isCleared(s) && guard < 3000) {
    const sp = s.sparkles.find((x) => !x.popped);
    if (sp) s = popAt(s, sp.x, sp.y);
    else s = run(s, 30);
    guard++;
  }
  assert.ok(isCleared(s), "twoStage 완주 불가");
  assert.equal(s.popped, SPARKLE_TARGET, `팝 총량 ${s.popped} ≠ 목표(회귀)`);
});

test("2단 팝 결정성 — 같은 입력이면 같은 상태", () => {
  const a = createSparkleState({ twoStage: true });
  const b = createSparkleState({ twoStage: true });
  const big = a.sparkles.find((sp) => sp.big)!;
  assert.deepEqual(popAt(a, big.x, big.y), popAt(b, big.x, big.y));
});
