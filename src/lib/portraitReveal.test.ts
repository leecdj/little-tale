import test from "node:test";
import assert from "node:assert/strict";
import { shouldOfferPortraitReveal } from "./portraitReveal.ts";

const ready = { hasUrl: true, alreadyOpened: false, overlayActive: false };

test("shouldOfferPortraitReveal: 준비됐고 아직 안 열었으면 신호를 띄운다", () => {
  assert.equal(shouldOfferPortraitReveal(ready), true);
});

test("shouldOfferPortraitReveal: 초상 없음(생성 전·실패) → 신호 없음 (fail-open)", () => {
  assert.equal(shouldOfferPortraitReveal({ ...ready, hasUrl: false }), false);
});

test("shouldOfferPortraitReveal: 한 번 열었으면 다시 조르지 않는다", () => {
  assert.equal(shouldOfferPortraitReveal({ ...ready, alreadyOpened: true }), false);
});

test("shouldOfferPortraitReveal: 풀스크린 오버레이(게임) 중엔 신호가 가려지므로 띄우지 않는다", () => {
  assert.equal(shouldOfferPortraitReveal({ ...ready, overlayActive: true }), false);
});
