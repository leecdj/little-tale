/**
 * draftMode.ts — 「지금 이 세션은 초안인가 라이브인가」의 **순수 판정**.
 *
 * [ADR-0053] 로그인 벽이 Q3 페이월 안으로 옮겨가면, 그 앞 구간은 서버에 아무것도 만들지 않는
 * **초안**이 된다. 대화는 기존 로컬 저장분(`storyStorage`)이 이미 무세션으로 받고, 초상만
 * 갈 곳이 없어 IndexedDB에 산다(`draftPortrait.ts`). 로그인 성공이 유일한 플러시 트리거다.
 *
 * ## 🔴 왜 순수 함수인가
 * `chatEntryGate.ts`·`payStepGate.ts`와 같은 이유·같은 모델이다 — 판정이 컴포넌트 안에
 * 인라인으로 있으면 회귀를 테스트할 수 없고, 이 판정의 실패는 **둘 다 조용하다**:
 * `live`를 `draft`로 읽으면 멀쩡한 DB row 대신 초안이 서고, `draft`를 `live`로 읽으면
 * 초상 업로드가 throw한다. supabase 클라이언트를 물지 않아야 `node --test` 그물에 들어온다.
 *
 * ## 🔴 `wait`을 건너뛰지 않는다
 * `useAuth`는 `loading` 동안 `user`가 `null`이라 `isLoggedIn`을 `false`로 계산한다
 * (`useAuth.ts:11-19,31`). 그 false를 믿으면 **이미 로그인한 사용자가 초안으로 강등**되어
 * 멀쩡한 row 대신 초안을 만든다. 같은 창이 `payStepGate.ts`(감사 P0-5)와
 * `chatEntryGate.ts`에 각각 기록돼 있다 — 이 리포에서 두 번 난 사고다.
 *
 * ## 🔴 왜 `wallLifted`이지 `paywallFlagOn`이 아닌가
 * 게이트의 **유일한 진실은 Edge 시크릿** `CHAT_PAYWALL_Q3`이고(`featureFlags.ts:74-82`),
 * 프런트 `VITE_CHAT_PAYWALL_Q3`는 **문구** 플래그다. 둘은 독립이라 「프런트 ON + Edge 미설정」이
 * 실수 하나로 만들어지고, 그 상태는 로그인 벽 없이 Q4~Q10이 무료로 열리는 것이다.
 * 그래서 이 인자는 프런트 플래그가 아니라 **「플래그 AND 서버 확인」의 결과**를 받는다
 * (`wallLifted.ts`). 이름이 그 사실을 말해야 호출부가 플래그를 직접 넘기지 않는다.
 *
 * ## 🔴 벽이 서 있으면 `draft`가 없다
 * ADR-0031 §5가 게이트 플래그를 지운 이유는 *"OFF면 채팅은 되는데 아무것도 저장되지 않는
 * 조용한 붕괴"* 였다. 벽이 서 있는 상태의 비로그인 방문자는 **게이트가 막아야 하는 대상**이지
 * 초안 대상이 아니다 — 그를 `draft`로 부르면 그 붕괴가 이름만 바꿔 돌아온다.
 * `draft`가 정당한 이유는 오직 하나, **로그인하면 실제로 서버에 도착한다**는 약속이고,
 * 그 약속을 지키는 것이 `StoryStudio`의 `uploadPendingDraftPortrait` → `saveProgressToDb` 순서다.
 */
export type DraftMode = "wait" | "draft" | "live";

export function resolveDraftMode(input: {
  /** `useAuth().loading` — 세션 해석 진행 중 */
  authLoading: boolean;
  /** `useAuth().isLoggedIn` — loading 동안은 신뢰할 수 없다 */
  isLoggedIn: boolean;
  /** 프런트 플래그 **AND** 서버가 게이트 ON이라고 확인해 준 값. 둘 중 하나라도 없으면 false. */
  wallLifted: boolean;
}): DraftMode {
  if (input.authLoading) return "wait";
  if (input.isLoggedIn) return "live";
  return input.wallLifted ? "draft" : "live";
}
