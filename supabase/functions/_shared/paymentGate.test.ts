import { test } from "node:test";
import assert from "node:assert/strict";
import { requiresPaidGate, shouldMockApprove, FREE_PREVIEW_PAGES } from "./paymentGate.ts";

test("FREE_PREVIEW_PAGES: 클라 상수와 일치 — 값은 storyPageCountSync가 강제한다", () => {
  assert.equal(FREE_PREVIEW_PAGES, 3); // 2026-10-09 3 → 5 → 3(표지+3장 보고 4쪽에서 잠금)
});

test("requiresPaidGate: cover/초상(type!=='page')은 무검증", () => {
  assert.equal(requiresPaidGate("cover", 1), false);
  assert.equal(requiresPaidGate("portrait", undefined), false);
  assert.equal(requiresPaidGate(undefined, 5), false);
});

test("requiresPaidGate: 무료 미리보기 구간은 무검증", () => {
  assert.equal(requiresPaidGate("page", 1), false);
  assert.equal(requiresPaidGate("page", 2), false);
  assert.equal(requiresPaidGate("page", 3), false);
});

test("requiresPaidGate: 무료 경계 너머는 게이트", () => {
  assert.equal(requiresPaidGate("page", FREE_PREVIEW_PAGES + 1), true);
  assert.equal(requiresPaidGate("page", 15), true);
});

test("requiresPaidGate: 경계 정확성 — FREE_PREVIEW_PAGES는 무료, +1은 게이트", () => {
  assert.equal(requiresPaidGate("page", FREE_PREVIEW_PAGES), false);
  assert.equal(requiresPaidGate("page", FREE_PREVIEW_PAGES + 1), true);
});

test("requiresPaidGate: [P1-2] 페이지 번호 불명이면 fail-closed — 게이트 대상", () => {
  // 구 동작은 false(무료 취급)였고 `pageNumber:"7x"` 한 줄로 유료 삽화가 결제 없이 나갔다.
  // 구 사유였던 "초상 등 오탐 방지"는 아래 테스트대로 `type !== "page"`가 이미 거른다.
  assert.equal(requiresPaidGate("page", undefined), true);
  assert.equal(requiresPaidGate("page", "abc"), true);
  assert.equal(requiresPaidGate("page", "7x"), true);
  assert.equal(requiresPaidGate("page", 1.5), true, "소수도 정수가 아니므로 게이트 대상");
});

test("requiresPaidGate: 초상·표지는 번호가 없어도 무료 — 무료 퍼널 불변(절대룰 #6)", () => {
  assert.equal(requiresPaidGate("portrait", undefined), false);
  assert.equal(requiresPaidGate("cover", undefined), false);
  assert.equal(requiresPaidGate("cover", "abc"), false);
});

test("requiresPaidGate: 문자열 숫자도 해석", () => {
  assert.equal(requiresPaidGate("page", "6"), true);
  assert.equal(requiresPaidGate("page", "2"), false);
});

test("shouldMockApprove: TOSS_SECRET_KEY 없으면 mock 승인(현 단계)", () => {
  assert.equal(shouldMockApprove(undefined), true);
  assert.equal(shouldMockApprove(""), true);
  assert.equal(shouldMockApprove("   "), true);
});

test("shouldMockApprove: 키 있으면 실검증(mock 아님)", () => {
  assert.equal(shouldMockApprove("test_sk_abc"), false);
});
