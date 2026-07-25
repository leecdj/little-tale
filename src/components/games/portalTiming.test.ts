import test from "node:test";
import assert from "node:assert/strict";
import { PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_REDUCED_MS, poolFraction, RIPPLE, CARD_EXIT } from "./portalTiming.ts";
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

// ── [겹침 제거 2026-07-26] 카드는 구멍이 열리기 전에 사라진다 ──
// 사고: 카드 퇴장(500~1060ms)이 구멍 열림(500ms~)과 **560ms 겹쳐**, 드러난 게임 위에
// 반투명 카드가 얹혔다(사용자 판정 "게임 배경이랑 카드랑 겹쳐서 나오는 구간이 있더라").
// 두 값이 서로 다른 파일·다른 애니메이션이라 눈으로만 보면 또 어긋난다 — 불변식으로 고정한다.

test("카드는 구멍이 열리기 전에 완전히 사라진다 — 겹침 창 0", () => {
  const cardGone = CARD_EXIT.times[CARD_EXIT.times.length - 1];
  const holeOpens = poolFraction();
  assert.ok(
    cardGone <= holeOpens + 1e-9,
    `카드가 ${(cardGone * PORTAL_MS).toFixed(0)}ms에 사라지는데 구멍은 ${(holeOpens * PORTAL_MS).toFixed(0)}ms에 열린다 — 겹친다`,
  );
  assert.equal(CARD_EXIT.opacity[CARD_EXIT.opacity.length - 1], 0, "마지막 키프레임이 완전 투명이 아니다");
});

test("카드 퇴장 키프레임은 단조 감소 — 다시 나타나지 않는다", () => {
  for (let i = 1; i < CARD_EXIT.opacity.length; i++) {
    assert.ok(CARD_EXIT.opacity[i] <= CARD_EXIT.opacity[i - 1], `opacity가 ${i}번째에서 다시 올라간다`);
  }
  for (let i = 1; i < CARD_EXIT.times.length; i++) {
    assert.ok(CARD_EXIT.times[i] > CARD_EXIT.times[i - 1], `times가 ${i}번째에서 역행한다`);
  }
});

test("카드 퇴장은 뜸(anticipation) 안에서 끝난다 — 파문 구간을 침범하지 않는다", () => {
  assert.ok(
    CARD_EXIT.times.every((t) => t <= poolFraction() + 1e-9),
    "카드 키프레임이 뜸 구간을 넘어간다",
  );
});
