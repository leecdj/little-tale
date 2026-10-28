/**
 * 상품 카탈로그 불변식.
 *
 * 여기서 잠그는 것은 «가격이 얼마인가»가 아니라 **구조가 성립하는가**다 —
 * 번들이 단권보다 싸야 하고, 권당 단가가 나누어떨어져야 하며(결제 시트 표시의 전제),
 * 모르는 키가 조용히 통과하면 안 된다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PRODUCTS,
  DIGITAL_STORY_PRICE_KRW,
  CREDIT_VALID_DAYS,
  RETIRED_PRODUCTS,
  FREE_BOOK_GRANTS_OPEN,
  isSellableProduct,
  resolveProduct,
  unitPriceKrw,
  type ProductKey,
} from "./pricing.ts";

/** 책 상품 셋 — 권당·번들 불변식은 이 셋에만 건다. */
const KEYS: ProductKey[] = ["single", "bundle3", "bundle5"];
/** [ADR-0070] 책 없는 상품까지 — 카탈로그 전수. */
const ALL_KEYS: ProductKey[] = [...KEYS, "report"];

test("카탈로그는 책 셋 + 리포트 하나다 — 조용히 늘면 결제 시트가 못 그린다", () => {
  assert.deepEqual(Object.keys(PRODUCTS).sort(), [...ALL_KEYS].sort());
});

test("🔴 [ADR-0070] 리포트는 책이 없다 — books 0 · 9,900 그대로(ADR-0072 는 책값만 바꿨다) · 권당가는 총액", () => {
  assert.equal(PRODUCTS.report.books, 0);
  assert.equal(PRODUCTS.report.amount, 9900);
  assert.equal(unitPriceKrw("report"), PRODUCTS.report.amount);
  const r = resolveProduct("report");
  assert.equal(r?.key, "report");
  assert.equal(r?.books, 0);
});

test("단권 상수와 카탈로그가 같은 금액을 말한다", () => {
  // DIGITAL_STORY_PRICE_KRW는 pricingSync가 정규식으로 읽는 리터럴이라 식으로 못 바꾼다.
  // 그래서 둘이 갈라질 수 있고, 갈라지면 화면과 청구가 어긋난다.
  assert.equal(DIGITAL_STORY_PRICE_KRW, PRODUCTS.single.amount);
});

test("권당 단가가 나누어떨어진다 — 결제 시트가 「권당 ○○원」을 표시한다", () => {
  for (const k of KEYS) {
    const { amount, books } = PRODUCTS[k];
    assert.equal(
      amount % books,
      0,
      `${k}: ${amount}원 / ${books}권이 나누어떨어지지 않는다 — 표시 권당가가 반올림돼 합계와 어긋난다`,
    );
  }
  assert.equal(unitPriceKrw("single"), 6900);
  // 판매 중단된 묶음 — 그때 판 값 그대로(지난 주문 원장과 대조되는 값이다).
  assert.equal(unitPriceKrw("bundle3"), 7900);
  assert.equal(unitPriceKrw("bundle5"), 6900);
});

test("🔴 [ADR-0072] 단권 6,900 — 서버 청구액", () => {
  assert.equal(PRODUCTS.single.amount, 6900);
  assert.equal(DIGITAL_STORY_PRICE_KRW, 6900);
});

test("🔴 [ADR-0072] 묶음 둘은 판매 중단 — 단권과 리포트만 새 주문을 받는다", () => {
  assert.deepEqual([...RETIRED_PRODUCTS].sort(), ["bundle3", "bundle5"]);
  assert.equal(isSellableProduct("single"), true);
  assert.equal(isSellableProduct("report"), true);
  assert.equal(isSellableProduct("bundle3"), false);
  assert.equal(isSellableProduct("bundle5"), false);
  // 카탈로그에서는 지우지 않는다 — 지난 주문의 이용권·환불이 권수를 읽는다.
  assert.equal(resolveProduct("bundle3")?.books, 3);
  assert.equal(resolveProduct("bundle5")?.books, 5);
});

test("🔴 [ADR-0072] 무료 한 권은 새로 내주지 않는다", () => {
  assert.equal(FREE_BOOK_GRANTS_OPEN, false);
});

test("팔고 있는 묶음이 있다면 권당이 단권보다 싸야 한다 — 안 그러면 묶음을 살 이유가 없다", () => {
  // ADR-0072 이후 팔고 있는 묶음은 0개다(묶음 7,900 > 단권 6,900 이라 되살리려면 값부터 다시 정해야 한다 — 이 테스트가 그걸 막는다).
  const sellableBundles = KEYS.filter((k) => k !== "single" && isSellableProduct(k));
  for (const k of sellableBundles) {
    assert.ok(unitPriceKrw(k) < unitPriceKrw("single"), `${k} 권당 ${unitPriceKrw(k)} ≥ 단권 ${unitPriceKrw("single")}`);
  }
});

test("권수가 많을수록 총액도 크다 — 더 많이 주면서 더 싸게 받는 조합 금지", () => {
  assert.ok(PRODUCTS.bundle3.amount > PRODUCTS.single.amount);
  assert.ok(PRODUCTS.bundle5.amount > PRODUCTS.bundle3.amount);
  assert.ok(PRODUCTS.bundle3.books > PRODUCTS.single.books);
  assert.ok(PRODUCTS.bundle5.books > PRODUCTS.bundle3.books);
});

test("resolveProduct: 아는 키만 해석한다", () => {
  for (const k of KEYS) {
    const r = resolveProduct(k);
    assert.equal(r?.key, k);
    assert.equal(r?.amount, PRODUCTS[k].amount);
    assert.equal(r?.books, PRODUCTS[k].books);
  }
});

test("🔴 resolveProduct: 모르는 값은 null — 기본값으로 떨어지면 5권을 단권값에 판다", () => {
  for (const bad of ["", "Single", "bundle4", "bundle_3", " single", 1, null, undefined, {}, []]) {
    assert.equal(resolveProduct(bad as unknown), null, `${JSON.stringify(bad)}가 통과했다`);
  }
});

test("🔴 resolveProduct: 프로토타입 체인 속성이 상품이 되면 안 된다", () => {
  // `PRODUCTS["toString"]`은 함수지만 상품이 아니다 — 룩업이 객체 프로토타입을 타면
  // 임의 키가 "상품"으로 해석될 수 있다.
  for (const bad of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
    assert.equal(resolveProduct(bad), null, `${bad}가 상품으로 해석됐다`);
  }
});

test("🔴 유효기간은 12개월을 넘지 않는다 — 넘기면 토스 입점 불가", () => {
  assert.ok(Number.isInteger(CREDIT_VALID_DAYS));
  assert.ok(CREDIT_VALID_DAYS > 0);
  assert.ok(CREDIT_VALID_DAYS <= 365, `${CREDIT_VALID_DAYS}일 — 12개월 초과는 입점 불가`);
  // 🔴 2026-10-06 2차 승인으로 **180일 확정**. 약관(제7조 ④)에 적힌 숫자라 함께 바꿔야 한다.
  assert.equal(CREDIT_VALID_DAYS, 180, "유효기간이 바뀌었다 — 약관 제7조 ④도 같은 커밋에서 고칠 것");
});
