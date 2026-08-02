import { test } from "node:test";
import assert from "node:assert/strict";
import { isChatLoginGateEnabled, resolveChatEntryGate, CHAT_ENTRY_RETURN_TO } from "./chatEntryGate.ts";
import { sanitizeReturnTo } from "./loginReturnTo.ts";

test("게이트는 항상 켜져 있다 — 환경변수로 끌 수 없다 (ADR-0031 §5)", () => {
  // [2026-08-02 개정] 옛 계약은 "flag 기본 OFF"였다. 익명 세션이 사라진 지금 OFF는 유효한
  // 설정이 아니다 — 그 상태의 방문자는 세션이 없어 채팅이 **되는 것처럼 보이면서 아무것도
  // 저장되지 않는다.** 스위치를 남기면 "켜면 조용히 깨지는 스위치"가 되므로 무장 해제했다.
  assert.equal(isChatLoginGateEnabled(), true);
});

test("OFF 경로는 도달 불가지만 판정 함수 자체의 계약은 남는다", () => {
  // `resolveChatEntryGate`는 순수 함수라 `gateEnabled: false`를 여전히 받을 수 있다.
  // 실제로 그 값을 넘기는 곳은 없다(위 테스트가 보장) — 호출부에서 `gateEnabled` 인자를
  // 걷어내는 것은 `isAnonymous` 분기 정리와 한 배치다. 그때까지 이 분기의 동작을 고정해 둔다.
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
