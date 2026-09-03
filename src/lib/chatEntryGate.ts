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

/**
 * 게이트는 **조건 없이 켜져 있다** — 끄는 입력 자체가 없다
 * (2026-08-02 [ADR-0031](../../docs/decisions/0031-anonymous-removed-db-single-source.md) §5,
 * 2026-08-03 ③-A에서 잔여 인자 제거).
 *
 * 🔴 옛 구현은 `VITE_CHAT_LOGIN_GATE` 환경변수를 읽었고(단계적 롤아웃용 롤백 스위치),
 * 그 다음 판은 `gateEnabled: boolean` 인자를 받았다. 익명 세션이 사라진 지금 **OFF는 유효한
 * 설정이 아니다** — 그 상태의 방문자는 세션이 없어 `profileId()`가 계속 `null`이고
 * `createInProgressStory`가 매번 `null`을 반환한다. 즉 **채팅은 되는 것처럼 보이는데
 * 아무것도 저장되지 않는 조용한 붕괴**다. 그래서 스위치를 코드에서 지웠다 —
 * 남기면 "켜면 조용히 깨지는 스위치"가 되고, 그 회귀를 잡는 테스트는 만들 수 없다.
 *
 * 전환 마찰이 문제로 드러나면 답은 플래그 되돌리기가 아니라 **게이트 위치 재설계**다
 * (ADR-0026 대안 D — Q1 답변 직후로 옮기기).
 */

/** `wait` = 아직 판단하지 않는다(세션 확정 후 재시도). */
export type ChatGateDecision = "wait" | "login" | "proceed";

export function resolveChatEntryGate(input: {
  /** `useAuth().loading` — 세션 해석 진행 중 */
  authLoading: boolean;
  /** `useAuth().isLoggedIn` — loading 동안은 신뢰할 수 없다 */
  isLoggedIn: boolean;
  /**
   * 🔴 [ADR-0053 2026-09-03] **벽이 걷혔는가.** 위 §"게이트는 조건 없이 켜져 있다"의 예외이자
   * 그 문단이 예고한 «게이트 위치 재설계»의 실행이다.
   *
   * ADR-0031 §5가 옛 `gateEnabled` 인자를 지운 이유는 **"OFF면 채팅은 되는데 아무것도
   * 저장되지 않는 조용한 붕괴"** 였다. 그 이유가 해소됐기에 인자가 돌아온다 — 벽이 걷힌
   * 구간은 「저장 안 됨」이 아니라 **「초안」**이고(`draftMode.ts`), 로그인 시 플러시가
   * 실제로 서버에 올린다(`StoryStudio`의 `uploadPendingDraftPortrait` → `saveProgressToDb` →
   * `canOpenChatCheckout` 순서). 침묵이 없어졌으므로 스위치가 정당해진다.
   *
   * 🔴 **이 값을 프런트 플래그로 직접 채우지 마라.** 게이트의 진실은 Edge 시크릿이고
   * 프런트 `VITE_CHAT_PAYWALL_Q3`는 문구 플래그다 — 둘은 독립이라 「프런트 ON + Edge 미설정」이
   * 실수 하나로 만들어지고, 그 상태에서 벽을 걷으면 **Q4~Q10이 무인증·무료**로 열린다.
   * 반드시 `isWallLifted()`(프런트 플래그 AND 서버 확인)를 거친다.
   *
   * 🔴 **되살리는 쪽에 입증 책임이 있다.** 이 인자를 다시 손대는 사람은 위 두 문단이
   * 여전히 참인지부터 확인해야 한다 — 초안이 실제로 서버에 도착하는가, 그리고 이 값이
   * 서버 확인을 거치는가.
   */
  wallLifted: boolean;
}): ChatGateDecision {
  if (input.authLoading) return "wait";
  if (input.isLoggedIn) return "proceed";
  return input.wallLifted ? "proceed" : "login";
}

/** 게이트가 로그인으로 보낼 때 쓰는 복귀 경로. `sanitizeReturnTo` 규칙(내부 절대경로)을 만족한다. */
export const CHAT_ENTRY_RETURN_TO = "/story-studio/new";
