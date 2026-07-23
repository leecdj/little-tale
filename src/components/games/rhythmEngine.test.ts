import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createRhythmState,
  tick,
  tapAt,
  nextBeatAt,
  beatPhase,
  inHitWindow,
  isTapSwallowed,
  beatMsAt,
  isCleared,
  RHYTHM_TARGET,
  BEAT_MS_BASE,
  BEAT_MS_MIN,
  HIT_WINDOW_MS,
  PAD_LEAD_BEATS,
  type RhythmState,
} from "./rhythmEngine.ts";

/** 렌더 애니메이션 길이(RhythmGame HOP_MS/SLIP_MS와 동일 값) — 렌더가 바꾸면 여기도 맞출 것 */
const HOP = 340;
const SLIP = 300;

function run(s: RhythmState, ms: number, step = 16.67): RhythmState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 다음 정점 시각까지 진행한 뒤 정확히 탭 — 성공 경로 헬퍼 */
function stepOnce(s: RhythmState): RhythmState {
  const due = nextBeatAt(s);
  const out = run(s, Math.max(0, due - s.t - 8));
  return tapAt(out);
}

test("첫 비트는 리드타임 뒤에 온다 — 아이가 리듬을 눈으로 먼저 본다(무언어 온보딩)", () => {
  const s = createRhythmState();
  assert.equal(nextBeatAt(s), BEAT_MS_BASE * PAD_LEAD_BEATS);
});

test("정점 창 안 탭 = 스텝 +1 · 콤보 +1", () => {
  const s = stepOnce(createRhythmState());
  assert.equal(s.steps, 1);
  assert.equal(s.combo, 1);
  assert.equal(s.justStepped.length, 1, "폴짝 연출 신호가 없다");
});

test("창 밖 탭 = 미스 — 칸 -1(바닥 0)·콤보 끊김, 비트는 안 소비(재도전 가능)", () => {
  let s = stepOnce(createRhythmState());
  s = stepOnce(s);
  assert.equal(s.steps, 2);
  const lastBefore = s.lastBeatAt;
  // 정점에서 멀찍이(창 밖) 탭
  s = tapAt(run(s, 80));
  assert.equal(s.steps, 1, "미스인데 칸이 안 깎였다(스테이크)");
  assert.equal(s.combo, 0, "미스인데 콤보가 안 끊겼다");
  assert.equal(s.justMissed.length, 1, "앗 연출 신호가 없다");
  // 비트 미소비 = lastBeatAt 불변(정확한 정점 시각은 주기 재계산으로 살짝 이동 가능 — 더 관대해지는 방향)
  assert.equal(s.lastBeatAt, lastBefore, "미스가 비트를 소비하면 안 된다");
});

test("시작 돌 관대: 리드 중 이른 탭도 성공 — 첫 탭이 반드시 성공한다(첫 5초 멘탈모델)", () => {
  const early = run(createRhythmState(), 100); // 첫 정점(2400ms)에서 한참 먼 탭
  const s = tapAt(early);
  assert.equal(s.steps, 1, "시작 돌 탭이 미스다 — 첫인상이 벌");
  assert.equal(s.combo, 1);
  assert.equal(s.misses, 0);
  assert.equal(s.justStepped.length, 1, "폴짝 연출 신호가 없다");
  // 그레이스는 비트 그리드를 탭 시각으로 재앵커 — 빛이 새 돌에서 다시 출발한다
  assert.equal(s.lastBeatAt, early.t, "그리드 재앵커가 안 됐다");
  assert.equal(nextBeatAt(s), early.t + beatMsAt(1), "다음 정점이 재앵커 기준이 아니다");
});

test("관대는 시작 돌뿐 — 둘째 돌부터 창 밖 탭은 기존대로 미스(리듬 학습 불변)", () => {
  const s = tapAt(run(stepOnce(createRhythmState()), 60)); // steps 1에서 창 밖 탭
  assert.equal(s.steps, 0, "둘째 돌 미스가 칸을 안 깎았다");
  assert.equal(s.misses, 1);
});

test("바닥 0은 구조로 보장 — 0으로 미끄러져 돌아와도 시작 돌은 언제나 친절하다", () => {
  let s = tapAt(run(stepOnce(createRhythmState()), 60)); // 1 → 미스 → 0
  assert.equal(s.steps, 0);
  assert.equal(s.misses, 1);
  s = tapAt(run(s, 30)); // 0에서 다시 창 밖 탭 — 미스가 아니라 그레이스 성공
  assert.equal(s.steps, 1, "재출발 탭이 또 벌을 받았다");
  assert.equal(s.misses, 1, "시작 돌에서 미스가 늘었다 — 구조 보장 실패");
});

test("안 누르면 페널티 없음 — 비트가 조용히 지나가고 콤보만 끊긴다(기다림 허용)", () => {
  let s = stepOnce(createRhythmState());
  const stepsBefore = s.steps;
  // 다음 비트를 통째로 지나쳐 보낸다
  s = run(s, beatMsAt(s.steps) + HIT_WINDOW_MS + 100);
  assert.equal(s.steps, stepsBefore, "안 눌렀는데 칸이 깎였다");
  assert.equal(s.combo, 0, "지나간 비트는 콤보를 끊는다");
  assert.equal(s.misses, 0, "안 누른 건 미스가 아니다");
});

test("RHYTHM_TARGET까지 스텝하면 클리어", () => {
  let s = createRhythmState();
  let guard = 0;
  while (!isCleared(s) && guard++ < 50) s = stepOnce(s);
  assert.ok(isCleared(s), "클리어까지 못 갔다");
  assert.equal(s.steps, RHYTHM_TARGET);
});

test("후반에 비트가 살짝 빨라지되 창/주기 비율이 관대하게 유지된다(4~8세)", () => {
  assert.equal(beatMsAt(0), BEAT_MS_BASE);
  assert.equal(beatMsAt(RHYTHM_TARGET), BEAT_MS_MIN);
  // 최속 구간에도 창(±220ms=440ms)이 주기의 60% 이상 — "읽고 누를 시간"이 남는다
  assert.ok((HIT_WINDOW_MS * 2) / BEAT_MS_MIN >= 0.6, "후반 판정 창이 너무 좁다");
});

test("beatPhase는 정점에서 1로 수렴한다 — 렌더 발판 접근의 공유 스케줄", () => {
  const s = createRhythmState();
  const due = nextBeatAt(s);
  const nearPeak = run(s, due - 10);
  assert.ok(beatPhase(nearPeak) > 0.95, `정점 직전 위상 ${beatPhase(nearPeak)}`);
  // 두 번째 비트부터는 주기 초입 위상이 낮다(직전 정점에서 출발)
  let hit = stepOnce(createRhythmState());
  hit = run(hit, 50);
  assert.ok(beatPhase(hit) < 0.2, `주기 초입 위상 ${beatPhase(hit)}`);
});

test("첫 비트도 발판이 정지 없이 연속 접근한다 — 처음 탭 유도 구간에 죽은 화면 금지", () => {
  const s = createRhythmState();
  const third = run(s, (BEAT_MS_BASE * PAD_LEAD_BEATS) / 3);
  const p = beatPhase(third);
  assert.ok(p > 0.25 && p < 0.45, `리드 1/3 지점 위상 ${p} — 초반 정지(0 고정)면 실패`);
});

test("inHitWindow는 tapAt 성공 판정과 같은 식 — 빛나는데 미스가 불가능", () => {
  const s = createRhythmState();
  const due = nextBeatAt(s);
  const inside = run(s, due - HIT_WINDOW_MS + 40);
  assert.ok(inHitWindow(inside), "창 안인데 신호가 꺼져 있다");
  assert.equal(tapAt(inside).steps, 1, "신호 켜진 순간의 탭이 미스다");
  const outside = run(createRhythmState(), due - HIT_WINDOW_MS - 120);
  assert.ok(!inHitWindow(outside), "창 밖인데 신호가 켜져 있다");
});

test("결정성 — 같은 입력 시퀀스면 같은 상태", () => {
  const a = stepOnce(stepOnce(createRhythmState()));
  const b = stepOnce(stepOnce(createRhythmState()));
  assert.deepEqual(a, b);
});

test("연타 삼킴: 후반 '늦은 성공→이른 성공'을 삼키지 않는다 — 성공할 탭 보존(reviewer FAIL 재현)", () => {
  // steps 6까지 정상 진행 후, 비트 N을 창의 늦은 끝(+165ms)에서 성공
  let s = createRhythmState();
  for (let i = 0; i < 6; i++) s = stepOnce(s);
  assert.equal(s.steps, 6);
  const dueN = nextBeatAt(s);
  s = tapAt(tick(s, dueN + 165 - s.t));
  assert.equal(s.steps, 7, "전제 실패: 늦은 끝 탭이 성공이어야 한다");
  const stepAt = s.t; // 렌더의 콩 시작 시각
  // 다음 비트의 이른 끝(-165ms) — 두 정상 탭의 간격이 콩 애니(340ms)보다 짧은 위험 구간
  const dueN1 = nextBeatAt(s);
  s = tick(s, dueN1 - 165 - s.t);
  assert.ok(s.t - stepAt < HOP, `전제 실패: 간격 ${s.t - stepAt}ms가 콩(${HOP}ms)보다 길다 — 위험 구간이 아님`);
  assert.ok(inHitWindow(s), "전제 실패: 창 안이어야 한다");
  assert.equal(isTapSwallowed(s, stepAt, -9999, HOP, SLIP), false, "성공할 탭이 삼켜졌다 — 성공 무신호는 미스보다 나쁘다");
  assert.equal(tapAt(s).steps, 8, "통과한 탭이 성공이 아니다");
});

test("연타 삼킴: 창 안·시작 돌 탭은 애니 중에도 항상 통과, 창 밖 스트레이만 삼킨다", () => {
  // 창 안 + 미스 직후(25ms) — 재도전 계약 보존
  const inWin = run(createRhythmState(), nextBeatAt(createRhythmState()) - 100);
  assert.ok(inHitWindow(inWin));
  assert.equal(isTapSwallowed(inWin, -9999, inWin.t - 25, HOP, SLIP), false, "창 안 재도전이 삼켜졌다");
  // 시작 돌(steps 0, 창 밖) + 미끄덩 직후 — 그레이스 대상은 절대 안 삼킨다
  const start = run(createRhythmState(), 100);
  assert.ok(!inHitWindow(start));
  assert.equal(isTapSwallowed(start, -9999, start.t - 50, HOP, SLIP), false, "시작 돌 탭이 삼켜졌다");
  // 창 밖 스트레이(steps≥1, 콩 직후) — 이것만 삼킨다(성공→즉시 미스 진자 방지)
  let s = stepOnce(createRhythmState());
  s = run(s, 60); // 창 밖
  assert.ok(!inHitWindow(s));
  assert.equal(isTapSwallowed(s, s.t - 100, -9999, HOP, SLIP), true, "스트레이 탭이 안 삼켜졌다 — 진자 방지 실패");
});

test("미스 후 재점화 — 같은 발판에 다시 도전해 클리어까지 갈 수 있다(교착 없음)", () => {
  let s = stepOnce(createRhythmState());
  s = tapAt(run(s, 60)); // 미스(칸 -1)
  let guard = 0;
  while (!isCleared(s) && guard++ < 60) s = stepOnce(s);
  assert.ok(isCleared(s), "미스 후 클리어 불가 — 교착");
});
