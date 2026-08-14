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
 * ─────────────────────────────────────────────────────────────────────────────
 * ✅ [③-B 2026-08-14] **`account` 갈래를 제거했다 — 익명이 완전히 사라졌기 때문이다.**
 *
 * 위 주석이 "익명이 완전히 사라지는 ③-B에서 제거한다"고 착수 조건을 걸어 뒀고, 그 조건이
 * 충족됐다. 착수 전 실측 두 가지:
 *   - 익명 가입 API → **422 `anonymous_provider_disabled`** (대시보드 스위치 OFF, 라이브 확인)
 *   - 프런트에 `signInAnonymously` **호출부 0건** (코드가 시도조차 하지 않는다)
 * 기존 익명 계정 73개는 2026-08-03에 삭제됐다. 즉 `user.is_anonymous === true`인 세션이
 * 생길 경로가 **구조적으로 없다** → `account`는 도달 불가 갈래였다.
 *
 * 함께 사라진 것: 결제 시트의 **계정 생성 폼**과 **인라인 승계(claim) UI**. 승계는 익명
 * 사용자가 "만들던 책을 계정에 붙이는" 장치였는데, 익명이 없으면 붙일 대상이 없다.
 * (`claim-story` Edge 함수와 `claimStory.ts` 라이브러리는 남는다 — 지금 부르는 클라이언트
 *  호출부는 **0곳**이고, 다른 진입점이 생기면 그대로 쓸 수 있다는 뜻이다. 현재형으로 읽지 말 것.)
 *
 * 🚫 **`account`를 되살리지 마라.** 되살리려면 익명 로그인을 다시 켜는 결정이 선행이고,
 *    그건 ADR-0024가 금지한 방향이다(이메일 없는 유료 계정 = 세션을 잃으면 산 책을 영영
 *    못 찾는 one-way). 판정은 이제 세 갈래다: `wait` → `login` → `checkout`.
 */

/** 결제 시트 오픈 판정. `wait` = 아직 열지 않는다(세션 확정 후 재시도). */
export type PayGateDecision = "wait" | "login" | "checkout";

export function resolvePayGate(input: {
  /** `useAuth().loading` — 세션 해석 진행 중 */
  authLoading: boolean;
  /** `useAuth().isLoggedIn` — 정식 계정 세션 */
  isLoggedIn: boolean;
}): PayGateDecision {
  if (input.authLoading) return "wait";
  if (!input.isLoggedIn) return "login";
  return "checkout";
}
