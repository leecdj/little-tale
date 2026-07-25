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

test("구멍 시작값은 페더를 상쇄해 t=0에 덮개가 완전 불투명하다", () => {
  // 마스크가 `transparent {hole}%, #000 {hole+feather}%`라, hole=0이면 원점에
  // 반지름 feather%짜리 구멍이 남아 파문 전에 게임이 비친다.
  assert.ok(RIPPLE.hole[0] + RIPPLE.feather <= 0, "시작 시 투명 구간이 없어야 한다");
});

test("구멍 끝값은 100을 살짝만 넘긴다 — 그 이상은 화면 밖 이동이라 안 보인다", () => {
  // radial-gradient에서 100% = 원점→가장 먼 모서리. 100에 닿으면 이미 전체 노출이다.
  // 끝값을 과하게 잡으면 파문이 포털 중반에 시각적으로 끝나고 남은 시간은 죽은 구간이 된다
  // (구 155: 58% 지점에서 종료, 842ms 공백 — 2026-07-25 실측).
  const r1 = RIPPLE.hole[1];
  assert.ok(r1 >= 100, "100 미만이면 모서리가 안 드러난다");
  assert.ok(r1 <= 115, `끝값 ${r1}은 과도하다 — 파문이 포털 끝보다 훨씬 먼저 시각적으로 끝난다`);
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
