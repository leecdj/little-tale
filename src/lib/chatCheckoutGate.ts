/**
 * chatCheckoutGate.ts — 챗 페이월 결제 시트를 **열어도 되는가**의 마지막 관문.
 *
 * ## 왜 있나 (독립 검수자 지적 — Critical, Fix round 1)
 * `openChatCheckout`이 DB row 존재를 확인하지 않고 시트를 열면:
 *   ① `CheckoutSheet`가 `createPaymentOrder(undefined)`를 부르고, 서버가 **아무
 *      in-progress 행이나** 골라 결제를 그 책에 붙인다 — `chatPaywallGate.ts`의
 *      `verifyChatPaid`가 storyId 없으면 `resolveOwnedStoryId`에 위임하지 않고 즉시
 *      fail-closed로 막아 둔 바로 그 우회로(그 파일 상단 주석).
 *   ② 복귀 표식도 dbStoryId 없이 써져 `chatPayReturnMatches`가 무조건 true를 반환해
 *      (그 함수 주석 — "표식에 dbStoryId가 없으면 … 표식을 그대로 신뢰한다") 엉뚱한 결제를
 *      이 챗으로 끌고 온다.
 *   ③ 재개 요청도 storyId 없이 다시 나가 또 403을 받는다.
 * 셋을 합치면: 돈은 나갔는데 결제가 다른 책에 붙고, 챗은 계속 막힌 채로 남는다.
 *
 * 판정을 시트를 여는 그 줄에 인라인으로 두지 않고 **이름 있는 순수 함수**로 뽑는다 —
 * 나중에 누가 그 줄만 지우면 그대로 뚫리는 걸 막으려면 판정 자체가 독립적으로
 * 테스트 가능해야 한다(호출부 배선은 `chatPaywallRenderWiring.test.ts`가 잠근다).
 */

/** 결제 시트를 열어도 되는가 — DB row(`dbStoryIdRef.current`)가 있을 때만 참. */
export function canOpenChatCheckout(dbStoryId: string | null | undefined): boolean {
  return typeof dbStoryId === "string" && dbStoryId.length > 0;
}
