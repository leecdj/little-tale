import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("./GameStage.tsx", import.meta.url), "utf8");

// ── [ADR-0042] 문턱 의식이 없다 — 마운트 즉시 시연/플레이, 연출은 중앙 아이리스 하나 ──

test("[0042] 포털 phase·연출·상수가 남아 있지 않다", () => {
  for (const gone of ['"portal"', "portalTiming", "portalMotes", "PortalVariantFx", "portalVariants", "portalCard", "ripple-cover", "ripple-ring", "ripple-swallow", "portal-pool", "portal-gate", "portal-mote", "world-settle", "pushDoor", "sfxPortalPaper", "sfxPortalPool", "sfxPortalRise", "sfxPortalOpen", "maskImage"]) {
    assert.ok(!SRC.includes(gone), `${gone}이(가) 아직 남아 있다`);
  }
});

test("[0042] 아이리스는 화면 한가운데에서 열린다 — 카드 좌표가 아니라 50% 50%", () => {
  assert.ok(SRC.includes('data-fx="iris-open"'), "아이리스 루트가 없다");
  assert.match(SRC, /clipPath:\s*"circle\(0% at 50% 50%\)"/, "시작 원이 중앙 0%가 아니다");
  assert.match(SRC, /clipPath:\s*"circle\(78% at 50% 50%\)"/, "끝 원이 화면을 다 덮지 않는다(78% = 대각선 반 70.7% + 여유)");
  assert.ok(SRC.includes('from "./gameStageTiming"'), "GAME_OPEN_MS를 gameStageTiming에서 안 가져온다");
  assert.ok(!/const\s+GAME_OPEN_MS\s*=/.test(SRC), "GAME_OPEN_MS를 재선언했다");
});

test("[0042] reduced-motion은 즉시 — initial이 false", () => {
  assert.match(SRC, /initial=\{reduced \? false : \{ clipPath/, "reduced에서 아이리스를 돌린다");
});

test("[0042] 열림 효과음이 없다 — 도착의 소리는 게임 BGM 첫 마디. 닫힘만 남는다", () => {
  assert.ok(SRC.includes("sfxGameClose()"), "닫힘 소리가 사라졌다");
  assert.ok(!SRC.includes("sfxPortalClose"), "옛 이름이 남아 있다");
});

/**
 * [진입 시연 2026-08-13] 시연 구간에도 엔진은 멈춰 있어야 한다.
 *
 * 이게 **폐기 판정과의 경계선**이다. 2026-07-23에 편집장이 없앤 것은 "AI가 첫 판을 대신
 * 플레이"였다("AI가 너무 많이 해내네"). 시연 동안 판이 돌면 — 장애물이 지나가고 방울이
 * 사라지고 시간이 흐르면 — 아이가 시작할 땐 이미 뭔가 진행돼 있다. 그게 정확히 그 폐기 대상이다.
 *
 * 세상은 **보이되 아무것도 진행되지 않아야** 하고, 그래서 되감기도 필요 없다.
 * 이 조건을 지우면 시연이 조용히 Auto-Pilot으로 변한다 — 화면만 봐서는 구분이 안 된다.
 */
test("시연 구간에도 엔진은 멈춘다 — 여기가 'AI가 대신 플레이'와의 경계선이다", () => {
  assert.ok(
    /active=\{phase\s*!==\s*"demo"\}/.test(SRC),
    "시연 중 엔진이 돌면 아이의 판이 이미 진행된 채 시작된다(2026-07-23 폐기 판정 재발)",
  );
});

test("[뜸 2026-08-28] 시연은 아이리스가 다 열린 뒤에 시작한다 — 셸이 뜸을 넘긴다", () => {
  assert.match(
    SRC,
    /startDelayMs=\{reduced \? 0 : DEMO_START_DELAY_MS\}/,
    "시연 뜸을 안 넘긴다 — 450ms 열림 중에 연기가 돌아 '들어가자마자 끝나는' 판이 생긴다",
  );
  const demo = readFileSync(new URL("./GameIntroDemo.tsx", import.meta.url), "utf8");
  assert.match(
    demo,
    /demoElapsedMs\(performance\.now\(\) - start, startDelayMs\)/,
    "시연 시계가 마운트 즉시 흐른다 — 뜸이 무효가 된다",
  );
});

test("[0042] 초기 phase는 마운트에서 정해진다 — 타이머를 기다리지 않는다", () => {
  assert.match(SRC, /useState<GameStagePhase>\(\(\) =>/, "phase 초기값이 lazy initializer가 아니다(포털 타이머 잔재?)");
});

test("주인공을 렌더하는 게임은 정지 중 숨을 쉰다 — active에 묶여 있어야 한다", () => {
  for (const g of ["DodgeGame", "RhythmGame", "SlideGame"]) {
    const src = readFileSync(new URL(`./${g}.tsx`, import.meta.url), "utf8");
    assert.ok(src.includes("ww-idle-breathe"), `${g}: 주인공이 시연 중 얼어붙는다`);
    assert.ok(
      /active \? "" : " ww-idle-breathe"/.test(src),
      `${g}: 숨쉬기가 active에 묶여 있지 않다 — 플레이 중에도 돌면 엔진 모션과 겹친다`,
    );
  }
});

test("숨쉬기는 주인공 래퍼가 아니라 안쪽 img에 걸린다 — 래퍼 transform은 엔진 소유", () => {
  for (const g of ["DodgeGame", "RhythmGame", "SlideGame"]) {
    const src = readFileSync(new URL(`./${g}.tsx`, import.meta.url), "utf8");
    // ⚠️ 줄 단위로 보면 안 된다 — SlideGame은 `<img`와 className이 다른 줄이다.
    //    `[^>]*`는 개행을 넘으므로 여는 태그 안쪽인지를 그대로 잴 수 있다.
    const total = (src.match(/ww-idle-breathe/g) ?? []).length;
    const inImg = (src.match(/<img[^>]*ww-idle-breathe/g) ?? []).length;
    assert.ok(total > 0, `${g}: 숨쉬기가 없다`);
    assert.equal(inImg, total, `${g}: 숨쉬기 ${total}곳 중 ${inImg}곳만 img 안이다 — 나머지는 위치 transform을 덮어쓴다`);
  }
});

// ───────────────── GAM-P0-001 완주 계측 계약 가드 ─────────────────
// 게임 감사 2026-08-02: 게임 계측이 시작·건너뛰기 둘뿐이라 완주율을 셀 수 없었다.
// 완주 이벤트를 넣으면서 **한 가지 함정**이 생긴다 — "다시 하기"가 있어서 그냥 세면
// 완주 > 시작이 되어 비율이 100%를 넘는다. 그 함정을 정적으로 막는다.
// (렌더 테스트가 아니라 소스 가드인 이유는 이 파일 상단 선례와 같다 — React 층이라
//  엔진 유닛테스트 그물 밖이고, 계측은 실패해도 화면이 멀쩡해서 눈으로는 안 보인다.)

test("[GAM-P0-001] 완주를 센다 — 시작·건너뛰기만으로는 완주율이 안 나온다", () => {
  assert.ok(SRC.includes('trackFunnel("game_cleared")'), "완주 계측이 없다 — game_started의 짝이 비었다");
  assert.ok(SRC.includes('trackFunnel("game_skipped")'), "건너뛰기 계측이 사라졌다");
});

test("[GAM-P0-001] 완주는 슬롯당 1회 — '다시 하기'로 완주율이 100%를 넘지 않는다", () => {
  const guardIdx = SRC.indexOf("clearTrackedRef.current = true");
  const trackIdx = SRC.indexOf('trackFunnel("game_cleared")');
  assert.ok(guardIdx > 0, "1회성 ref 가드가 없다 — handleReplay가 완주를 여러 번 세게 된다");
  assert.ok(
    trackIdx > guardIdx,
    "완주 계측이 1회성 가드보다 앞이다 — 가드를 통과하기 전에 세면 다시 하기마다 중복 집계된다",
  );
  // handleReplay가 ref를 되돌리면 가드가 무의미해진다
  assert.ok(
    !/clearTrackedRef\.current\s*=\s*false/.test(SRC),
    "1회성 ref를 어딘가에서 false로 되돌린다 — 그러면 다시 하기마다 완주가 또 세어진다",
  );
});
