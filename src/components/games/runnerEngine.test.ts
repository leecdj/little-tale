import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRunnerState,
  tick,
  jump,
  speedFor,
  baseGapFor,
  gapFor,
  jumpHeight,
  HIT_PENALTY,
  RELIEF_AFTER_HITS,
  JUMP_DURATION_MS,
} from "./runnerEngine.ts";

const noRand = () => 0.1; // 결정론 — 항상 rock

/** dt를 16ms로 쪼개 n ms 진행 */
function run(state: ReturnType<typeof createRunnerState>, ms: number, rand = noRand) {
  let s = state;
  for (let t = 0; t < ms; t += 16) s = tick(s, 16, rand);
  return s;
}

test("난이도 곡선(§3.2): 구간별 배속 1.0 → 1.25 → 1.5, 간격은 좁아진다", () => {
  assert.equal(speedFor(0), 1.0);
  assert.equal(speedFor(24.9), 1.0);
  assert.equal(speedFor(25), 1.25);
  assert.equal(speedFor(69.9), 1.25);
  assert.equal(speedFor(70), 1.5);
  assert.equal(speedFor(100), 1.5);
  // 진행할수록 간격이 좁아진다 = 어려워진다
  assert.ok(baseGapFor(0) > baseGapFor(50));
  assert.ok(baseGapFor(50) > baseGapFor(80));
});

test("실패 없음(원칙 ③): 충돌해도 진행도는 절대 음수가 되지 않는다", () => {
  let s = createRunnerState();
  // 진행도가 페널티보다 작은 시점에 강제 충돌시켜도 0 미만 불가
  s = { ...s, progress: 2, obstacles: [{ pos: 3, kind: "rock" }] };
  s = tick(s, 400, noRand); // 3을 넘어가며 충돌 (점프 안 함)
  assert.equal(s.hits, 1);
  assert.ok(s.progress >= 0, `progress=${s.progress} 음수 불가`);
});

test("실패 없음(원칙 ③): 충돌은 진행도를 HIT_PENALTY만큼 되돌릴 뿐 종료시키지 않는다", () => {
  let s = createRunnerState();
  s = { ...s, progress: 50, obstacles: [{ pos: 51, kind: "rock" }], nextSpawnPos: 200 };
  const before = s.progress;
  s = tick(s, 400, noRand);
  assert.equal(s.hits, 1);
  assert.equal(s.justHit, true);
  assert.ok(s.cleared === false, "충돌로 게임이 끝나지 않는다");
  // 전진분 - 페널티. 정확히 페널티만큼만 손해본다.
  const advanced = 400 * (3.0 * 1.25) / 1000;
  assert.ok(Math.abs(s.progress - (before + advanced - HIT_PENALTY)) < 0.01, `progress=${s.progress}`);
});

test("점프로 장애물을 넘으면 충돌하지 않는다", () => {
  let s = createRunnerState();
  s = { ...s, progress: 50, obstacles: [{ pos: 51, kind: "rock" }], nextSpawnPos: 200 };
  s = jump(s);
  // 점프 정점 부근에서 통과
  s = tick(s, 250, noRand);
  assert.equal(s.hits, 0, "점프 중이면 충돌 없음");
  assert.equal(s.justHit, false);
});

test("점프 높이: 지면 0, 정점 1.0, 착지 후 0", () => {
  assert.equal(jumpHeight(null), 0);
  assert.equal(jumpHeight(0), 0);
  assert.ok(Math.abs(jumpHeight(JUMP_DURATION_MS / 2) - 1) < 1e-9, "정점 1.0");
  assert.equal(jumpHeight(JUMP_DURATION_MS), 0);
});

test("공중에서는 다시 점프할 수 없다 (연타로 날 수 없음)", () => {
  let s = jump(createRunnerState());
  const airborne = s.jumpElapsedMs;
  s = tick(s, 100, noRand);
  const before = s.jumpElapsedMs;
  s = jump(s);
  assert.equal(s.jumpElapsedMs, before, "공중 점프 무시");
  assert.equal(airborne, 0);
});

test("4세 안전판: 3회 충돌 시 장애물 간격이 넓어진다(밀도 40% 감소)", () => {
  const normal = gapFor(50, 0);
  const relieved = gapFor(50, RELIEF_AFTER_HITS);
  assert.ok(relieved > normal, `${relieved} > ${normal}`);
  assert.ok(Math.abs(relieved - normal / 0.6) < 1e-9, "간격 1/0.6배");
  // 2회까지는 그대로
  assert.equal(gapFor(50, RELIEF_AFTER_HITS - 1), normal);
});

test("진행도는 100에서 클램프되고 cleared가 선다", () => {
  let s = createRunnerState();
  s = { ...s, progress: 99.5, obstacles: [], nextSpawnPos: 200 };
  s = tick(s, 1000, noRand);
  assert.equal(s.cleared, true);
  assert.equal(s.progress, 100, "100 초과 불가");
  // 클리어 후 tick은 상태를 더 진행시키지 않는다
  const after = tick(s, 1000, noRand);
  assert.equal(after.progress, 100);
  assert.equal(after.cleared, true);
});

test("목표 플레이 시간: 속도 곡선만으로 완주가 25~35초에 든다(§3.1)", () => {
  // 장애물 없이 순수 페이싱만 측정 — 충돌은 별도 테스트가 덮는다
  let s = { ...createRunnerState(), nextSpawnPos: Number.POSITIVE_INFINITY };
  let ms = 0;
  while (!s.cleared && ms < 120_000) {
    s = tick(s, 16, noRand);
    ms += 16;
  }
  assert.equal(s.cleared, true, "완주함");
  assert.equal(s.hits, 0, "장애물 없음");
  assert.ok(ms >= 25_000 && ms <= 35_000, `완주 ${Math.round(ms / 1000)}초 — 25~35초 목표`);
});

test("연타 점프는 무적이 아니다 — 착지 순간의 장애물에는 부딪힌다", () => {
  // 게임에 실력 여지가 있다는 불변식. 연타로 전부 넘길 수 있으면 긴장이 사라진다.
  let s = createRunnerState();
  let ms = 0;
  while (!s.cleared && ms < 120_000) {
    s = jump(s); // 매 프레임 연타
    s = tick(s, 16, noRand);
    ms += 16;
  }
  assert.equal(s.cleared, true, "그래도 완주는 한다(원칙 ③ 실패 없음)");
  assert.ok(s.hits > 0, "연타만으로 무충돌 완주는 불가");
});

test("장애물은 진행도 96 이후에는 생성되지 않는다(마지막 구간은 달리기만)", () => {
  const s = run(createRunnerState(), 40_000);
  for (const o of s.obstacles) {
    assert.ok(o.pos < 96, `장애물 pos=${o.pos}`);
  }
});

test("빠른 프레임 드랍에서도 장애물을 건너뛰지 않는다(구간 교차 판정)", () => {
  let s = createRunnerState();
  s = { ...s, progress: 50, obstacles: [{ pos: 52, kind: "rock" }], nextSpawnPos: 200 };
  // 1000ms 한 방 — 장애물을 훌쩍 지나치는 큰 dt
  s = tick(s, 1000, noRand);
  assert.equal(s.hits, 1, "큰 dt에서도 충돌을 놓치지 않는다");
});
