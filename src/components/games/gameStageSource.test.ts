import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const SRC = readFileSync(new URL("./GameStage.tsx", import.meta.url), "utf8");

test("현행 다이브 잔재가 남아 있지 않다 — 카드 확대가 화질 붕괴의 원인이었다", () => {
  for (const gone of ["portalDiveGeom", "portal-card", "portal-flash", "portal-spark", "PORTAL_SPARKS"]) {
    assert.ok(!SRC.includes(gone), `${gone}이(가) 아직 남아 있다`);
  }
});

test("파문 2층(덮개·링)이 모두 렌더된다", () => {
  for (const layer of ["ripple-cover", "ripple-ring"]) {
    assert.ok(SRC.includes(layer), `${layer} 층이 없다`);
  }
});

test("포털 상수를 파일 안에서 다시 선언하지 않는다 — portalTiming.ts가 원본", () => {
  assert.ok(!/const\s+PORTAL_MS\s*=/.test(SRC), "PORTAL_MS를 재선언했다");
  assert.ok(!/const\s+PORTAL_REDUCED_MS\s*=/.test(SRC), "PORTAL_REDUCED_MS를 재선언했다");
  assert.ok(SRC.includes('from "./portalTiming"'), "portalTiming을 import하지 않는다");
});

test("파문은 clip-path 3층 구성으로 되돌아가지 않는다 — 그 구성은 게임을 덮는다", () => {
  assert.ok(!SRC.includes("ripple-world"), "투명 clip-path 층은 아무것도 하지 못한다");
  assert.ok(!SRC.includes("RIPPLE_RADII"), "폐기된 3중 반지름 상수");
  assert.ok(SRC.includes("maskImage"), "덮개에 마스크가 없으면 게임을 가리지 못한다");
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
