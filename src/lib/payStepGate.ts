/**
 * 결제 시트를 **열어도 되는가**, 연다면 어느 단계부터인가.
 *
 * 왜 순수 함수인가: 판정이 `PreviewStory` 안에 인라인으로 있으면 회귀를 테스트할 수 없다.
 * 이 파일이 잘못되면 익명 사용자가 계정 없이 결제하므로(아래) 가드가 필요하다.
 *
 * 🔴 고치는 결함 (감사 §B P0-5): `useAuth`는 세션 해석이 끝나기 전 `loading=true`인 동안
 * `user`가 아직 `null`이라 **`isAnonymous`를 `false`로 계산한다**. 그 창에서 결제 CTA를 누르면
 * `isAnonymous ? "account" : "checkout"`이 **checkout으로 직행해 계정 생성 단계를 건너뛴다.**
 * 백엔드는 익명 결제를 막지 않으므로(Edge에 `is_anonymous` 검사 0건) 이 분기가 유일한 방어이고,
 * 뚫리면 **이메일 없는 유료 계정**이 생긴다 — 세션을 잃는 순간 산 책을 영영 못 찾는 상태이며
 * ADR-0024가 명시적으로 금지한 것이다. flag로 되돌릴 수 있는 종류가 아니다(one-way).
 *
 * 도달 경로: `/preview/:id` 직행(결제 복귀·공유 링크·북마크·새로고침) 직후의 CTA.
 * 챗을 거쳐 온 사용자는 세션이 이미 확정돼 있어 창이 없다.
 *
 * 판정은 **모르면 열지 않는다**(fail-closed). 잘못 열어서 단계를 건너뛰는 것보다,
 * 잠깐 기다렸다 여는 쪽의 대가가 압도적으로 싸다.
 */

/** 결제 시트 오픈 판정. `wait` = 아직 열지 않는다(세션 확정 후 재시도). */
export type PayGateDecision = "wait" | "account" | "checkout";

export function resolvePayGate(input: {
  /** `useAuth().loading` — 세션 해석 진행 중 */
  authLoading: boolean;
  /** `useAuth().isAnonymous` — loading 동안은 신뢰할 수 없다 */
  isAnonymous: boolean;
}): PayGateDecision {
  if (input.authLoading) return "wait";
  return input.isAnonymous ? "account" : "checkout";
}
