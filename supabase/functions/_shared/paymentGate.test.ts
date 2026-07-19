import { test } from "node:test";
import assert from "node:assert/strict";
import { requiresPaidGate, shouldMockApprove, FREE_PREVIEW_PAGES } from "./paymentGate.ts";

test("FREE_PREVIEW_PAGES: 클라 상수(4)와 일치", () => {
  assert.equal(FREE_PREVIEW_PAGES, 4);
});

test("requiresPaidGate: cover/초상(type!=='page')은 무검증", () => {
  assert.equal(requiresPaidGate("cover", 1), false);
  assert.equal(requiresPaidGate("portrait", undefined), false);
  assert.equal(requiresPaidGate(undefined, 5), false);
});

test("requiresPaidGate: 무료 미리보기 구간(1~4)은 무검증", () => {
  assert.equal(requiresPaidGate("page", 1), false);
  assert.equal(requiresPaidGate("page", 2), false);
  assert.equal(requiresPaidGate("page", 3), false);
  assert.equal(requiresPaidGate("page", 4), false);
});

test("requiresPaidGate: 유료 페이지(5~)는 게이트", () => {
  assert.equal(requiresPaidGate("page", 5), true);
  assert.equal(requiresPaidGate("page", 20), true);
});

test("requiresPaidGate: 경계 정확성 — FREE_PREVIEW_PAGES는 무료, +1은 게이트", () => {
  assert.equal(requiresPaidGate("page", FREE_PREVIEW_PAGES), false);
  assert.equal(requiresPaidGate("page", FREE_PREVIEW_PAGES + 1), true);
});

test("requiresPaidGate: 페이지 번호 불명이면 무료 취급(초상 등 오탐 방지)", () => {
  assert.equal(requiresPaidGate("page", undefined), false);
  assert.equal(requiresPaidGate("page", "abc"), false);
});

test("requiresPaidGate: 문자열 숫자도 해석", () => {
  assert.equal(requiresPaidGate("page", "5"), true);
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
