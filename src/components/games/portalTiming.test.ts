import test from "node:test";
import assert from "node:assert/strict";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_REDUCED_MS, poolFraction, RIPPLE } from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

test("포털 길이 = 게임 BGM 정확히 1마디 (이 설계의 근거)", () => {
  assert.equal(PORTAL_MS, __music.BAR * 1000);
});

test("뜸 = 정확히 1박, 파문 = 3박", () => {
  assert.equal(PORTAL_POOL_MS, __music.BEAT * 1000);
  assert.equal(PORTAL_SPREAD_MS, PORTAL_MS - PORTAL_POOL_MS);
  assert.equal(PORTAL_SPREAD_MS, __music.BEAT * 3 * 1000);
});

test("poolFraction은 키프레임 times에 그대로 쓸 수 있는 0~1 비율", () => {
  const f = poolFraction();
  assert.ok(f > 0 && f < 1);
  assert.equal(f, PORTAL_POOL_MS / PORTAL_MS);
});

test("구멍은 0에서 시작해 화면을 덮을 만큼 커진다", () => {
  const [r0, r1] = RIPPLE.hole;
  assert.equal(r0, 0, "시작은 닫힌 상태 — 게임이 안 보여야 한다");
  assert.ok(r1 >= 150, "원점이 모서리 쪽이어도 화면을 덮어야 한다");
});

test("밝은 띠 오프셋은 안→밖 순서이고 구멍 바깥에 걸린다", () => {
  const { inner, peak, outer, fade } = RIPPLE.ring;
  assert.ok(inner < peak && peak < outer && outer < fade, "띠 정점이 구멍 가장자리 바깥");
  assert.ok(peak > 0, "정점이 구멍 안쪽이면 띠가 게임을 가린다");
});

test("페더는 양수이고 띠 정점보다 작다 — 경계가 띠에 먹히지 않는다", () => {
  assert.ok(RIPPLE.feather > 0);
  assert.ok(RIPPLE.feather < RIPPLE.ring.fade);
});

test("reduced-motion 문턱은 현행 450ms을 유지한다", () => {
  assert.equal(PORTAL_REDUCED_MS, 450);
});
