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

// ── [숨 쉬는 세계] 포털이 걷히는 동안 드러나는 세계가 정지 프레임이 아니어야 한다 ──
// 배경: `active` 게이트가 엔진 tick을 통째로 건너뛰므로(8게임 전부) 파문 2초 동안 t=0
// 프레임이 그대로 드러났다. 엔진을 돌리면 407ms 사고가 재발하므로 **렌더 층만** 살린다.

test("세계가 파문 원점을 축으로 내려앉는다 — 드러나는 그림이 정지 화면으로 읽히지 않게", () => {
  assert.ok(SRC.includes("world-settle"), "세계 정착 래퍼가 없다");
  assert.ok(/transformOrigin:\s*at/.test(SRC), "정착의 축이 파문 원점이 아니다 — 파문과 다른 방향으로 움직인다");
  assert.ok(/animate=\{\{\s*scale:\s*1\s*\}\}/.test(SRC), "도착 시 scale이 1로 끝나지 않으면 게임이 확대된 채 시작한다");
});

test("엔진은 여전히 멈춘다 — 정착은 렌더 층이지 시뮬레이션이 아니다(407ms 사고 방지)", () => {
  assert.ok(
    /active=\{phase\s*!==\s*"portal"\}/.test(SRC),
    "active 게이트가 사라지면 아이 도착 전에 세계가 시간을 소모한다",
  );
});

test("주인공을 렌더하는 게임은 포털 중 숨을 쉰다 — active에 묶여 있어야 한다", () => {
  for (const g of ["DodgeGame", "RhythmGame", "SlideGame"]) {
    const src = readFileSync(new URL(`./${g}.tsx`, import.meta.url), "utf8");
    assert.ok(src.includes("ww-idle-breathe"), `${g}: 주인공이 포털 중 얼어붙는다`);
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
