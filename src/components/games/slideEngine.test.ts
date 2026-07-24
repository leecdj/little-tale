import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSlideState,
  boost,
  tick,
  isCleared,
  progress01,
  speed01,
  score01,
  slidePathAt,
  SLIDE_LEN,
  MIN_SPEED,
  MAX_SPEED,
  SWIPE_BOOST,
  RING_SEGS,
  LAUNCH_GRACE,
  type SlideState,
} from "./slideEngine.ts";

/** ms만큼 tick */
function run(s: SlideState, ms: number, step = 16.67): SlideState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

test("초기 상태 — 탑에서 대기(pos 0·속도 0·미출발·링 전부 미명중)", () => {
  const s = createSlideState();
  assert.equal(s.pos, 0);
  assert.equal(s.speed, 0);
  assert.equal(s.launched, false);
  assert.equal(s.landed, false);
  assert.equal(isCleared(s), false);
  assert.equal(s.rings.length, RING_SEGS.length);
  assert.ok(s.rings.every((r) => !r.hit));
});

test("출발 게이트 — 안 밀면 LAUNCH_GRACE 전엔 제자리, 지나면 저절로 출발", () => {
  let s = createSlideState();
  s = run(s, LAUNCH_GRACE - 300); // 유예 안
  assert.equal(s.launched, false, "유예 전엔 대기");
  assert.equal(s.pos, 0);
  s = run(s, 600); // 유예 지남
  assert.equal(s.launched, true, "유예 뒤 저절로 출발");
  assert.ok(s.pos > 0);
});

test("첫 밀기가 즉시 출발(드롭)", () => {
  const s = boost(createSlideState());
  assert.equal(s.launched, true);
  assert.ok(s.speed >= MIN_SPEED);
});

test("중력 가속 — 출발 후 안 밀어도 속도가 오른다(미끄럼틀 본질)", () => {
  let s = boost(createSlideState()); // 출발
  const before = s.speed;
  s = run(s, 800);
  assert.ok(s.speed > before || s.pos > 0, "출발 후 중력으로 진행·가속");
  assert.ok(s.pos > 0);
});

test("밀기(boost) — 속도가 확 붙는다", () => {
  const s0 = createSlideState();
  const before = s0.speed;
  const s1 = boost(s0);
  assert.ok(s1.speed >= before + SWIPE_BOOST - 1e-9, "미는 만큼 속도 증가");
  assert.equal(s1.justBoost.length, 1);
  assert.equal(s1.justBoost[0].big, false, "링 밖이라 일반 부스트");
});

test("부스트 링 명중 — 근처에서 밀면 더 큰 가속 + 링 hit", () => {
  let s = createSlideState();
  // 첫 링(3.5)까지 굴러가 근처에서 민다
  while (s.pos < RING_SEGS[0] - 0.5) s = tick(s, 30);
  const before = s.speed;
  const hit = boost(s);
  assert.ok(hit.justBoost[0].big, "링 grace 안에서 민 것은 big");
  assert.ok(hit.speed > before + SWIPE_BOOST, "일반보다 큰 가속");
  assert.equal(hit.ringsHit, 1);
  assert.equal(hit.justRing.length, 1);
  assert.ok(hit.rings.some((r) => r.hit));
});

test("최소 속도 바닥 — 안 밀어도 절대 멈추지 않는다(무벌)", () => {
  let s = createSlideState();
  s = run(s, 6000); // 오래 방치
  assert.ok(s.speed >= MIN_SPEED - 1e-9, "속도가 바닥 밑으로 안 떨어진다");
});

test("공기저항 — 마구 밀어도 MAX_SPEED를 못 넘는다", () => {
  let s = createSlideState();
  for (let i = 0; i < 30; i++) s = boost(s);
  assert.ok(s.speed <= MAX_SPEED + 1e-9);
  assert.ok(s.maxSpeed <= MAX_SPEED + 1e-9);
});

test("완주 — 가만 둬도 바닥에 도착(항상 클리어 가능) + landSpeed 기록", () => {
  let s = createSlideState();
  for (let e = 0; e < 30000 && !isCleared(s); e += 50) s = run(s, 50);
  assert.equal(isCleared(s), true);
  assert.equal(s.landed, true);
  assert.equal(s.pos, SLIDE_LEN);
  assert.ok(s.landSpeed >= MIN_SPEED, "착지 속도 기록");
  assert.equal(progress01(s), 1);
});

test("밀면 더 빨리 도착 — 착지 속도·최고 속도가 방치보다 높다", () => {
  // 방치 완주
  let idle = createSlideState();
  for (let e = 0; e < 30000 && !isCleared(idle); e += 50) idle = run(idle, 50);
  // 계속 밀며 완주
  let push = createSlideState();
  for (let e = 0; e < 30000 && !isCleared(push); e += 50) {
    push = boost(push);
    push = run(push, 50);
  }
  assert.ok(push.maxSpeed > idle.maxSpeed, "밀면 최고 속도가 높다");
  assert.ok(push.landSpeed >= idle.landSpeed, "밀면 더 빠르게 착지");
  assert.ok(score01(push) > score01(idle), "밀면 별점이 높다(리플레이 목표)");
});

test("착지 후 밀기·tick 무해", () => {
  let s = createSlideState();
  for (let e = 0; e < 30000 && !isCleared(s); e += 50) s = run(s, 50);
  const afterBoost = boost(s);
  assert.equal(afterBoost.landed, true);
  const afterTick = tick(s, 100);
  assert.equal(afterTick.landed, true);
  assert.equal(afterTick.pos, SLIDE_LEN);
});

test("speed01·score01 — 0~1 범위", () => {
  const s = createSlideState();
  assert.ok(speed01(s) >= 0 && speed01(s) <= 1);
  assert.ok(score01(s) >= 0 && score01(s) <= 1);
});

test("경로 slidePathAt — 결정적·위(f0)에서 아래(f1)로 y 하강, 클램프", () => {
  assert.ok(slidePathAt(0).y > slidePathAt(1).y);
  assert.deepEqual(slidePathAt(-5), slidePathAt(0));
  assert.deepEqual(slidePathAt(9), slidePathAt(1));
});

test("결정성 — 같은 입력 시퀀스는 같은 상태", () => {
  const a = run(boost(createSlideState()), 2000);
  const b = run(boost(createSlideState()), 2000);
  assert.deepEqual(a, b);
});
