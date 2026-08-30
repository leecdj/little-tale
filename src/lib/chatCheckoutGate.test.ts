/**
 * chatCheckoutGate.test.ts — [Fix round 1, Critical] DB row 없이는 결제 시트가 못 연다는
 * 불변식의 순수 판정 계약.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { canOpenChatCheckout } from "./chatCheckoutGate.ts";

test("dbStoryId가 없으면(null/undefined/빈 문자열) 열 수 없다 — fail-closed", () => {
  assert.equal(canOpenChatCheckout(null), false);
  assert.equal(canOpenChatCheckout(undefined), false);
  assert.equal(canOpenChatCheckout(""), false);
});

test("dbStoryId가 실 문자열이면 열 수 있다", () => {
  assert.equal(canOpenChatCheckout("db-1"), true);
});
