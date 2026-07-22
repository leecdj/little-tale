import { test } from "node:test";
import assert from "node:assert/strict";
import { computeMobileSpreadDims, computeSquareFlipDims, DESKTOP_BOOK_SCALE } from "./flipbookDims.ts";

test("mobile spread: image zone is square (spreadW), text gets remainder", () => {
  const { spreadW, spreadH } = computeMobileSpreadDims(390, 844);
  assert.ok(spreadW >= 280 && spreadW <= 480);
  const availableH = 844 - 56 - 108 - 40;
  assert.equal(spreadH, availableH);
  assert.ok(spreadH > spreadW, "text area below square image");
});

test("mobile spread: shrinks width when square + min text exceeds viewport", () => {
  const { spreadW, spreadH } = computeMobileSpreadDims(390, 700, { bottomBarPx: 120 });
  const availableH = 700 - 56 - 120 - 40;
  assert.equal(spreadH, availableH);
  assert.ok(spreadW + 120 <= availableH + 1);
});

test("computeSquareFlipDims: desktop yields square pageW === pageH", () => {
  const { pageW, pageH } = computeSquareFlipDims(1200, 900, false);
  assert.equal(pageW, pageH);
});

test("computeSquareFlipDims: mobile yields square", () => {
  const { pageW, pageH } = computeSquareFlipDims(390, 844, true);
  assert.equal(pageW, pageH);
});

test("computeSquareFlipDims: SSR fallback dimensions are square", () => {
  const { pageW, pageH } = computeSquareFlipDims(400, 400, true);
  assert.equal(pageW, pageH);
});

test("computeSquareFlipDims: 가로 폰(844×390) — 1.2 스케일 포함 세로에 맞음", () => {
  const { pageW, pageH } = computeSquareFlipDims(844, 390, false);
  assert.equal(pageW, pageH);
  assert.ok(pageH * DESKTOP_BOOK_SCALE + 100 <= 390 + 1, `scaled ${pageH * DESKTOP_BOOK_SCALE} + header 100 must fit 390`);
  // 두 페이지 스프레드 가로도 뷰포트 안
  assert.ok(pageW * DESKTOP_BOOK_SCALE * 2 + 8 <= 844);
});

test("computeSquareFlipDims: 아주 짧은 가로(640×320) — 최소 180 floor, 오버플로 최소화", () => {
  const { pageW } = computeSquareFlipDims(640, 320, false);
  assert.ok(pageW >= 180);
  assert.ok(pageW * DESKTOP_BOOK_SCALE + 100 <= 340, "320 뷰포트에서 과도한 오버플로 금지");
});

test("computeMobileSpreadDims: 소형 폰 가로(667×375) — 스프레드가 화면 밖으로 안 나감", () => {
  const { spreadW, spreadH } = computeMobileSpreadDims(667, 375);
  assert.ok(spreadH <= 375, `spreadH ${spreadH} must fit vh 375`);
  assert.ok(spreadW >= 180, "너무 작아지지도 않음");
});

test("computeMobileSpreadDims: 세로(390×844) 기존 동작 불변", () => {
  const { spreadH } = computeMobileSpreadDims(390, 844);
  assert.equal(spreadH, 844 - 56 - 108 - 40, "세로는 기존 크롬 예산 그대로");
});

test("computeSquareFlipDims: 일반 데스크탑(vh>=520)은 기존 440 floor 동작 유지", () => {
  const before = computeSquareFlipDims(1200, 900, false);
  assert.equal(before.pageW, Math.min(Math.round((Math.min(1200 * 0.95, 1200) - 8) / 2), Math.max(Math.round(900 * 0.75), 440), 480));
  const shortEdge = computeSquareFlipDims(1200, 520, false);
  assert.equal(shortEdge.pageW, Math.min(566, 440, 480), "vh=520 경계는 기존 floor 경로");
});

test("computeMobileSpreadDims: 작은 세로 폰(375×568) — spreadH가 가용 높이를 안 넘김(스크롤/클립 방지)", () => {
  const vw = 375, vh = 568;
  const { spreadH } = computeMobileSpreadDims(vw, vh);
  // 정상 뷰포트 기본 크롬: headerPx 56 + bottomBarPx 108 + mainPaddingPx 40
  const availableH = vh - 56 - 108 - 40; // 364
  assert.ok(spreadH <= availableH, `spreadH(${spreadH}) > availableH(${availableH})`);
});

test("computeMobileSpreadDims: 큰 세로 폰(390×844) — 여전히 가용 높이를 채움(잘리지도 남지도 않음)", () => {
  const vw = 390, vh = 844;
  const { spreadH } = computeMobileSpreadDims(vw, vh);
  const availableH = vh - 56 - 108 - 40; // 640
  assert.strictEqual(spreadH, availableH);
});
