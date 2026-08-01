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
  SLIDE_TARGET,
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

// ───────────────────────── GAM-P0-002 회귀 가드 ─────────────────────────
// 게임 감사 2026-08-02: 속도만 5.7배 올리고 트랙 길이(16)를 안 늘려 **잘할수록 게임이 짧아졌다**
// — 신나서 연타 2.28초 / 손 안 댐 9.04초로 4배 역전. 몰입의 보상이 "세상이 빨리 사라짐"이었다.
// 상수를 다시 만질 때 이 성질이 조용히 되돌아오는 걸 막는다. 값이 아니라 **관계**를 고정한다.

/** 지정한 간격으로 계속 밀며 완주시킨다(쿨다운은 렌더 층이 강제하므로 여기선 간격으로 흉내) */
function playToEnd(pushEveryMs: number | null): { secs: number; s: SlideState } {
  let s = createSlideState();
  let sinceBoost = Infinity;
  const step = 16.67;
  for (let e = 0; e < 90000 && !isCleared(s); e += step) {
    if (pushEveryMs !== null && sinceBoost >= pushEveryMs) {
      s = boost(s);
      sinceBoost = 0;
    }
    s = tick(s, step);
    sinceBoost += step;
  }
  return { secs: s.t / 1000, s };
}

test("[GAM-P0-002] 참여 역전 금지 — 열심히 민 아이의 게임이 방치보다 과하게 짧아지지 않는다", () => {
  const spam = playToEnd(110); // 쿨다운 한계로 연타
  const idle = playToEnd(null); // 손 안 댐

  assert.ok(idle.secs > spam.secs, "방치가 더 오래 걸리는 방향 자체는 유지(미는 게 빨라야 조작에 의미가 있다)");
  const ratio = idle.secs / spam.secs;
  assert.ok(
    ratio <= 2.5,
    `역전 배율 ${ratio.toFixed(2)}배 — 잘할수록 게임이 사라진다. ` +
      `감사 시점 3.96배(9.04초 vs 2.28초)에서 유휴 보조로 낮춘 성질이다. GRAVITY_MAX·IDLE_RAMP·SLIDE_LEN을 확인하라.`,
  );
});

test("[GAM-P0-002] 최단 게임 하한 — 마구 연타해도 포털 의식보다 짧게 끝나지 않는다", () => {
  const { secs } = playToEnd(110);
  assert.ok(
    secs >= 4,
    `연타 완주가 ${secs.toFixed(2)}초 — 포털 진입 연출(약 2초)을 열고 이만큼이면 게임이 아니라 연출이다. ` +
      `감사 시점 2.28초. SLIDE_LEN을 줄였거나 MAX_SPEED를 올렸는지 확인하라.`,
  );
});

test("[GAM-P0-002] 유휴 보조 — 손을 안 대는 아이도 '씽~'을 느낀다(방치 최고속이 바닥 근처가 아니다)", () => {
  const { s } = playToEnd(null);
  const mid = (MIN_SPEED + MAX_SPEED) / 2;
  assert.ok(
    s.maxSpeed > mid,
    `방치 최고속 ${s.maxSpeed.toFixed(2)} — 중간값 ${mid} 이하면 안 미는 아이는 그냥 느리게 흘러내린다. ` +
      `감사 시점 2.79(바닥 1.4 바로 위). 안 밀면 슬라이드가 가팔라지는 보조가 죽었는지 확인하라.`,
  );
});

test("[GAM-P0-004] 링은 변별 장치가 아니라 수집 목표 — 보통 속도로 놀면 전부 켜진다", () => {
  const casual = playToEnd(500); // 0.5초에 한 번 = 보통
  assert.equal(
    casual.s.ringsHit,
    SLIDE_TARGET,
    `보통 속도 플레이가 ${casual.s.ringsHit}/${SLIDE_TARGET} — 다른 게임은 전부 목표를 채우고 끝나는데 ` +
      `slide만 미달로 끝나면 아이에겐 실패로 읽힌다. RING_GRACE를 좁혔는지 확인하라(1.5 미만이면 이 성질이 깨진다).`,
  );
});

test("[GAM-P0-004] 목표 수 상수 — 로스터 관행대로 셀 수 있는 목표가 있다", () => {
  assert.equal(SLIDE_TARGET, RING_SEGS.length, "SLIDE_TARGET은 링 개수와 같아야 한다(pip 줄이 이 값을 그린다)");
  assert.ok(SLIDE_TARGET >= 8, "목표가 8칸 미만이면 셀 만한 성취가 안 된다(로스터 최소 = lure 8)");
});
