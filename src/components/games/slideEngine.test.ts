import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createSlideState,
  swipeDown,
  tick,
  isCleared,
  progress01,
  litFrac,
  slidePathAt,
  SLIDE_LEN,
  LIGHT_AHEAD,
  MAX_AHEAD,
  DESCEND_PER_SEC,
  COMBO_MAX,
  type SlideState,
} from "./slideEngine.ts";

/** ms만큼 tick */
function run(s: SlideState, ms: number, step = 16.67): SlideState {
  let out = s;
  for (let e = 0; e < ms; e += step) out = tick(out, step);
  return out;
}

/** 계속 쓸면서 내려간다 — 완주 성공 경로 헬퍼(매 프레임 여유 있게 앞을 밝힘) */
function slideToBottom(s: SlideState, maxMs = 30000): SlideState {
  let out = s;
  for (let e = 0; e < maxMs && !isCleared(out); e += 100) {
    if (out.litTo <= out.pos + 1) out = swipeDown(out); // 앞이 곧 어두워지면 밝힌다
    out = run(out, 100);
  }
  return out;
}

test("초기 상태 — pos 0·litTo 0·대기·미클리어", () => {
  const s = createSlideState();
  assert.equal(s.pos, 0);
  assert.equal(s.litTo, 0);
  assert.equal(s.waiting, true);
  assert.equal(isCleared(s), false);
  assert.equal(progress01(s), 0);
});

test("쓸기 — 앞으로 LIGHT_AHEAD 세그먼트가 켜지고 justLit에 기록", () => {
  const s = swipeDown(createSlideState());
  assert.equal(s.litTo, LIGHT_AHEAD);
  assert.equal(s.justLit.length, LIGHT_AHEAD);
  assert.deepEqual(
    s.justLit.map((l) => l.seg),
    [1, 2],
  );
});

test("켜진 길을 타고 내려간다 — pos가 litTo까지만 전진(어두운 곳은 못 넘음)", () => {
  let s = swipeDown(createSlideState()); // litTo=2
  s = run(s, 5000); // 충분히 오래 — litTo=2에서 멈춰야
  assert.equal(s.pos, LIGHT_AHEAD);
  assert.equal(s.waiting, true); // 앞이 어두워 가장자리 대기
});

test("세그먼트를 타고 지나면 반짝 수집 + 콤보 상승(justRide)", () => {
  let s = swipeDown(createSlideState()); // litTo=2
  const seenRide: number[] = [];
  const rideCombo: number[] = [];
  // litTo에 닿는 순간까지만 — 그 뒤엔 대기로 콤보가 끊긴다(별도 테스트에서 검증)
  for (let e = 0; e < 3000 && s.pos < s.litTo; e += 50) {
    s = tick(s, 50);
    for (const r of s.justRide) {
      seenRide.push(r.seg);
      rideCombo.push(r.combo);
    }
  }
  assert.deepEqual(seenRide, [1, 2]); // 두 세그먼트를 순서대로 탐
  assert.deepEqual(rideCombo, [1, 2]); // 콤보가 타는 동안 1→2로 쌓임
  assert.equal(s.sparks, 2);
});

test("스테이크≠벌 — 대기(정지)하면 콤보만 끊기고 진행(pos)은 유지", () => {
  let s = swipeDown(createSlideState()); // litTo=2
  s = run(s, 3000); // pos=2, combo=2, 이후 대기 진입 → combo 0
  assert.equal(s.pos, 2);
  assert.equal(s.combo, 0); // 대기로 콤보 끊김
  assert.equal(s.waiting, true);
  // 다시 쓸면 이어서 내려간다 — 초기화 없음
  s = swipeDown(s); // litTo=4
  s = run(s, 1500);
  assert.ok(s.pos > 2, "다시 쓸면 진행이 이어진다");
});

test("콤보는 COMBO_MAX에서 상한", () => {
  let s = createSlideState();
  s = slideToBottom(s);
  assert.ok(s.combo <= COMBO_MAX);
});

test("완주 — 계속 밝히면 바닥에 도달(항상 클리어 가능)", () => {
  const s = slideToBottom(createSlideState());
  assert.equal(isCleared(s), true);
  assert.ok(s.pos >= SLIDE_LEN);
  assert.equal(progress01(s), 1);
});

test("빛 게이지 litFrac — litTo/SLIDE_LEN", () => {
  let s = createSlideState();
  assert.equal(litFrac(s), 0);
  s = swipeDown(s);
  assert.ok(Math.abs(litFrac(s) - LIGHT_AHEAD / SLIDE_LEN) < 1e-9);
});

test("앞서 켜기 상한(MAX_AHEAD) — 캐릭터가 안 내려오면 그 이상 못 켠다(front-load 방지)", () => {
  let s = createSlideState();
  for (let i = 0; i < 20; i++) s = swipeDown(s); // 제자리에서 아무리 쓸어도
  assert.equal(s.litTo, MAX_AHEAD, "pos 0에서 최대 MAX_AHEAD까지만 켜진다");
  // 캐릭터가 내려오면 상한이 올라가 더 켤 수 있다
  s = run(s, 1500); // pos가 전진
  const before = s.litTo;
  s = swipeDown(s);
  assert.ok(s.litTo > before, "내려온 만큼 앞을 더 켤 수 있다");
});

test("클리어까지 켜면 litTo는 SLIDE_LEN, 클리어 후 쓸기는 무해", () => {
  let s = slideToBottom(createSlideState());
  assert.equal(isCleared(s), true);
  assert.equal(s.litTo, SLIDE_LEN);
  const after = swipeDown(s); // 클리어 후 쓸기
  assert.equal(isCleared(after), true);
  assert.equal(after.litTo, SLIDE_LEN);
});

test("경로 slidePathAt — 결정적·위(f0)에서 아래(f1)로 y 하강, 클램프", () => {
  const top = slidePathAt(0);
  const bottom = slidePathAt(1);
  assert.ok(top.y > bottom.y, "f=0가 화면 위(bottom% 큼), f=1이 아래");
  assert.deepEqual(slidePathAt(-5), slidePathAt(0)); // 클램프
  assert.deepEqual(slidePathAt(9), slidePathAt(1));
  assert.deepEqual(slidePathAt(0.5), slidePathAt(0.5)); // 결정적
});

test("결정성 — 같은 입력 시퀀스는 같은 상태", () => {
  const a = run(swipeDown(createSlideState()), 2000);
  const b = run(swipeDown(createSlideState()), 2000);
  assert.deepEqual(a, b);
});
