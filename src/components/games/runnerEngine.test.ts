import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRunnerState,
  tick,
  jump,
  speedFor,
  jumpPeak,
  jumpAirtimeSec,
  CHUNKS,
  pickChunk,
  COYOTE_MS,
  HIT_PENALTY,
  HIT_STOP_MS,
  RELIEF_AFTER_HITS,
  FORK_POS,
  UPPER_LANE_Y,
  type ForkChoices,
  type RunnerState,
} from "./runnerEngine.ts";

const noRand = () => 0.1;
const step = (s: RunnerState, ms: number, rand = noRand) => {
  let cur = s;
  for (let t = 0; t < ms; t += 16) cur = tick(cur, 16, rand);
  return cur;
};

test("난이도 곡선: 구간별 배속 1.0 → 1.25 → 1.5", () => {
  assert.equal(speedFor(0), 1.0);
  assert.equal(speedFor(25), 1.25);
  assert.equal(speedFor(70), 1.5);
});

test("비대칭 중력: 하강이 상승보다 빠르다 (floaty 제거의 핵심)", () => {
  let [s] = jump(createRunnerState());
  let riseMs = 0;
  while (s.vy > 0 && riseMs < 3000) {
    s = tick(s, 16, noRand);
    riseMs += 16;
  }
  let fallMs = 0;
  while (!s.grounded && fallMs < 3000) {
    s = tick(s, 16, noRand);
    fallMs += 16;
  }
  assert.ok(riseMs > 0 && fallMs > 0, `rise=${riseMs} fall=${fallMs}`);
  assert.ok(fallMs < riseMs, `하강(${fallMs}ms)이 상승(${riseMs}ms)보다 빨라야 한다`);
});

test("apex hang: 정점 부근에서 체공이 늘어난다 (Celeste HalfGravThreshold 이식)", () => {
  let [s] = jump(createRunnerState());
  const peak = jumpPeak();
  let nearApexMs = 0;
  let totalMs = 0;
  while (!s.grounded && totalMs < 3000) {
    s = tick(s, 16, noRand);
    totalMs += 16;
    if (s.y > peak * 0.85) nearApexMs += 16;
  }
  // 등가속 포물선이면 상단 15% 구간 체류는 전체의 약 39%(√0.15×2). hang이 있으면 그보다 크다.
  assert.ok(nearApexMs / totalMs > 0.42, `정점 체류 비율 ${(nearApexMs / totalMs).toFixed(2)} — hang이 작동해야 한다`);
});

test("coyote time: 지면을 떠난 직후 100ms 안엔 점프가 먹는다", () => {
  let s = createRunnerState();
  // 강제로 공중에 띄우되 coyote 창 안 (하강 시작 직후)
  s = { ...s, grounded: false, y: 2, vy: -5, airTimeMs: COYOTE_MS - 20 };
  const [jumped, did] = jump(s);
  assert.equal(did, true, "coyote 창 안에서는 점프 성공");
  assert.ok(jumped.vy > 0);

  const late = { ...s, airTimeMs: COYOTE_MS + 50 };
  const [, didLate] = jump(late);
  assert.equal(didLate, false, "창을 넘기면 즉시 점프는 실패(버퍼로 감)");
});

test("jump buffer: 착지 직전 입력이 접지 순간 발사된다", () => {
  let s = createRunnerState();
  s = { ...s, grounded: false, y: 0.4, vy: -180, airTimeMs: 400 };
  const [buffered, did] = jump(s);
  assert.equal(did, false, "공중이라 즉시 점프는 아님");
  assert.ok(buffered.bufferedJumpMs > 0, "버퍼에 저장");
  const after = tick(buffered, 16, noRand);
  assert.ok(after.vy > 0 && !after.grounded, "접지 순간 자동 발사");
});

test("실패 없음(원칙 ③): 충돌해도 진행도는 음수가 되지 않고 게임이 끝나지 않는다", () => {
  let s = createRunnerState();
  s = { ...s, progress: 2, obstacles: [{ pos: 3, kind: "rock" }], stars: [], nextChunkPos: 999 };
  s = tick(s, 400, noRand);
  assert.equal(s.hits, 1);
  assert.ok(s.progress >= 0, `progress=${s.progress}`);
  assert.equal(s.cleared, false);
});

test("충돌은 HIT_PENALTY만큼만 되돌린다", () => {
  let s = createRunnerState();
  s = { ...s, progress: 50, obstacles: [{ pos: 51, kind: "rock" }], stars: [], nextChunkPos: 999 };
  const before = s.progress;
  s = tick(s, 400, noRand);
  const advanced = (400 * (3.0 * 1.25)) / 1000;
  assert.ok(Math.abs(s.progress - (before + advanced - HIT_PENALTY)) < 0.01, `progress=${s.progress}`);
});

test("hit stop: 프리즈 동안 월드가 멈춘다 (충돌을 눈이 등록할 시간)", () => {
  let s = createRunnerState();
  s = { ...s, progress: 50, obstacles: [{ pos: 51, kind: "rock" }], stars: [], nextChunkPos: 999 };
  s = tick(s, 400, noRand);
  assert.equal(s.freezeMs, HIT_STOP_MS, "충돌 시 프리즈 설정");
  const frozenFrom = s.progress;
  const next = tick(s, 16, noRand);
  assert.equal(next.progress, frozenFrom, "프리즈 중엔 전진하지 않는다");
  assert.ok(next.elapsedMs > s.elapsedMs, "시간은 흐른다(연출용)");
});

test("trauma: 충돌 시 올라가고 시간에 따라 0으로 감쇠한다", () => {
  let s: RunnerState = { ...createRunnerState(), progress: 50, obstacles: [{ pos: 50.03, kind: "rock" }], stars: [], nextChunkPos: 999 };
  // 실제 프레임(16ms)으로 진행 — 큰 dt 한 방은 같은 프레임에서 감쇠까지 먹어 현실과 다르다
  s = tick(s, 16, noRand);
  assert.ok(s.justHit, `충돌 발생 (progress=${s.progress.toFixed(3)})`);
  assert.ok(s.trauma > 0.5, `충돌 직후 trauma=${s.trauma.toFixed(2)}`);
  const later = step(s, 2500);
  assert.equal(later.trauma, 0, "충분히 지나면 완전히 0");
});

test("점프로 장애물을 넘으면 충돌하지 않는다", () => {
  let s = createRunnerState();
  s = { ...s, progress: 50, obstacles: [{ pos: 50.6, kind: "rock" }], stars: [], nextChunkPos: 999 };
  [s] = jump(s);
  s = step(s, 200); // 정점 부근에서 통과
  assert.equal(s.hits, 0, "점프 중이면 충돌 없음");
});

test("높은 바위(rockTall)는 낮은 점프로는 못 넘는다 — 장애물 종류가 의미를 갖는다", () => {
  const low = { ...createRunnerState(), progress: 50, y: 10, vy: 0, grounded: false, obstacles: [{ pos: 50.3, kind: "rockTall" as const }], stars: [], nextChunkPos: 999 };
  const hit = tick(low, 100, noRand);
  assert.equal(hit.hits, 1, "높이 10%로는 rockTall을 못 넘는다");

  const high = { ...low, y: 22, obstacles: [{ pos: 50.3, kind: "rockTall" as const }] };
  const ok = tick(high, 100, noRand);
  assert.equal(ok.hits, 0, "높이 22%면 넘는다");
});

test("청크 추첨: 직전 청크는 절대 다시 뽑히지 않는다 (연속 방지 쿨다운)", () => {
  // rand를 극단값으로 고정해도 lastId는 풀에서 제외돼야 한다
  for (const r of [0, 0.5, 0.99]) {
    for (const last of CHUNKS.map((c) => c.id)) {
      const picked = pickChunk({ atPos: 80, hits: 0, forceEasy: false, lastId: last }, () => r);
      assert.notEqual(picked.id, last, `rand=${r}, last=${last} → ${picked.id}`);
    }
  }
});

test("청크 추첨: 난이도 밴드가 진행도에 따라 열린다", () => {
  const early = pickChunk({ atPos: 5, hits: 0, forceEasy: false, lastId: null }, () => 0.99);
  assert.ok(early.difficulty <= 1, `초반 난이도 ${early.difficulty}`);
  const late = pickChunk({ atPos: 80, hits: 0, forceEasy: false, lastId: null }, () => 0.99);
  assert.ok(late.difficulty >= 2, `후반엔 어려운 청크가 열린다 (${late.difficulty})`);
});

test("레벨 리듬: 장애물 간격이 균일하지 않고 종류도 섞인다", () => {
  // 청크 id는 한 tick에 여러 개가 스폰돼 관측이 어렵다 — 실제 산출물(장애물 배치)로 검증한다
  let s = createRunnerState();
  const seen = new Map<number, string>();
  let guard = 0;
  while (s.progress < 92 && guard++ < 5000) {
    s = tick(s, 16, () => (guard * 0.37) % 1);
    for (const o of s.obstacles) seen.set(Math.round(o.pos * 100) / 100, o.kind);
  }
  const positions = [...seen.keys()].sort((a, b) => a - b);
  // 갈림길 앞 16% 구간을 비우면서 스폰 상한이 94 → FORK_POS-16으로 줄었다(의도된 변화)
  assert.ok(positions.length >= 4, `장애물 ${positions.length}개`);

  const kinds = new Set(seen.values());
  assert.ok(kinds.size >= 2, `종류 ${kinds.size}종: ${[...kinds].join(", ")}`);

  const gaps = positions.slice(1).map((p, i) => p - positions[i]);
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const spread = Math.max(...gaps) - Math.min(...gaps);
  // 균일 간격이면 spread ≈ 0 → 학습할 패턴이 없다
  assert.ok(spread > mean * 0.5, `간격 편차 ${spread.toFixed(1)} (평균 ${mean.toFixed(1)}) — 균일하면 지루하다`);
});

test("4세 안전판: 충돌이 누적되면 쉬운 청크만 나온다", () => {
  const s: RunnerState = { ...createRunnerState(), hits: RELIEF_AFTER_HITS, progress: 60, nextChunkPos: 61 };
  const after = tick(s, 16, () => 0.99);
  const used = CHUNKS.find((c) => c.id === after.lastChunkId);
  assert.ok(used, `청크 선택됨: ${after.lastChunkId}`);
  assert.ok((used as { difficulty: number }).difficulty <= 1, `난이도 ${(used as { difficulty: number }).difficulty} — 충돌 누적 시 1 이하`);
});

test("별 아치: 실제 점프 궤적 위에 놓여 최고점이 점프 최고 높이에 가깝다", () => {
  let s = createRunnerState();
  s = step(s, 600, () => 0.2);
  assert.ok(s.stars.length > 0, "별이 생성됨");
  const maxH = Math.max(...s.stars.map((x) => x.h));
  const peak = jumpPeak();
  assert.ok(maxH <= peak + 0.5, `아치 최고 ${maxH.toFixed(1)} <= 점프 최고 ${peak.toFixed(1)}`);
  assert.ok(maxH > peak * 0.6, `아치가 너무 낮으면 점프를 안 가르친다 (${maxH.toFixed(1)})`);
});

test("장애물·별은 진행도 94 이후엔 생성되지 않는다 (마지막은 달리기만)", () => {
  const s = step(createRunnerState(), 40_000, () => 0.4);
  for (const o of s.obstacles) assert.ok(o.pos < 96, `장애물 pos=${o.pos}`);
});

test("목표 플레이 시간: 장애물 없이 완주가 25~35초", () => {
  let s: RunnerState = { ...createRunnerState(), nextChunkPos: Number.POSITIVE_INFINITY };
  let ms = 0;
  while (!s.cleared && ms < 120_000) {
    s = tick(s, 16, noRand);
    ms += 16;
  }
  assert.equal(s.cleared, true);
  assert.ok(ms >= 25_000 && ms <= 35_000, `완주 ${Math.round(ms / 1000)}초`);
});

test("체공 시간이 0.4~0.7초 — 4-8세가 반응할 수 있는 창", () => {
  const air = jumpAirtimeSec();
  assert.ok(air > 0.4 && air < 0.7, `체공 ${air.toFixed(2)}초`);
});

test("소프트락 방지: 부딪힌 장애물은 사라져 같은 바위에 갇히지 않는다", () => {
  // 뒤로 8% 밀리면 방금 부딪힌 장애물을 다시 만나게 된다 — 4세가 영원히 갇힐 수 있다
  let s: RunnerState = { ...createRunnerState(), progress: 50, obstacles: [{ pos: 50.03, kind: "rock" }], stars: [], nextChunkPos: 999 };
  s = tick(s, 16, noRand);
  assert.equal(s.hits, 1, "한 번 부딪힘");
  assert.equal(s.obstacles.length, 0, "부딪힌 장애물은 소비된다");
  // 점프 없이 계속 달려도 다시 부딪히지 않는다
  const later = step(s, 6000);
  assert.equal(later.hits, 1, `충돌은 1회로 끝나야 한다 (실제 ${later.hits}회)`);
  assert.ok(later.progress > 50, "전진이 보장된다");
});

// ─────────────────────────────────────────────────────────────
// 갈림길 — 아이의 선택이 게임 안으로 들어오는 지점
// ─────────────────────────────────────────────────────────────
const FORK: ForkChoices = {
  upper: { id: "adventure.goal.0", label: "성으로" },
  lower: { id: "adventure.goal.1", label: "숲으로" },
};

/** 갈림길 직전까지 달려간 상태 */
function atFork(): RunnerState {
  return { ...createRunnerState(), progress: FORK_POS - 0.05, obstacles: [], stars: [], nextChunkPos: 9999 };
}

test("갈림길: 가만히 있으면 아랫길을 고른다", () => {
  const s = tick(atFork(), 16, noRand, FORK);
  assert.equal(s.justChose, true);
  assert.equal(s.chosenId, FORK.lower.id);
  assert.equal(s.groundY, 0, "아랫길이면 지면 그대로");
});

test("갈림길: 탭해서 떠 있으면 윗길을 고르고 발판이 올라간다", () => {
  let s = atFork();
  [s] = jump(s);
  // 점프 정점 부근까지 올린 뒤 갈림길 통과
  s = { ...s, y: UPPER_LANE_Y + 6, vy: 10 };
  s = tick(s, 16, noRand, FORK);
  assert.equal(s.justChose, true);
  assert.equal(s.chosenId, FORK.upper.id);
  assert.equal(s.groundY, UPPER_LANE_Y, "윗길이면 발판이 올라간다");
});

test("갈림길: 윗길 선택 후 착지 기준이 윗길 지면이 된다 (밑으로 안 떨어진다)", () => {
  let s = atFork();
  [s] = jump(s);
  s = { ...s, y: UPPER_LANE_Y + 6, vy: -50 };
  s = tick(s, 16, noRand, FORK);
  assert.equal(s.groundY, UPPER_LANE_Y);
  // 충분히 시간이 지나도 UPPER_LANE_Y 아래로 내려가지 않는다
  let later = s;
  for (let i = 0; i < 60; i++) later = tick(later, 16, noRand, FORK);
  assert.ok(later.y >= UPPER_LANE_Y - 0.01, `y=${later.y} — 윗길 아래로 떨어지면 안 된다`);
});

test("갈림길: 한 번 고르면 다시 바뀌지 않는다", () => {
  let s = tick(atFork(), 16, noRand, FORK);
  const first = s.chosenId;
  for (let i = 0; i < 30; i++) s = tick(s, 16, noRand, FORK);
  assert.equal(s.chosenId, first, "선택은 확정되면 불변");
  assert.equal(s.justChose, false, "트리거는 1프레임만");
});

test("갈림길: 선택지를 안 주면 아무것도 안 고른다 (기존 러너 모드 보존)", () => {
  const s = tick(atFork(), 16, noRand, null);
  assert.equal(s.chosenId, null);
  assert.equal(s.justChose, false);
});

test("갈림길 앞뒤에는 장애물이 없다 — 선택에 집중시킨다", () => {
  let s = createRunnerState();
  let guard = 0;
  const near: number[] = [];
  while (s.progress < 96 && guard++ < 5000) {
    s = tick(s, 16, () => (guard * 0.37) % 1, FORK);
    for (const o of s.obstacles) if (o.pos > FORK_POS - 16) near.push(o.pos);
  }
  assert.equal(near.length, 0, `갈림길 부근 장애물 ${near.length}개: ${near.slice(0, 3).join(", ")}`);
});

test("윗길 높이는 점프로 닿을 수 있다", () => {
  assert.ok(UPPER_LANE_Y < jumpPeak() - 5, `윗길 ${UPPER_LANE_Y} < 점프 최고 ${jumpPeak().toFixed(1)} — 여유 있게 닿아야 한다`);
});
