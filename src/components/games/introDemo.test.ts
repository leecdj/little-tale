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
  DEMO_BLUR_PX,
  DEMO_DIM,
  DEMO_FADE_IN_MS,
  DEMO_FADE_OUT_MS,
  DEMO_MS,
  AUTHORED_SCENES,
  DEMO_ENABLED_GAMES,
  DEMO_BEAT_PADS,
  DEMO_TAP_POS,
  DEMO_TAP_STEPS,
  demoTapIndex,
  DEMO_WINDOWS,
  GESTURE_BY_GAME,
  cycleAt,
  demoElapsedMs,
  demoFrame,
  demoHopY,
  demoObstacleX,
  demoBeatHeroAt,
  demoPushAt,
  DEMO_PUSH,
  demoBeatLightAt,
  demoTapCue,
  introGestureFor,
  pulsesFor,
  shouldShowIntroDemo,
} from "./introDemo.ts";
import { gameStageCopy } from "./gameStageCopy.ts";
import { GAME_OPEN_MS, DEMO_START_DELAY_MS } from "./gameStageTiming.ts";
import type { GameId } from "../../lib/gameSlots.ts";

test("총 길이는 구간의 합이다 — 한 구간만 바꾸고 총합을 안 고치는 사고 방지", () => {
  // ⚠️ 어둠 램프(DEMO_FADE_IN_MS)는 **합에 안 들어간다** — 연기 앞이 아니라 연기 위로 겹쳐
  //    든다(발견 1-2 · 편집장 채택 2026-08-14). 종전엔 그 300ms가 죽은 박이었다.
  assert.equal(DEMO_MS, DEMO_ACT_MS + DEMO_FADE_OUT_MS);
  assert.ok(
    DEMO_FADE_IN_MS > 0 && DEMO_FADE_IN_MS < DEMO_ACT_MS,
    "램프가 0이면 세상이 열리는 순간 스크림이 하드컷으로 튄다",
  );
  assert.equal(DEMO_MS, 3900, "연기 3400(편집장 2026-08-13) + 차례 넘김 500");
  assert.ok(DEMO_MS < 4000, "발견 1-2의 값어치는 총 진입이 **줄어든다**는 것이다 — 늘리려면 판정부터");
});

test("연기 1회가 아이가 좇을 수 있는 길이다 — 반복 회수를 줄이지 말고 속도를 늦춘다", () => {
  // "장애물이 온다 → 톡 → 뛴다 → 지나간다" 네 사건을 1회 안에 보여준다.
  // 어른에게 적당한 속도가 아이에겐 빠르다(편집장 판정). 사건당 최소 250ms는 확보한다.
  const perRepeat = DEMO_ACT_MS / pulsesFor("tapJump");
  assert.ok(perRepeat >= 1000, `1회 연기가 ${perRepeat}ms — 4~8세가 네 사건을 좇기엔 짧다`);
  assert.ok(perRepeat / 4 >= 250, `사건 하나당 ${Math.round(perRepeat / 4)}ms — 아동 반응 창보다 짧다`);
});

test("반드시 끝난다 — done이 총 길이에서 참", () => {
  assert.equal(demoFrame(DEMO_MS - 1).done, false);
  assert.equal(demoFrame(DEMO_MS).done, true);
  assert.equal(demoFrame(DEMO_MS + 5000).done, true);
});

test("어둠은 들었다가 완전히 걷힌다 — 시연이 끝났는데 화면이 어두우면 게임이 죽은 것처럼 보인다", () => {
  assert.equal(demoFrame(0).dim, 0, "시작 순간은 0 — 세상이 갑자기 어두워지지 않는다");
  assert.equal(demoFrame(DEMO_FADE_IN_MS).dim, DEMO_DIM, "들고 나면 최대");
  assert.equal(demoFrame(DEMO_ACT_MS).dim, DEMO_DIM, "연기 구간 내내 유지");
  assert.equal(demoFrame(DEMO_MS).dim, 0, "끝나면 0 — 잔여 스크림 금지");
});

test("연기는 어둠을 기다리지 않는다 — 죽은 박 0 (발견 1-2)", () => {
  // 실측 2026-08-14: 시연 등장 4,142ms → 첫 장면 4,441ms. 그 299ms 동안 화면엔 아무 일도
  // 없었고, "주변을 눌러 시선을 남긴다"는 일은 직전까지 포털 덮개가 이미 하고 있었다.
  assert.ok(demoFrame(1).act > 0, "t=1ms에 이미 연기가 시작돼 있어야 한다");
  assert.ok(demoFrame(DEMO_FADE_IN_MS / 2).dim > 0, "어둠은 그 위로 겹쳐 든다");
});

test("어둠은 세상을 지우지 않는다 — 절반 미만", () => {
  // 시연의 전제가 "이 세상에서 이걸 하는구나"라, 배경이 안 보이면 시연이 아니라 다른 화면이 된다.
  assert.ok(DEMO_DIM < 0.5, `DEMO_DIM=${DEMO_DIM} — 0.5 이상이면 게임 세상이 사라진다`);
});

test("연기 진행도는 연기 구간에서만 0→1", () => {
  assert.equal(demoFrame(0).act, 0);
  assert.equal(demoFrame(DEMO_ACT_MS / 2).act, 0.5);
  assert.equal(demoFrame(DEMO_ACT_MS).act, 1);
  assert.equal(demoFrame(DEMO_MS).act, 1, "퇴장 구간에도 1로 머문다(되감기지 않는다)");
});

test("지시형은 **명령이 통하는 창에서만** 뜬다 (발견 2-2)", () => {
  // 오버레이는 onPointerDown={finish}라 연기 중의 탭은 게임에 안 간다. 그 창에서 "눌러 보자"라고
  // 하면 아이의 첫 인과가 결과 없이 끝난다 — 연기 구간의 문구는 중계여야 한다.
  assert.equal(demoFrame(0).handoff, false);
  assert.equal(demoFrame(DEMO_ACT_MS).handoff, false, "연기가 끝나는 그 순간까지는 중계다");
  assert.equal(demoFrame(DEMO_ACT_MS + 1).handoff, true, "걷히기 시작하면 차례를 넘긴다");
  assert.equal(demoFrame(DEMO_MS).handoff, true);
  // 마커로 읽힐 최소 길이 — 300ms로는 어른도 못 읽는다(그래서 500으로 늘렸다)
  assert.ok(DEMO_FADE_OUT_MS >= 450, `차례 넘김 창이 ${DEMO_FADE_OUT_MS}ms — 문구가 스쳐 지나간다`);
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

test("쓸기는 반복하지 않고, 밀기는 반복한다 — 각자 다른 이유", () => {
  // 쓸기는 **한 번의 긴 동작**이라 토막 내면 제스처가 안 읽힌다.
  assert.equal(pulsesFor("sweep"), 1);
  // 밀기는 반대다 — "밀 때마다 간다"가 규칙이라 인과를 2회 보여야 배워진다(1차 실패 원인).
  assert.equal(pulsesFor("push"), 2);
  // tap은 목표물 수와 같다 — 주기 하나가 목표물 하나를 톡 한다(발견 2-1)
  assert.equal(pulsesFor("tap"), DEMO_TAP_STEPS);
  assert.equal(pulsesFor("tapJump"), 2);
  assert.equal(pulsesFor("tapBeat"), 3, "박자 탭은 박이 보여야 한다");
});

test("동시에 움직이는 것은 둘까지 — 손가락 신호가 끝난 뒤에 도약이 시작된다", () => {
  // ui-ux-pro-max · Animation/Excessive Motion(severity High): 한 화면에서 동시에 움직이는
  // 핵심 요소는 1~2개. 장애물은 장면 내내 흐르므로 파문과 도약이 겹치면 3개가 된다.
  assert.ok(
    DEMO_WINDOWS.TAP_END <= DEMO_WINDOWS.HOP_START,
    `파문(~${DEMO_WINDOWS.TAP_END})이 도약(${DEMO_WINDOWS.HOP_START}~)과 겹친다 — 동시 3요소 + 인과 소실`,
  );
  // 겹침이 실제로 0인지 표본으로도 확인한다(창 상수를 고쳐 놓고 함수를 안 고치는 사고 방지)
  for (let i = 0; i <= 100; i++) {
    const c = i / 100;
    const both = demoTapCue(c) > 0 && demoHopY(c) > 0;
    assert.equal(both, false, `c=${c}에서 파문과 도약이 동시에 보인다`);
  }
});

test("인과 순서 — 손가락 신호가 도약보다 먼저 온다(결과가 원인을 앞지르지 않는다)", () => {
  assert.ok(DEMO_WINDOWS.TAP_START < DEMO_WINDOWS.HOP_START, "톡보다 도약이 먼저면 규칙이 안 읽힌다");
});

test("장애물은 주인공이 공중에 있을 때 도착한다 — 시연이 거짓말을 하지 않게", () => {
  // 주인공 x는 HERO_X=22. 장애물이 그 자리에 오는 시점에 hopY > 0이어야 "넘었다"가 참이다.
  let arrival = -1;
  for (let i = 0; i <= 1000; i++) {
    const c = i / 1000;
    if (Math.abs(demoObstacleX(c) - 22) < 0.5) { arrival = c; break; }
  }
  assert.ok(arrival > 0, "장애물이 주인공 자리를 지나가지 않는다 — 궤적 상수를 확인");
  assert.ok(
    demoHopY(arrival) > 0,
    `장애물 도착(c=${arrival})에 주인공이 땅에 있다 — 화면에선 부딪힌 그림이 된다`,
  );
});

test("정지한 판을 블러로 밀어낸다 — 원본 주인공이 시선을 빼앗지 않게", () => {
  // 4~5세 시선추적 연구: 저관련 시각 요소가 시선을 핵심에서 빼앗아 이해를 떨어뜨린다.
  assert.ok(DEMO_BLUR_PX > 0, "블러가 0이면 원본 주인공과 시연 사본이 둘 다 또렷해 둘로 보인다");
  assert.ok(DEMO_BLUR_PX <= 6, "너무 세면 '이 세상에서 이걸 한다'는 전제가 깨진다");
});

test("8게임 전부 시연이 켜져 있다 — slide 복귀(편집장 '미끄럼틀도 시연 넣자')", () => {
  const ids = Object.keys(GESTURE_BY_GAME) as GameId[];
  const off = ids.filter((g) => introGestureFor(g) === null);
  assert.deepEqual(off, [], `시연이 꺼진 게임 ${off.join(", ")} — 범위를 좁혔다면 이 기대값도 같이 고친다`);
});

test("게임마다 자기 제스처의 시연이 붙는다 — 남의 장면이 뜨지 않게", () => {
  assert.equal(introGestureFor("dodge"), "tapJump");
  assert.equal(introGestureFor("leaf"), "sweep");
  assert.equal(introGestureFor("rhythm"), "tapBeat");
  assert.equal(introGestureFor("slide"), "push");
  for (const g of ["sparkle", "echo", "catch", "lure"] as const) {
    assert.equal(introGestureFor(g), "tap", `${g}는 톡 제스처다`);
  }
});

test("켜진 게임의 제스처는 전부 장면이 저작돼 있다 — 빈 오버레이보다 없는 게 낫다", () => {
  // AUTHORED_SCENES가 게이트다. 켜 놓고 장면이 없으면 시연이 **조용히** 안 뜬다.
  const enabled = DEMO_ENABLED_GAMES.map((g) => GESTURE_BY_GAME[g]);
  const unauthored = [...new Set(enabled)].filter((g) => !AUTHORED_SCENES.includes(g));
  assert.deepEqual(
    unauthored,
    [],
    `장면 없는 제스처 ${unauthored.join(", ")}가 켜져 있다 — 그 게임은 시연이 조용히 안 뜬다`,
  );
});

test("징검다리는 **되돌아가지 않는다** — 1차 설계의 순간이동 사고 방지", () => {
  // 편집장 "박자는 이게 시연이 이상해". 원인: 발판 둘 + 3회 반복이라 주기마다 주인공이
  // 출발점으로 순간이동했다 — 아이 눈엔 앞으로가 아니라 **뒤로 튕기는** 그림이었다.
  let prev = -Infinity;
  for (let i = 0; i <= 200; i++) {
    const x = demoBeatHeroAt(i / 200).x;
    assert.ok(x >= prev - 1e-9, `act=${i / 200}에서 주인공이 뒤로 갔다(${prev} → ${x})`);
    prev = x;
  }
  // 끝에는 마지막 발판에 도착해 있어야 한다 — 중간에 멈추면 "건넜다"가 아니다
  assert.equal(Math.round(demoBeatHeroAt(1).x), DEMO_BEAT_PADS[DEMO_BEAT_PADS.length - 1]);
});

test("톡 하는 순간이 화면에 있다 — 빛이 돌에 앉을 때 파문이 터진다", () => {
  // 1차엔 이게 **없어서** 빛과 주인공만 움직이는 = 저절로 굴러가는 장면이 됐다.
  const landings = [];
  for (let i = 0; i <= 400; i++) {
    const l = demoBeatLightAt(i / 400).landing;
    if (l > 0) landings.push(i / 400);
  }
  assert.ok(landings.length > 0, "파문이 한 번도 안 터진다 — '네가 누른다'는 신호가 없다");
  // 주인공은 빛보다 뒤 — 톡(원인)이 건너감(결과)보다 먼저다
  const firstLand = landings[0];
  assert.ok(
    demoBeatHeroAt(firstLand).x < demoBeatLightAt(firstLand).x + 1e-6,
    "주인공이 빛을 앞질렀다 — 결과가 원인보다 먼저 온다",
  );
});

test("밀기는 **밀 때마다 간다** — 멈춤 없이 흐르면 저절로 떨어지는 그림이 된다", () => {
  // 1차 실패 원인: 한 번에 주욱 미끄러져 아이 동작이 무엇을 일으키는지 안 보였다.
  let held = 0;
  let prevY = Infinity;
  for (let i = 0; i <= 200; i++) {
    const p = demoPushAt(i / 200);
    if (Math.abs(p.y - prevY) < 0.01) held++;       // 멈춰 있는 프레임(= 미는 중)
    assert.ok(p.y <= prevY + 1e-9, `act=${i / 200}에서 주인공이 거꾸로 올라갔다`);
    prevY = p.y;
  }
  assert.ok(held > 20, `멈춤 프레임이 ${held} — 쉼 없이 흐르면 "내가 밀어서 갔다"가 안 읽힌다`);
  // 끝에는 바닥까지 내려와 있어야 한다(중간에 멈추면 "내려갔다"가 미완)
  assert.equal(Math.round(demoPushAt(1).y), DEMO_PUSH.toY);
});

test("미는 손끝은 주인공이 움직이기 **전에** 지나간다 — 인과 순서", () => {
  for (let i = 0; i <= 200; i++) {
    const p = demoPushAt(i / 200);
    assert.ok(!(p.stroke > 0 && p.moving > 0), `act=${i / 200}에서 밀기와 하강이 겹친다`);
  }
});

/**
 * 상한이 언어마다 다른 이유: 12자는 **한글 기준**이다(화면에 잠깐 뜨는 한 줄).
 * 같은 뜻을 영어로 적으면 낱말이 길어 12자에 못 담긴다 — 「Swish! And they gather!」가 23자다.
 * 상한의 목적은 «잠깐 보고 읽힌다»이지 글자 수 자체가 아니므로, 언어별로 그 목적에 맞는 자를 쓴다.
 */
const MAX_LEN: Record<string, number> = { ko: 12, en: 26 };

test("문구는 저작된 장면마다 있고, 짧다 — 두 언어 모두", () => {
  for (const lang of ["ko", "en"]) {
    const copy = gameStageCopy(lang);
    for (const g of AUTHORED_SCENES) {
      const line = copy.demo[g];
      assert.ok(line && line.length > 0, `[${lang}] ${g}에 문구가 없다 — 편집장 "모든 시연에 문구"`);
      assert.ok(
        line.length <= MAX_LEN[lang],
        `[${lang}] ${g} 문구가 ${line.length}자 — 화면에 오래 두고 읽힐 길이가 아니다`,
      );
    }
    // 장면이 없는 제스처는 문구도 비어 있다(안 뜨는 장면에 말만 남기지 않는다)
    assert.ok(copy.demo.push.length > 0, `[${lang}] push 장면이 복귀했으니 문구도 있어야 한다`);
    assert.ok(
      copy.demoHandoff.length > 0 && copy.demoHandoff.length <= MAX_LEN[lang],
      `[${lang}] 차례 넘김도 같은 상한을 지킨다`,
    );
  }
});

test("연기 구간 문구에 **명령이 없다** — 통하지 않는 창에서 시키지 않는다 (발견 2-2)", () => {
  // 오버레이가 탭을 먹는 구간이라, 여기서 "~하자/~해"라고 하면 아이의 첫 인과가 결과 없이 끝난다.
  // 명령형은 `DEMO_HANDOFF` 한 곳에만 산다.
  const ko = gameStageCopy("ko");
  for (const g of AUTHORED_SCENES) {
    assert.ok(
      !/(보자|하자|눌러 |밀어 |쓸어 |해 봐|해봐)/.test(ko.demo[g]),
      `${g} 문구 "${ko.demo[g]}"에 지시형이 남아 있다 — 연기 구간은 중계다`,
    );
  }
  /**
   * 영어는 기계로 «명령형»을 가르기 어렵다 — `Tap!`은 소리이자 동사다. 그래서 저작으로 푼다:
   * 소리를 **겹쳐** 의태어로 읽히게 했다(`Tap tap!`·`Swish!`). 여기서는 그 판정이 흔들리는
   * 신호 하나만 잡는다 — 연기 구간이 아이를 부르면(`you`/`your`) 그건 중계가 아니라 지시다.
   * (부르는 문장은 `demoHandoff` 한 곳에만 산다 — 거기선 탭이 실제로 결과를 낳는다.)
   */
  const en = gameStageCopy("en");
  for (const g of AUTHORED_SCENES) {
    assert.ok(!/\byou(r)?\b/i.test(en.demo[g]), `en ${g} 문구 "${en.demo[g]}"가 아이를 부른다 — 연기 구간은 중계다`);
  }
  assert.match(en.demoHandoff, /\byour\b/i, "차례를 넘기는 말은 아이를 불러야 한다");
});

test("tap은 목표물 셋을 **차례로** 짚는다 — 되돌아가지 않는다 (발견 2-1)", () => {
  assert.equal(DEMO_TAP_POS.length, DEMO_TAP_STEPS);
  assert.equal(demoTapIndex(0), 0);
  assert.equal(demoTapIndex(1), DEMO_TAP_STEPS - 1, "끝에서 마지막 목표물에 머문다(리셋 금지)");
  let prev = -1;
  for (let i = 0; i <= 300; i++) {
    const idx = demoTapIndex(i / 300);
    assert.ok(idx >= prev, `act=${i / 300}에서 순서가 뒤로 갔다(${prev} → ${idx})`);
    assert.ok(idx >= 0 && idx < DEMO_TAP_STEPS, `인덱스 ${idx}가 범위 밖 — 렌더가 undefined를 읽는다`);
    prev = idx;
  }
  // 셋 다 실제로 한 번씩 차례가 온다(하나라도 건너뛰면 "여러 개"가 거짓말이 된다)
  const seen = new Set([...Array(301).keys()].map((i) => demoTapIndex(i / 300)));
  assert.equal(seen.size, DEMO_TAP_STEPS, `차례가 온 목표물 ${seen.size}개 — 셋 다 짚어야 한다`);
});

test("목표물 자리는 화면 안이고 서로 안 겹친다 — 겹치면 '여러 개'가 안 읽힌다", () => {
  for (const p of DEMO_TAP_POS) {
    assert.ok(p.x > 12 && p.x < 88, `x=${p.x}% — 목표물이 화면 가장자리에 붙는다(폭 16%)`);
    assert.ok(p.y > 20 && p.y < 80, `y=${p.y}% — 조각 트래커·문구 대역과 겹친다`);
  }
  for (let i = 0; i < DEMO_TAP_POS.length; i++) {
    for (let j = i + 1; j < DEMO_TAP_POS.length; j++) {
      const dx = Math.abs(DEMO_TAP_POS[i].x - DEMO_TAP_POS[j].x);
      assert.ok(dx >= 16, `목표물 ${i}·${j}의 가로 간격 ${dx}%p — 폭(16%)보다 좁아 겹친다`);
    }
  }
});

// ── [2026-08-28] 시연은 화면이 다 열린 뒤에 시작한다 ──────────────────────
// 아이리스(450ms)로 진입이 짧아지면서 시연이 **열리는 도중에** 돌기 시작했다.
// 아이가 화면을 갖는 순간 연기는 이미 4분의 1이 지나 있었다(편집장 관찰:
// "들어가자마자 시연이 끝나는 경우도 있다"). 뜸 뒤부터 시계가 흐르는지 잠근다.

test("[뜸] 시연 시계는 뜸이 끝난 뒤부터 흐른다 — 그 전에는 0(연기·어둠 없음)", () => {
  assert.equal(demoElapsedMs(0, DEMO_START_DELAY_MS), 0);
  assert.equal(demoElapsedMs(GAME_OPEN_MS, DEMO_START_DELAY_MS), 0, "아이리스가 열리는 동안에는 아직 0이어야 한다");
  assert.equal(demoElapsedMs(DEMO_START_DELAY_MS - 1, DEMO_START_DELAY_MS), 0);
  assert.equal(demoElapsedMs(DEMO_START_DELAY_MS, DEMO_START_DELAY_MS), 0, "뜸이 끝나는 순간이 연기의 t=0이다");
  assert.equal(demoElapsedMs(DEMO_START_DELAY_MS + 300, DEMO_START_DELAY_MS), 300);
});

test("[뜸] 뜸은 아이리스보다 길다 — 안 그러면 열리는 도중에 연기가 시작된다", () => {
  assert.ok(
    DEMO_START_DELAY_MS > GAME_OPEN_MS,
    `뜸 ${DEMO_START_DELAY_MS}ms ≤ 열림 ${GAME_OPEN_MS}ms — 화면이 다 열리기 전에 시연이 돈다`,
  );
});

test("[뜸] 뜸 중 프레임은 어둠도 연기도 없다 — 오버레이는 떠 있되 아무 일도 없다", () => {
  const f = demoFrame(demoElapsedMs(GAME_OPEN_MS, DEMO_START_DELAY_MS));
  assert.equal(f.dim, 0, "뜸 중에 화면이 어두워지면 '시연이 이미 시작됐다'로 읽힌다");
  assert.equal(f.act, 0);
  assert.equal(f.done, false);
});

test("[뜸] 뜸을 안 걸면(0) 종전과 같다 — reduced·데모·검수 경로 회귀 0", () => {
  assert.equal(demoElapsedMs(0, 0), 0);
  assert.equal(demoElapsedMs(1200, 0), 1200);
  // 음수를 넘겨도 시계가 미래에서 시작하지 않는다
  assert.equal(demoElapsedMs(500, -1000), 500);
});

test("[뜸] 뜸은 시연보다 짧다 — 기다림이 본체보다 길면 안 된다", () => {
  assert.ok(
    DEMO_START_DELAY_MS < DEMO_MS,
    `뜸 ${DEMO_START_DELAY_MS}ms ≥ 시연 ${DEMO_MS}ms — 보여주는 시간보다 기다리는 시간이 길다`,
  );
});

test("[뜸] 첫 조작까지의 대기(뜸 + 시연)가 옛 흐름보다 짧다", () => {
  // 옛 흐름 = 포털 4000ms + 시연 DEMO_MS. 아이리스(450ms)로 바꾸면서 줄인 몫을
  // 뜸으로 되돌려 쓰는 것이므로, 합이 옛 값을 넘으면 개편의 목적이 사라진다.
  const OLD_PORTAL_MS = 4000;
  assert.ok(
    DEMO_START_DELAY_MS + DEMO_MS < OLD_PORTAL_MS + DEMO_MS,
    `대기 ${DEMO_START_DELAY_MS + DEMO_MS}ms — 옛 흐름(${OLD_PORTAL_MS + DEMO_MS}ms)보다 길다`,
  );
});
