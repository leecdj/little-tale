/**
 * chatEntryGate.ts — "채팅을 시작해도 되는가, 아니면 로그인부터인가"의 **순수 판정**.
 *
 * 결정(2026-07-31 편집장): **저장되는 것은 로그인한 사람만.** 캐릭터 선택까지는 로그인 없이
 * 보고, "채팅 시작하기"에서 로그인을 요구한다. 그러면 만들어지는 모든 것이 처음부터
 * 복구 가능한 계정에 붙어 책장이 항상 맞는다 — 익명 때문에 생기던 문제(재구매 404·로그인 소실·
 * 책장 사각지대)가 구조적으로 사라진다.
 *
 * 왜 순수 함수인가: 판정이 `HomePage` 안에 인라인으로 있으면 회귀를 테스트할 수 없다.
 * 이 판정이 틀리면 ⑴로그인한 사람이 로그인 화면으로 밀려나거나 ⑵게이트가 통째로 새는데,
 * 둘 다 조용히 일어난다(`payStepGate.ts`와 같은 이유·같은 모델).
 *
 * 🔴 **세션 해석 전에는 판정하지 않는다.** `useAuth`는 `loading` 동안 `user`가 `null`이라
 * `isLoggedIn`을 `false`로 계산한다. 그 false를 믿으면 **이미 로그인한 사용자가 매번
 * 로그인 화면으로 튕긴다**(감사 P0-5가 결제 시트에서 낸 사고와 같은 창).
 */

/** 게이트 flag. 배선이 다 끝나기 전까지 기본은 OFF — 켜는 것은 별도 결정이다. */
export function isChatLoginGateEnabled(env?: { VITE_CHAT_LOGIN_GATE?: string }): boolean {
  const raw = (env ?? (import.meta as unknown as { env?: Record<string, string> }).env ?? {})
    .VITE_CHAT_LOGIN_GATE;
  return raw === "1" || raw === "true";
}

/** `wait` = 아직 판단하지 않는다(세션 확정 후 재시도). */
export type ChatGateDecision = "wait" | "login" | "proceed";

export function resolveChatEntryGate(input: {
  /** flag OFF면 기존 동작(익명으로 바로 시작) */
  gateEnabled: boolean;
  /** `useAuth().loading` — 세션 해석 진행 중 */
  authLoading: boolean;
  /** `useAuth().isLoggedIn` — loading 동안은 신뢰할 수 없다 */
  isLoggedIn: boolean;
}): ChatGateDecision {
  if (!input.gateEnabled) return "proceed";
  if (input.authLoading) return "wait";
  return input.isLoggedIn ? "proceed" : "login";
}

/** 게이트가 로그인으로 보낼 때 쓰는 복귀 경로. `sanitizeReturnTo` 규칙(내부 절대경로)을 만족한다. */
export const CHAT_ENTRY_RETURN_TO = "/story-studio/new";
