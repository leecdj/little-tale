import test from "node:test";
import assert from "node:assert/strict";
import {
  PORTAL_MS, PORTAL_POOL_MS, PORTAL_SPREAD_MS, PORTAL_REDUCED_MS, PORTAL_GATE_MS, PORTAL_SNAP_MS,
  poolFraction, snapSpreadStart, RIPPLE, CARD_EXIT, CARD_EXIT_END_MS, CARD_BREATH_MS, PORTAL_CLOSE_MS,
} from "./portalTiming.ts";
import { __music } from "./gameMusic.ts";

test("포털 길이 = 게임 BGM 정확히 2마디 (이 설계의 근거)", () => {
  assert.equal(PORTAL_MS, __music.BAR * 2 * 1000);
});

test("마디 격자를 벗어나지 않는다 — 3초(1.5마디)였다면 다운비트가 어긋난다", () => {
  const bars = PORTAL_MS / (__music.BAR * 1000);
  assert.equal(bars, Math.round(bars), `${PORTAL_MS}ms는 ${bars}마디 — 정수배가 아니다`);
});

test("뜸 = 1마디(4박), 파문 = 1마디(4박)", () => {
  assert.equal(PORTAL_POOL_MS, __music.BEAT * 4 * 1000);
  assert.equal(PORTAL_SPREAD_MS, PORTAL_MS - PORTAL_POOL_MS);
  assert.equal(PORTAL_SPREAD_MS, __music.BEAT * 4 * 1000);
});

test("8분음표 격자 = BPM 120의 8분음표", () => {
  assert.equal(PORTAL_SNAP_MS, (__music.BEAT / 2) * 1000);
});

// ── [문은 아이가 연다] 대기 창과 스냅 ──

test("대기 창은 카드가 사라진 뒤에 열린다 — 카드 위 탭이 '문 밀기'로 읽히지 않게", () => {
  assert.ok(
    PORTAL_GATE_MS >= CARD_EXIT_END_MS,
    `대기 창 ${PORTAL_GATE_MS}ms인데 카드는 ${CARD_EXIT_END_MS}ms까지 남아 있다`,
  );
  assert.ok(PORTAL_GATE_MS < PORTAL_POOL_MS, "대기 창이 자동 열림과 같거나 늦으면 아이의 차례가 없다");
});

test("스냅은 대기 창 안으로 자르고 8분음표로 올림한다", () => {
  // 성급한 탭 — 무시되지 않고 가장 이른 합법 시각으로 올라간다
  assert.equal(snapSpreadStart(0), PORTAL_GATE_MS);
  assert.equal(snapSpreadStart(600), PORTAL_GATE_MS);
  // 창 안 — 다음 8분음표로 올림
  assert.equal(snapSpreadStart(1001), 1250);
  assert.equal(snapSpreadStart(1250), 1250);
  assert.equal(snapSpreadStart(1251), 1500);
  // 늦은 탭 — 자동 열림 시각을 넘지 않는다
  assert.equal(snapSpreadStart(9999), PORTAL_POOL_MS);
});

test("스냅 결과는 언제나 8분음표 격자 위 — 파문 길이가 상행 음표와 딱 떨어진다", () => {
  for (let t = 0; t <= PORTAL_MS; t += 37) {
    const at = snapSpreadStart(t);
    assert.equal(at % PORTAL_SNAP_MS, 0, `${t}ms → ${at}ms는 격자 밖`);
    assert.ok(at >= PORTAL_GATE_MS && at <= PORTAL_POOL_MS, `${at}ms가 대기 창 밖`);
  }
});

test("스냅은 올림이라 아이가 누르기 전에 열리지 않는다 — 인과가 뒤집히지 않는다", () => {
  for (let t = PORTAL_GATE_MS; t <= PORTAL_POOL_MS; t += 13) {
    assert.ok(snapSpreadStart(t) >= t, `${t}ms 탭인데 문이 ${snapSpreadStart(t)}ms에 열린다`);
  }
});

test("어느 경로로 열려도 도착은 PORTAL_MS 고정 — 게임 BGM 다운비트는 마운트 때 확정된다", () => {
  // startGameMusic()이 takeStartDelay()를 게임 마운트 시점에 소비하므로 나중에 옮길 수 없다.
  // 그래서 "파문 길이 = PORTAL_MS - 릴리즈 시각"이 유일하게 성립 가능한 계약이다.
  for (const tap of [0, 1000, 1100, 1500, 1900, 5000]) {
    const at = snapSpreadStart(tap);
    const spread = PORTAL_MS - at;
    assert.equal(at + spread, PORTAL_MS);
    assert.ok(spread >= PORTAL_SPREAD_MS, "일찍 밀면 파문이 짧아지는 게 아니라 길어진다");
    assert.equal(spread % PORTAL_SNAP_MS, 0, "파문이 8분음표 정수배가 아니면 상행이 안 떨어진다");
  }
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
  const cardGoneMs = CARD_EXIT.times[CARD_EXIT.times.length - 1] * PORTAL_MS;
  // ⚠️ 기준은 poolFraction(자동 열림)이 아니라 **PORTAL_GATE_MS**다 —
  //    아이가 밀면 구멍은 자동 시각보다 최대 1000ms 일찍 열린다. 가장 이른 열림에 대해
  //    겹치지 않아야 불변식이 실제로 성립한다(자동 경로만 재면 탭 경로가 새는 구멍이 생긴다).
  assert.ok(
    cardGoneMs <= PORTAL_GATE_MS + 1e-9,
    `카드가 ${cardGoneMs.toFixed(0)}ms에 사라지는데 문은 빨라야 ${PORTAL_GATE_MS}ms에 열린다 — 겹친다`,
  );
  assert.ok(cardGoneMs <= poolFraction() * PORTAL_MS, "자동 경로에서도 겹치지 않는다");
  assert.equal(CARD_EXIT.opacity[CARD_EXIT.opacity.length - 1], 0, "마지막 키프레임이 완전 투명이 아니다");
});

test("카드 퇴장은 뜸 길이에 매달리지 않는다 — 뜸이 늘어도 카드가 늘어지지 않는다", () => {
  // 옛 times는 `[0,.5,.82,1] × poolFraction`이라 뜸이 2000ms가 되면 카드도 2초에 걸쳐 사라졌다.
  // 지금은 절대 시각(박1 숨 → 박2 소멸)이라 뜸이 얼마가 되든 1000ms에 끝난다.
  assert.equal(CARD_EXIT.times[CARD_EXIT.times.length - 1] * PORTAL_MS, CARD_EXIT_END_MS);
  assert.ok(CARD_EXIT_END_MS < PORTAL_POOL_MS, "카드 소멸이 자동 열림과 같으면 뜸의 뒷부분이 비어 보인다");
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

// ── [삼킴] 출발의 하드컷 제거 — 덮개가 카드 자리에서 자라나 이야기를 덮는다 ──
// 사고: 게임 오버레이가 fixed inset-0 z-50 + 불투명 배경이라 카드를 탭한 **한 프레임**에
// 이야기 화면이 통째로 잘렸다. 도착의 흰 플래시는 진작 없앴는데 출발의 하드컷은 남아 있었다.

test("삼킴은 카드가 사라지기 전에 끝난다 — 카드가 이야기를 덮는 동안의 유일한 주인", () => {
  assert.ok(
    PORTAL_CLOSE_MS <= CARD_EXIT_END_MS,
    `삼킴 ${PORTAL_CLOSE_MS}ms가 카드 소멸 ${CARD_EXIT_END_MS}ms보다 늦으면 문의 주인이 먼저 사라진다`,
  );
  assert.equal(CARD_BREATH_MS, PORTAL_CLOSE_MS, "카드의 숨과 삼킴이 같은 박이 아니다");
});

test("삼킴은 문이 열리기 한참 전에 끝난다 — 덮이지 않은 곳으로 게임이 비치면 순서가 깨진다", () => {
  assert.ok(PORTAL_CLOSE_MS < PORTAL_GATE_MS, "삼킴이 대기 창까지 이어지면 이야기가 아직 보이는 채로 문이 열린다");
});

test("삼킴과 파문은 같은 기하를 쓴다 — 새 기법을 들이지 않는다(안팎만 뒤집는다)", () => {
  // 두 연출 모두 RIPPLE.hole 범위를 그대로 쓴다. 다른 반지름 상수가 생기면
  // 덮이는 원과 열리는 원이 어긋나 "같은 점"이라는 서사가 깨진다.
  assert.ok(RIPPLE.hole[0] + RIPPLE.feather <= 0, "시작 반지름이 페더를 못 덮으면 원점에 구멍이 남는다");
  assert.ok(RIPPLE.hole[1] >= 100, "끝 반지름이 100 미만이면 모서리가 안 덮인다 — 이야기가 귀퉁이에 남는다");
});
