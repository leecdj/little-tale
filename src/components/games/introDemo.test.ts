/**
 * introDemo.test.ts — 진입 시연의 시간·범위 계약.
 *
 * 시연은 **아이의 놀이 시간 앞에 끼어드는 구간**이라, 조용히 길어지거나 조용히 안 끝나면
 * 그대로 이탈이 된다. 여기선 눈으로 못 보는 것 — 경계 시각·발동 조건·게임 전수성 — 만 고정한다.
 * "예쁘게 보이는가"는 브라우저 검증의 몫이다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_ACT_MS,
  DEMO_DIM,
  DEMO_FADE_IN_MS,
  DEMO_FADE_OUT_MS,
  DEMO_MS,
  DEMO_ENABLED_GAMES,
  GESTURE_BY_GAME,
  cycleAt,
  demoFrame,
  introGestureFor,
  pulsesFor,
  shouldShowIntroDemo,
} from "./introDemo.ts";
import type { GameId } from "../../lib/gameSlots.ts";

test("총 길이는 구간의 합이다 — 한 구간만 바꾸고 총합을 안 고치는 사고 방지", () => {
  assert.equal(DEMO_MS, DEMO_FADE_IN_MS + DEMO_ACT_MS + DEMO_FADE_OUT_MS);
  assert.equal(DEMO_MS, 1800, "편집장 선택 ②는 '첫 성공 1회, 약 1.8초'다(2026-08-13)");
});

test("반드시 끝난다 — done이 총 길이에서 참", () => {
  assert.equal(demoFrame(DEMO_MS - 1).done, false);
  assert.equal(demoFrame(DEMO_MS).done, true);
  assert.equal(demoFrame(DEMO_MS + 5000).done, true);
});

test("어둠은 들었다가 완전히 걷힌다 — 시연이 끝났는데 화면이 어두우면 게임이 죽은 것처럼 보인다", () => {
  assert.equal(demoFrame(0).dim, 0, "시작 순간은 0 — 세상이 갑자기 어두워지지 않는다");
  assert.equal(demoFrame(DEMO_FADE_IN_MS).dim, DEMO_DIM, "들고 나면 최대");
  assert.equal(demoFrame(DEMO_FADE_IN_MS + DEMO_ACT_MS).dim, DEMO_DIM, "연기 구간 내내 유지");
  assert.equal(demoFrame(DEMO_MS).dim, 0, "끝나면 0 — 잔여 스크림 금지");
});

test("어둠은 세상을 지우지 않는다 — 절반 미만", () => {
  // 시연의 전제가 "이 세상에서 이걸 하는구나"라, 배경이 안 보이면 시연이 아니라 다른 화면이 된다.
  assert.ok(DEMO_DIM < 0.5, `DEMO_DIM=${DEMO_DIM} — 0.5 이상이면 게임 세상이 사라진다`);
});

test("연기 진행도는 연기 구간에서만 0→1", () => {
  assert.equal(demoFrame(0).act, 0);
  assert.equal(demoFrame(DEMO_FADE_IN_MS).act, 0, "어둠이 다 들기 전엔 연기하지 않는다");
  assert.equal(demoFrame(DEMO_FADE_IN_MS + DEMO_ACT_MS / 2).act, 0.5);
  assert.equal(demoFrame(DEMO_FADE_IN_MS + DEMO_ACT_MS).act, 1);
  assert.equal(demoFrame(DEMO_MS).act, 1, "퇴장 구간에도 1로 머문다(되감기지 않는다)");
});

test("음수·비정상 시각에도 깨지지 않는다", () => {
  const f = demoFrame(-100);
  assert.equal(f.dim, 0);
  assert.equal(f.act, 0);
  assert.equal(f.done, false);
});

test('"한 번 더"로 다시 시작한 판에는 시연이 없다 — 방금 해 본 아이다', () => {
  assert.equal(shouldShowIntroDemo({ runId: 0, reduced: false }), true);
  assert.equal(shouldShowIntroDemo({ runId: 1, reduced: false }), false);
  assert.equal(shouldShowIntroDemo({ runId: 7, reduced: false }), false);
});

test("모션 최소화면 시연이 없다 — 대신 온보딩 맥동 큐가 남는다(유일 경로가 아니다)", () => {
  assert.equal(shouldShowIntroDemo({ runId: 0, reduced: true }), false);
});

test("모든 게임에 제스처가 배정돼 있다 — 새 게임을 추가하고 여기를 빼먹으면 시연이 조용히 빈다", () => {
  // GameId 전수성은 타입이 잡지만, 값이 실제로 5종 안에 있는지는 런타임에서만 확인된다.
  const ALLOWED = new Set(["tap", "tapJump", "tapBeat", "sweep", "push"]);
  const ids = Object.keys(GESTURE_BY_GAME) as GameId[];
  assert.ok(ids.length >= 8, `게임 ${ids.length}종만 배정됐다 — 로스터가 8종이다`);
  for (const id of ids) {
    assert.ok(ALLOWED.has(GESTURE_BY_GAME[id]), `${id}의 제스처 '${GESTURE_BY_GAME[id]}'가 5종 밖이다`);
  }
});

test("비-탭 게임은 탭으로 시연하지 않는다 — 조작을 잘못 가르치면 안 하느니만 못하다", () => {
  assert.equal(GESTURE_BY_GAME.leaf, "sweep", "leaf는 로스터 유일 쓸기다");
  assert.equal(GESTURE_BY_GAME.slide, "push", "slide는 미는 조작이다");
  assert.equal(GESTURE_BY_GAME.dodge, "tapJump", "dodge는 화면 아무 데나 톡 = 폴짝");
});

test("연기가 끝나면 동작이 **완성된 채로** 멈춘다 — 마지막 그림이 리셋이면 안 된다", () => {
  // 실측으로 잡은 회귀(2026-08-13): (act*pulses)%1은 act=1에서 0으로 되감겨
  // 아치가 사라지고 파문이 가장 작게 되돌아간 채 페이드아웃했다.
  for (const g of ["tap", "tapJump", "tapBeat", "sweep", "push"] as const) {
    assert.equal(cycleAt(1, g), 1, `${g}: 연기 종료 시 주기가 되감겼다 — 아이가 보는 마지막이 리셋이 된다`);
  }
});

test("주기는 반복하되 0~1 밖으로 나가지 않는다", () => {
  assert.equal(cycleAt(0, "tapJump"), 0);
  assert.equal(cycleAt(0.25, "tapJump"), 0.5, "2회 반복이면 act 0.25는 첫 주기의 절반");
  assert.equal(cycleAt(0.5, "tapJump"), 0, "act 0.5에서 두 번째 주기가 새로 시작한다");
  assert.equal(cycleAt(0.75, "tapJump"), 0.5);
});

test("쓸기·밀기는 반복하지 않는다 — 한 번의 긴 동작을 토막 내면 제스처가 안 읽힌다", () => {
  assert.equal(pulsesFor("sweep"), 1);
  assert.equal(pulsesFor("push"), 1);
  assert.equal(pulsesFor("tap"), 2);
  assert.equal(pulsesFor("tapJump"), 2);
  assert.equal(pulsesFor("tapBeat"), 3, "박자 탭은 박이 보여야 한다");
});

test("시범 범위 밖 게임은 시연이 null이다 — 편집장 ④ '1엔진 먼저'", () => {
  assert.deepEqual([...DEMO_ENABLED_GAMES], ["dodge"], "범위를 넓혔다면 이 기대값도 같이 고친다");
  assert.equal(introGestureFor("dodge"), "tapJump");
  assert.equal(introGestureFor("sparkle"), null);
  assert.equal(introGestureFor("leaf"), null);
});
