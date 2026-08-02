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
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * 🔴 [③-A 2026-08-03] **fail-open 구멍 하나가 더 있었다 — 무세션.**
 *
 * `useAuth`의 `isAnonymous`는 `!!user?.is_anonymous`라 **user가 `null`이면 `false`**다
 * (`useAuth.ts:30`). 즉 옛 판정 `isAnonymous ? "account" : "checkout"`은 익명만 잡고
 * **세션이 아예 없는 방문자를 `checkout`으로 통과**시켰다. 위 P0-5 주석이 "이 분기가 유일한
 * 방어"라고 적어 둔 그 방어에, 처음부터 구멍이 있었다.
 *
 * 도달 경로는 실재한다 — `/preview/:id`에 로그인 가드가 없다(`App.tsx` 라우트). 공유 링크·
 * 북마크·결제 복귀로 직행하면 비로그인 상태로 결제 CTA에 닿는다. 오늘은 `create-payment-order`가
 * 401로 죽어 "주문을 만들지 못했어요"로 끝나지만, 그건 **우연한 방어**다(Edge의 `is_anonymous`
 * 검사는 `claim-story` 하나뿐). 프런트 판정에서 닫는다.
 *
 * 그래서 판정이 세 갈래가 아니라 네 갈래다. 순서가 계약이다:
 *   `wait`(세션 미확정) → `account`(레거시 익명) → `login`(무세션) → `checkout`(정식 로그인)
 *
 * ⚠️ `account`를 `login`보다 **먼저** 본다. 익명 세션은 `isLoggedIn`이 `false`로 계산되므로
 * (`useAuth.ts:31`) 순서를 뒤집으면 레거시 익명 사용자가 로그인 화면으로 밀려 **승계 경로
 * (`claim-story`)를 잃는다** — 그 사람이 만들던 책이 계정에 안 붙는다.
 *
 * `account` 단계(결제 시트 계정 생성·승계 UI)는 익명이 완전히 사라지는 ③-B에서 제거한다.
 * 지금 지우면 레거시 익명 세션이 계정 생성 없이 결제까지 간다(ADR-0024 §2가 금지한 one-way).
 */

/** 결제 시트 오픈 판정. `wait` = 아직 열지 않는다(세션 확정 후 재시도). */
export type PayGateDecision = "wait" | "login" | "account" | "checkout";

export function resolvePayGate(input: {
  /** `useAuth().loading` — 세션 해석 진행 중 */
  authLoading: boolean;
  /** `useAuth().isAnonymous` — loading 동안은 신뢰할 수 없다 */
  isAnonymous: boolean;
  /** `useAuth().isLoggedIn` — 정식 계정 세션. 익명은 여기서 `false`다 */
  isLoggedIn: boolean;
}): PayGateDecision {
  if (input.authLoading) return "wait";
  if (input.isAnonymous) return "account";
  if (!input.isLoggedIn) return "login";
  return "checkout";
}
