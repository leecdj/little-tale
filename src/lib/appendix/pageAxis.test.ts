import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { computeSquareFlipDims, computeMobileSpreadDims, DESKTOP_BOOK_SCALE, leafShortSide } from "../flipbookDims.ts";
import { isRoomyPage } from "./pageSize.ts";

/**
 * 부록 여백·크기 분기의 **축**을 잠근다.
 *
 * 사고(2026-08-04): 여백을 `sm:`(뷰포트 ≥640)으로 나눴다. 그런데 책 페이지 크기는 뷰포트가
 * 아니라 `computeSquareFlipDims`가 정한다 — **가로 폰은 뷰포트 932인데 페이지가 264px**다.
 * 그래서 264px 페이지에 데스크탑 여백(48/64px)이 붙었다. 브라우저에서만 보이는 종류라
 * 테스트가 내내 초록이었고, 데스크탑 창으로 QA하면 **영영 안 보인다**.
 */

/**
 * 실제로 나올 수 있는 (뷰포트 → 리프 짧은 변).
 *
 * 🔴 **`PreviewStory`가 리프 치수를 고르는 경로를 그대로 복제한다**(2026-08-14 정정).
 *    종전엔 모바일에서도 `computeSquareFlipDims`를 불렀다 — 그런데 프로덕션의 모바일 경로는
 *    `computeMobileSpreadDims`다(`PreviewStory`의 `flipDims`). 즉 이 게이트는 **앱이 쓰지 않는
 *    함수**를 재고 있었고, 그래서 앱이 반대 분기(세로 폰에서 `roomy=true`)를 타는 동안
 *    내내 초록이었다. 실측으로 잡았다: 390×844에서 스피커가 폰 값 44px이 아니라 64px.
 *    축 계산은 이제 `leafShortSide` 하나가 쥔다(앱도 같은 함수를 쓴다 = 계약).
 */
function leafSideAt(vw: number, vh: number, isMobile: boolean): number {
  if (isMobile) {
    const { spreadW, spreadH } = computeMobileSpreadDims(vw, vh);
    return leafShortSide(spreadW, spreadH);
  }
  const { pageW, pageH } = computeSquareFlipDims(vw, vh, false);
  return leafShortSide(Math.round(pageW * DESKTOP_BOOK_SCALE), Math.round(pageH * DESKTOP_BOOK_SCALE));
}

test("넓은 뷰포트인데 페이지는 좁을 수 있다 — 뷰포트로 여백을 나누면 여기서 깨진다", () => {
  // 가로 폰 — `SHORT_CHROME_PX` 주석이 실측 근거로 드는 바로 그 크기
  const landscape = leafSideAt(932, 430, false);
  assert.ok(landscape < 480, `가로 폰 페이지가 ${landscape}px — 좁아야 한다`);
  assert.equal(isRoomyPage(landscape), false, "뷰포트는 932지만 페이지는 좁다");

  const desktop = leafSideAt(1440, 900, false);
  assert.ok(desktop >= 480, `데스크탑 페이지가 ${desktop}px`);
  assert.equal(isRoomyPage(desktop), true);
});

test("세로 폰도 좁다 — 한 리프에 무대와 활동이 같이 들어간다", () => {
  const phone = leafSideAt(390, 844, true);
  // 리프는 371×640이다. 긴 변(640)을 축으로 쓰면 여기서 true가 되어 폰이 데스크탑 여백을 탄다.
  assert.ok(phone < 480, `세로 폰 리프 짧은 변이 ${phone}px — 좁아야 한다`);
  assert.equal(isRoomyPage(phone), false);
});

/**
 * 🔴 **축을 고르는 식이 앱과 테스트에서 같아야 한다.** 종전 결함은 값이 아니라 **경로**가
 *    갈린 것이었다 — 테스트는 정사각 함수를, 앱은 모바일 함수를 봤다. 짧은 변 계약을 못 박는다.
 */
test("리프가 정사각이 아니면 짧은 변이 축이다", () => {
  assert.equal(leafShortSide(371, 640), 371);
  assert.equal(leafShortSide(576, 576), 576);
});

/**
 * 🔴 회귀 방지 — 부록 컴포넌트에 **뷰포트 분기를 다시 넣지 못하게** 막는다.
 * 여백·크기는 `roomy`(= 페이지 한 변)로만 가른다.
 */
test("부록 컴포넌트에 뷰포트 브레이크포인트가 없다 — 축은 페이지 크기 하나뿐이다", () => {
  const dir = resolve(import.meta.dirname, "../../components/appendix");
  const offenders: string[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".tsx") || f.endsWith(".test.tsx")) continue;
    const src = readFileSync(resolve(dir, f), "utf8");
    // 문자열 안의 `sm:`·`md:`·`lg:` 유틸리티만 본다(주석의 설명문은 백틱/따옴표 밖이라 안 걸린다)
    for (const m of src.matchAll(/["'`][^"'`\n]*\b(sm|md|lg|xl):[a-z[]/g)) {
      offenders.push(`${f} — ${m[0].slice(0, 40)}`);
    }
  }
  assert.deepEqual(
    offenders, [],
    "부록은 뷰포트가 아니라 페이지 크기로 가른다 — `roomy`(isRoomyPage)를 쓸 것",
  );
});
