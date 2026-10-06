import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldOpenTitleDialog } from "./finaleTitleGate.ts";

/** 기본 = 전부 열린 상태. 각 테스트는 **한 항만** 내려 그 항의 책임을 격리한다. */
const allOpen = { pending: true, summaryDone: true };

/**
 * 🔴 [뒤집힘 2026-10-07] **팝업은 낭독을 기다리지 않는다** — 남은 게이트는 요약 하나.
 *
 * 2026-07-12 에 「팝업이 마무리 멘트 낭독을 끊는다」를 고치려고 낭독 게이트를 넣었는데,
 * 2026-10-07 실측에서 그 대가가 드러났다: 책 탄생 연출 2.6초 + 낭독 대기 최대 8초 +
 * 한 줄 재생 ~8.5초 = **최대 19초**. 게다가 그 낭독은 **늘 무음**이었다(마무리 멘트에
 * 아이 이름이 들어 씨딩 불가 → 매번 콜드 → 상한 초과). 즉 아무도 못 듣는 소리를
 * 기다리며 8초를 버렸다. 편집장 지시대로 걷었다.
 */
test("요약이 끝나면 열린다 — 낭독은 기다리지 않는다", () => {
  assert.equal(shouldOpenTitleDialog(allOpen), true);
});

test("요약 미완료(summaryDone=false) → 안 열림", () => {
  assert.equal(shouldOpenTitleDialog({ ...allOpen, summaryDone: false }), false);
});

test("finale 플로우 아님(pending=false) → 안 열림(다른 버블 완료 등)", () => {
  assert.equal(shouldOpenTitleDialog({ ...allOpen, pending: false }), false);
});

test("전부 false → 안 열림", () => {
  assert.equal(shouldOpenTitleDialog({ pending: false, summaryDone: false }), false);
});
