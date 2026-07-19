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
  BOMB_PENALTY,
  difficultyAt,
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

// ─────────────────────────────────────────────────────────────
// 폭탄 + 난이도 곡선 (T1.5 — "너무 쉽다" 판정 2026-07-19)
// ─────────────────────────────────────────────────────────────

test("난이도 곡선: 진행할수록 빨라지고 많아지고 폭탄이 늘어난다", () => {
  const early = difficultyAt(0);
  const mid = difficultyAt(Math.floor(POP_TARGET * 0.5));
  const late = difficultyAt(POP_TARGET - 1);

  assert.ok(early.speed < mid.speed && mid.speed < late.speed, "속도 상승");
  assert.ok(early.onScreen <= mid.onScreen && mid.onScreen <= late.onScreen, "개수 증가");
  assert.equal(early.bombRate, 0, "도입 구간엔 폭탄이 없다 — 4세가 규칙을 먼저 배운다");
  assert.ok(mid.bombRate > 0 && late.bombRate > mid.bombRate, "폭탄 비율 상승");
  assert.ok(early.scale >= late.scale, "크기 축소");
});

test("도입 구간에는 폭탄이 안 나온다 — 규칙을 배우기 전에 벌하지 않는다", () => {
  const s = step(createPopState(), 3000, () => 0.001); // rand 최소 = 폭탄 확률 최대
  assert.equal(s.bubbles.some((b) => b.kind === "bomb"), false, "초반 폭탄 0");
});

test("후반에는 폭탄이 나온다", () => {
  let s: PopState = { ...createPopState(), popped: POP_TARGET - 2 };
  s = step(s, 1500, () => 0.001);
  assert.ok(s.bubbles.some((b) => b.kind === "bomb"), "후반 폭탄 생성");
});

test("폭탄을 누르면 진행도가 BOMB_PENALTY만큼 줄고 콤보가 끊긴다", () => {
  let s: PopState = { ...createPopState(), popped: 8, combo: 5 };
  s = { ...s, bubbles: [{ id: 1, x: 50, y: 50, vy: 10, wobble: 0, phase: 0, kind: "bomb", scale: 1 }] };
  const after = popAt(s, 50, 50);
  assert.equal(after.popped, 8 - BOMB_PENALTY);
  assert.equal(after.combo, 0, "콤보 끊김");
  assert.equal(after.bombHits, 1);
  assert.ok(after.justBombed, "연출 트리거");
});

test("실패 없음(원칙 ③): 폭탄을 눌러도 진행도가 음수가 되지 않고 게임이 안 끝난다", () => {
  let s: PopState = { ...createPopState(), popped: 1 };
  s = { ...s, bubbles: [{ id: 1, x: 50, y: 50, vy: 10, wobble: 0, phase: 0, kind: "bomb", scale: 1 }] };
  const after = popAt(s, 50, 50);
  assert.equal(after.popped, 0, "0에서 멈춘다 — '처음부터 다시'가 아니다");
  assert.equal(after.cleared, false);
});

test("폭탄은 클리어를 유발하지 않는다", () => {
  let s: PopState = { ...createPopState(), popped: POP_TARGET - 1 };
  s = { ...s, bubbles: [{ id: 1, x: 50, y: 50, vy: 10, wobble: 0, phase: 0, kind: "bomb", scale: 1 }] };
  const after = popAt(s, 50, 50);
  assert.equal(after.cleared, false);
  assert.equal(after.popped, POP_TARGET - 1 - BOMB_PENALTY);
});

test("폭탄은 축소하지 않는다 — 작아지면 오인 클릭이 억울해진다", () => {
  let s: PopState = { ...createPopState(), popped: POP_TARGET - 1 };
  s = step(s, 2000, () => 0.001);
  const bomb = s.bubbles.find((b) => b.kind === "bomb");
  const good = s.bubbles.find((b) => b.kind !== "bomb");
  if (bomb && good) assert.ok(bomb.scale >= good.scale, `폭탄 ${bomb.scale} >= 일반 ${good.scale}`);
});

test("bombHits는 누적된다 — tick이 리셋하면 안 된다", () => {
  let s: PopState = { ...createPopState(), popped: 8, bombHits: 2 };
  s = tick(s, 16, noRand);
  assert.equal(s.bombHits, 2, "tick이 누적값을 지우면 안 된다");
  assert.equal(s.justBombed, null, "justBombed는 1프레임 트리거라 소거된다");
});
