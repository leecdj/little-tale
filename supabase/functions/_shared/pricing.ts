/**
 * 서버가 청구하는 금액의 단일 진실.
 *
 * create-payment-order가 이 값을 주문 원장(payment_orders.amount)에 기록하고,
 * confirm-payment·toss-webhook이 원장과 대조한다 — 클라이언트가 보낸 금액은
 * 검증 대상이지 진실이 아니다(보안 10단계 성공기준 ②).
 *
 * ⚠️ 프런트 표시가격(src/lib/checkoutProduct.ts)과 반드시 일치해야 한다 —
 * pricingSync.test.ts가 두 파일을 읽어 CI에서 강제한다.
 * 가격 변경 시 두 곳을 같은 커밋에서 바꿀 것.
 */

/**
 * 팔 수 있는 상품. 프런트는 **이 키만** 보내고 금액은 보내지 않는다.
 *
 * [2026-10-20 · ADR-0070 피봇] `report` = 「우리 아이 기질 리포트」 — **책이 없는 상품**이다.
 * `books: 0` 이 그 뜻이다: 주문 원장에 `story_id` 가 비고(2026-10-06 NOT NULL 완화), 승인이 책을
 * 열지 않으며(`confirm-payment`·`toss-webhook` 의 `if (story_id)` 가드), 이용권도 적립하지 않는다
 * (`creditsToGrant(0) === 0` → `lotToCreate` null). 납품은 사람이 한다(수요 원장 P1 — Wizard-of-Oz).
 */
export type ProductKey = "single" | "bundle3" | "bundle5" | "report";

/**
 * 상품 카탈로그 — 금액과 «권수».
 *
 * `books`는 **그 결제로 열 수 있는 책의 총 권수**다. 지금 여는 한 권이 포함돼 있으므로
 * 이용권으로 적립되는 것은 `books - 1`이다(`creditsToGrant`). 1권짜리는 적립 0.
 *
 * ⚠️ 금액은 권수로 나누어떨어지게 둔다 — **환불 계산 때문이 아니다**(환불은 단품가 차감이다).
 *    결제 시트가 「권당 ○○원」을 **표시**하는데, 나누어떨어지지 않으면 그 표시가 반올림되어
 *    합계와 어긋나 보인다. `pricing.test.ts`가 이 성질을 강제한다.
 */
export const PRODUCTS: Record<ProductKey, { amount: number; books: number }> = {
  single: { amount: 9900, books: 1 },
  bundle3: { amount: 23700, books: 3 },
  bundle5: { amount: 34500, books: 5 },
  /** [ADR-0070] 책 없는 단건. 금액은 단권과 같다(시장 앵커 위키포키 기질검사 1만원 · 가격 A/B 는 2주차 이후). */
  report: { amount: 9900, books: 0 },
};

/**
 * 단권 가격 — **리터럴로 둔다.** `PRODUCTS.single.amount`로 바꾸지 말 것:
 * `pricingSync.test.ts`가 이 줄을 **정규식으로 읽어** 프런트와 대조한다(소스 문자열 검사).
 * 식으로 바꾸면 가드가 조용히 통과한다. 둘이 같은지는 `pricing.test.ts`가 따로 잠근다.
 */
export const DIGITAL_STORY_PRICE_KRW = 9900;

/**
 * 이용권 유효기간 — **결제일로부터**. 결제 건마다 따로 계산한다.
 *
 * 🔴 **180일.** 편집장 승인 2026-10-06(2차 — 1차의 365일을 **덮는다**).
 *    이유는 「길수록 친절하다」가 아니라 **심사 전략**이다: 묶음을 충전형 재화가 아니라
 *    «동일 유형 단건 상품 추가»로 보이게 하려는 것이고, 토스의 충전형 기준(소진 1년 이내)에서
 *    여유를 둔다. 365는 그 상한의 경계선이라 여유가 없었다.
 *
 * ⚠️ 12개월 **초과 금지** — 토스 정책상 입점 불가. 그 상한은 그대로 살아 있다.
 * ⚠️ 이 값은 **약관에 적히는 숫자**다(미사용분 소멸 기한). 바꾸면 약관도 같은 커밋에서 바꾼다.
 */
export const CREDIT_VALID_DAYS = 180;

/**
 * 클라이언트가 보낸 상품 키를 **신뢰하지 않고** 카탈로그에서 해석한다.
 * 모르는 값이면 `null` — 호출부는 400으로 끊는다(기본값으로 떨어뜨리지 말 것:
 * 오타 하나가 조용히 단권 금액으로 5권을 파는 길이 된다).
 */
export function resolveProduct(
  key: unknown,
): { key: ProductKey; amount: number; books: number } | null {
  if (typeof key !== "string") return null;
  // 🔴 `PRODUCTS[key]`의 truthy 검사만 하면 **상속 속성이 통과한다** — `"toString"`이
  //    함수라서 truthy이고, 그대로 `{amount: undefined}`가 원장으로 흘러간다(테스트가 잡음).
  //    소유 속성인지부터 묻는다.
  if (!Object.prototype.hasOwnProperty.call(PRODUCTS, key)) return null;
  const found = PRODUCTS[key as ProductKey];
  return { key: key as ProductKey, amount: found.amount, books: found.books };
}

/**
 * 권당 단가 — **표시 전용**이다. `23700 / 3 = 7900`, `34500 / 5 = 6900`.
 * 🔴 환불 계산에는 쓰지 않는다 — 환불은 「총액 − 쓴 권수 × **단품가**」다(`storyCredits.refundQuote`).
 *    1차 설계는 환불도 이 값으로 했으나 2026-10-06 2차 승인이 그 안을 덮었다.
 *    나누어떨어지지 않는 조합은 카탈로그에 들어올 수 없다(`pricing.test.ts`).
 */
export function unitPriceKrw(key: ProductKey): number {
  const p = PRODUCTS[key];
  // 책이 없는 상품(`report`)은 권당가가 뜻이 없다 — 0 으로 나누지 않고 총액을 돌려준다.
  return p.books > 0 ? p.amount / p.books : p.amount;
}
