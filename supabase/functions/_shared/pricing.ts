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

/** 팔 수 있는 상품. 프런트는 **이 키만** 보내고 금액은 보내지 않는다. */
export type ProductKey = "single" | "bundle3" | "bundle5";

/**
 * 상품 카탈로그 — 금액과 «권수».
 *
 * `books`는 **그 결제로 열 수 있는 책의 총 권수**다. 지금 여는 한 권이 포함돼 있으므로
 * 이용권으로 적립되는 것은 `books - 1`이다(`creditsToGrant`). 1권짜리는 적립 0.
 *
 * 🔴 금액은 권수로 나누어떨어져야 한다 — 환불이 **권당 단가**로 계산되기 때문이다
 *    (편집장 결정 E, 2026-10-06: 「미사용분만 환불」). 나머지가 생기면 반올림 손실이
 *    손님에게 가거나 우리에게 간다. `pricing.test.ts`가 나누어떨어짐을 강제한다.
 */
export const PRODUCTS: Record<ProductKey, { amount: number; books: number }> = {
  single: { amount: 9900, books: 1 },
  bundle3: { amount: 23700, books: 3 },
  bundle5: { amount: 34500, books: 5 },
};

/**
 * 단권 가격 — **리터럴로 둔다.** `PRODUCTS.single.amount`로 바꾸지 말 것:
 * `pricingSync.test.ts`가 이 줄을 **정규식으로 읽어** 프런트와 대조한다(소스 문자열 검사).
 * 식으로 바꾸면 가드가 조용히 통과한다. 둘이 같은지는 `pricing.test.ts`가 따로 잠근다.
 */
export const DIGITAL_STORY_PRICE_KRW = 9900;

/**
 * 이용권 유효기간 — **결제일로부터**. 결제 건마다 따로 계산한다(편집장 결정 D, 2026-10-06).
 *
 * 🔴 12개월 **초과 금지** — 토스 정책상 입점 불가. 365는 그 상한의 경계선이다.
 *    6개월을 넘기면 가상계좌 결제수단을 못 쓰는데, 현재 가상계좌 계약이 없어 손해가 없다.
 *    벤치마크(사주아이 약관 제12조)도 1년이다.
 */
export const CREDIT_VALID_DAYS = 365;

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
 * 권당 단가 — 환불 계산의 재료(결정 E). `23700 / 3 = 7900`, `34500 / 5 = 6900`.
 * 나누어떨어지지 않는 조합은 카탈로그에 들어올 수 없다(`pricing.test.ts`).
 */
export function unitPriceKrw(key: ProductKey): number {
  const p = PRODUCTS[key];
  return p.amount / p.books;
}
