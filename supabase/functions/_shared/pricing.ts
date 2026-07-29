/**
 * 서버가 청구하는 금액의 단일 진실.
 *
 * create-payment-order가 이 값을 주문 원장(payment_orders.amount)에 기록하고,
 * confirm-payment·toss-webhook이 원장과 대조한다 — 클라이언트가 보낸 금액은
 * 검증 대상이지 진실이 아니다(보안 10단계 성공기준 ②).
 *
 * ⚠️ 프런트 표시가격(src/lib/checkoutProduct.ts DIGITAL_STORY_PRODUCT.price)과
 * 반드시 일치해야 한다 — pricingSync.test.ts가 두 파일을 읽어 CI에서 강제한다.
 * 가격 변경 시 두 곳을 같은 커밋에서 바꿀 것.
 */
export const DIGITAL_STORY_PRICE_KRW = 9900;
