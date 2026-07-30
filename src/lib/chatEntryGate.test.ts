import { test } from "node:test";
import assert from "node:assert/strict";
import { isChatLoginGateEnabled, resolveChatEntryGate, CHAT_ENTRY_RETURN_TO } from "./chatEntryGate.ts";
import { sanitizeReturnTo } from "./loginReturnTo.ts";

test("flag 기본은 OFF — 배선이 끝나기 전엔 기존 동작", () => {
  assert.equal(isChatLoginGateEnabled({}), false);
  assert.equal(isChatLoginGateEnabled({ VITE_CHAT_LOGIN_GATE: "0" }), false);
  assert.equal(isChatLoginGateEnabled({ VITE_CHAT_LOGIN_GATE: "1" }), true);
  assert.equal(isChatLoginGateEnabled({ VITE_CHAT_LOGIN_GATE: "true" }), true);
});

test("flag OFF면 항상 통과 — 로딩 중이어도 기존 동작을 늦추지 않는다", () => {
  for (const authLoading of [true, false]) {
    for (const isLoggedIn of [true, false]) {
      assert.equal(resolveChatEntryGate({ gateEnabled: false, authLoading, isLoggedIn }), "proceed");
    }
  }
});

test("🔴 세션 해석 전에는 판정하지 않는다 — 안 그러면 로그인한 사람이 매번 튕긴다", () => {
  // useAuth는 loading 동안 user=null이라 isLoggedIn을 false로 계산한다.
  assert.equal(resolveChatEntryGate({ gateEnabled: true, authLoading: true, isLoggedIn: false }), "wait");
  assert.equal(resolveChatEntryGate({ gateEnabled: true, authLoading: true, isLoggedIn: true }), "wait");
});

test("로그인했으면 통과, 아니면 로그인으로", () => {
  assert.equal(resolveChatEntryGate({ gateEnabled: true, authLoading: false, isLoggedIn: true }), "proceed");
  assert.equal(resolveChatEntryGate({ gateEnabled: true, authLoading: false, isLoggedIn: false }), "login");
});

test("복귀 경로가 오픈 리다이렉트 검증을 통과한다 — 통과 못 하면 로그인 후 책장으로 밀린다", () => {
  assert.equal(sanitizeReturnTo(CHAT_ENTRY_RETURN_TO), CHAT_ENTRY_RETURN_TO);
});
