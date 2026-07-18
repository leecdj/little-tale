import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createPopState,
  tick,
  popAt,
  bubbleX,
  POP_TARGET,
  BUBBLE_R,
  COMBO_WINDOW_MS,
  COMBO_MAX,
  type PopState,
} from "./popEngine.ts";

const noRand = () => 0.5;
const step = (s: PopState, ms: number, rand = noRand) => {
  let cur = s;
  for (let t = 0; t < ms; t += 16) cur = tick(cur, 16, rand);
  return cur;
};

test("화면에 항상 일정 수의 방울이 떠 있다", () => {
  const s = step(createPopState(), 200);
  assert.equal(s.bubbles.length, 5, `방울 ${s.bubbles.length}개`);
});

test("방울은 위로 떠오르고 화면을 벗어나면 사라진다", () => {
  const s0 = step(createPopState(), 100);
  const first = s0.bubbles[0];
  const s1 = tick(s0, 500, noRand);
  const same = s1.bubbles.find((b) => b.id === first.id);
  assert.ok(same && same.y > first.y, "위로 이동");

  // 충분히 오래 두면 처음 방울들은 전부 화면 밖으로 나간다
  const later = step(s0, 20_000);
  assert.equal(later.bubbles.some((b) => b.id === first.id), false, "화면 밖 방울은 제거된다");
  assert.equal(later.bubbles.length, 5, "그래도 항상 채워진다");
});

test("실패 없음(원칙 ③): 놓쳐도 벌점이 없고 게임이 끝나지 않는다", () => {
  const s = step(createPopState(), 20_000);
  assert.equal(s.popped, 0, "하나도 안 터뜨림");
  assert.equal(s.cleared, false, "그래도 끝나지 않는다");
  assert.equal(s.combo, 0);
});

test("탭하면 가장 가까운 방울이 터진다", () => {
  const s0 = step(createPopState(), 100);
  const target = s0.bubbles[0];
  const s1 = popAt(s0, bubbleX(target, s0.elapsedMs), target.y);
  assert.equal(s1.popped, 1);
  assert.equal(s1.bubbles.find((b) => b.id === target.id), undefined, "터진 방울은 사라진다");
  assert.equal(s1.justPopped.length, 1, "연출 트리거");
});

test("빗나가면 아무것도 안 터진다", () => {
  const s0 = step(createPopState(), 100);
  const s1 = popAt(s0, -50, -50);
  assert.equal(s1.popped, 0);
  assert.equal(s1.bubbles.length, s0.bubbles.length);
});

test("조준이 부정확해도 관대하게 판정한다 (4-8세는 3~4mm 빗나간다)", () => {
  const s0 = step(createPopState(), 100);
  const t = s0.bubbles[0];
  // 반지름 바로 바깥을 눌러도 인정된다
  const offset = BUBBLE_R * t.scale * 1.2;
  const s1 = popAt(s0, bubbleX(t, s0.elapsedMs) + offset, t.y);
  assert.equal(s1.popped, 1, "반지름 1.2배 거리도 인정");
});

test("콤보: 창 안에 연속으로 터뜨리면 올라가고, 창을 넘기면 끊긴다", () => {
  let s = step(createPopState(), 100);
  s = popAt(s, bubbleX(s.bubbles[0], s.elapsedMs), s.bubbles[0].y);
  assert.equal(s.combo, 1);
  s = tick(s, 200, noRand);
  s = popAt(s, bubbleX(s.bubbles[0], s.elapsedMs), s.bubbles[0].y);
  assert.equal(s.combo, 2, "창 안이면 이어진다");

  // 창을 넘기면 0으로 끊긴다
  const cooled = step(s, COMBO_WINDOW_MS + 300);
  assert.equal(cooled.combo, 0, "창을 넘기면 콤보 끊김");
});

test("콤보는 상한을 넘지 않는다", () => {
  let s = step(createPopState(), 100);
  for (let i = 0; i < COMBO_MAX + 6; i++) {
    s = popAt(s, bubbleX(s.bubbles[0], s.elapsedMs), s.bubbles[0].y);
    s = tick(s, 100, noRand);
  }
  assert.ok(s.combo <= COMBO_MAX, `combo=${s.combo} <= ${COMBO_MAX}`);
});

test("목표 개수를 채우면 클리어된다", () => {
  let s = step(createPopState(), 100);
  for (let i = 0; i < POP_TARGET; i++) {
    s = popAt(s, bubbleX(s.bubbles[0], s.elapsedMs), s.bubbles[0].y);
    if (!s.cleared) s = tick(s, 60, noRand);
  }
  assert.equal(s.popped, POP_TARGET);
  assert.equal(s.cleared, true);
});

test("클리어 후에는 더 터지지 않는다", () => {
  let s = step(createPopState(), 100);
  for (let i = 0; i < POP_TARGET; i++) {
    s = popAt(s, bubbleX(s.bubbles[0], s.elapsedMs), s.bubbles[0].y);
    if (!s.cleared) s = tick(s, 60, noRand);
  }
  const after = popAt(s, bubbleX(s.bubbles[0] ?? { x: 50, phase: 0, wobble: 0 } as never, s.elapsedMs), 50);
  assert.equal(after.popped, POP_TARGET, "클리어 후 카운트 불변");
});

test("방울은 화면 가장자리에 걸치지 않는다 (손가락이 화면 밖으로 안 나가게)", () => {
  const s = step(createPopState(), 6000, () => Math.random());
  for (const b of s.bubbles) {
    assert.ok(b.x >= BUBBLE_R - 0.01 && b.x <= 100 - BUBBLE_R + 0.01, `x=${b.x.toFixed(1)}`);
  }
});

test("터치 타겟이 충분히 크다 — 390px 화면에서 지름 2cm(약 76px) 이상", () => {
  // NN/g: 어린이 터치 타겟은 2cm × 2cm 이상
  const diameterPx = (BUBBLE_R * 2 * 0.85 * 390) / 100; // 최소 scale 0.85 기준
  assert.ok(diameterPx >= 76, `최소 지름 ${diameterPx.toFixed(0)}px — 2cm(76px) 이상이어야 한다`);
});
