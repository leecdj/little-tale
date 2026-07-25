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
