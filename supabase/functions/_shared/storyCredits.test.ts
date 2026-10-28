import { test } from "node:test";
import assert from "node:assert/strict";
import {
  creditsToGrant,
  creditsForProduct,
  expiresAtFrom,
  isLive,
  liveBalance,
  canSpend,
  pickLotToSpend,
  refundQuote,
  REFUND_FULL_GRACE_DAYS,
  lotToCreate,
  ledgerProductKey,
  type CreditLot,
} from "./storyCredits.ts";
import { CREDIT_VALID_DAYS, PRODUCTS, BUNDLE_ERA_SINGLE_PRICE_KRW } from "./pricing.ts";

const NOW = new Date("2026-10-06T00:00:00Z");
const day = (n: number) => new Date(NOW.getTime() + n * 86400000).toISOString();

function lot(over: Partial<CreditLot> = {}): CreditLot {
  return {
    id: "lot-1",
    productKey: "bundle3",
    granted: 2,
    remaining: 2,
    orderTotalKrw: 23700,
    singlePriceKrw: 9900,
    expiresAt: day(365),
    ...over,
  };
}

/* ── 적립 권수 ───────────────────────────────────────────────── */

test("🔴 지금 여는 한 권은 적립하지 않는다 — 3권 사고 4권 보면 안 된다", () => {
  assert.equal(creditsToGrant(1), 0);
  assert.equal(creditsToGrant(3), 2);
  assert.equal(creditsToGrant(5), 4);
});

test("creditsToGrant: 말이 안 되는 입력은 0", () => {
  for (const bad of [0, -1, 2.5, NaN, Infinity]) {
    assert.equal(creditsToGrant(bad), 0, `${bad}가 적립됐다`);
  }
});

test("creditsForProduct: 상품 키로 바로 — 단권은 0", () => {
  assert.equal(creditsForProduct("single"), 0);
  assert.equal(creditsForProduct("bundle3"), 2);
  assert.equal(creditsForProduct("bundle5"), 4);
});

/* ── 만료 ────────────────────────────────────────────────────── */

test("만료는 결제일 + 유효기간 — 결제 건마다 따로(결정 D)", () => {
  const a = expiresAtFrom(new Date("2026-10-06T09:00:00Z"));
  const b = expiresAtFrom(new Date("2026-12-25T09:00:00Z"));
  assert.notEqual(a, b, "두 결제가 같은 날 만료되면 건별 계산이 아니다");
  const diff = (new Date(a).getTime() - new Date("2026-10-06T09:00:00Z").getTime()) / 86400000;
  assert.equal(Math.round(diff), CREDIT_VALID_DAYS);
});

test("🔴 만료된 lot은 잔량에 안 들어간다 — 들어가면 못 쓰는 권수를 보여준다", () => {
  const expired = lot({ expiresAt: day(-1) });
  assert.equal(isLive(expired, NOW), false);
  assert.equal(liveBalance([expired], NOW), 0);
  assert.equal(canSpend([expired], NOW), false);
});

test("경계: 만료 시각 '정각'은 이미 끝난 것으로 본다", () => {
  const atEdge = lot({ expiresAt: NOW.toISOString() });
  assert.equal(isLive(atEdge, NOW), false);
});

test("remaining 0은 살아 있지 않다", () => {
  assert.equal(isLive(lot({ remaining: 0 }), NOW), false);
});

/* ── 잔량 ────────────────────────────────────────────────────── */

test("잔량은 살아 있는 lot들의 합", () => {
  const lots = [
    lot({ id: "a", remaining: 2 }),
    lot({ id: "b", remaining: 4, productKey: "bundle5", orderTotalKrw: 34500 }),
    lot({ id: "c", remaining: 3, expiresAt: day(-5) }), // 만료 — 안 센다
  ];
  assert.equal(liveBalance(lots, NOW), 6);
  assert.equal(canSpend(lots, NOW), true);
});

test("lot이 하나도 없으면 잔량 0", () => {
  assert.equal(liveBalance([], NOW), 0);
  assert.equal(canSpend([], NOW), false);
  assert.equal(pickLotToSpend([], NOW), null);
});

/* ── 차감 순서 ───────────────────────────────────────────────── */

test("🔴 먼저 만료될 것부터 쓴다 — 아니면 먼저 산 게 만료돼 사라진다", () => {
  const soon = lot({ id: "soon", expiresAt: day(10) });
  const later = lot({ id: "later", expiresAt: day(300) });
  assert.equal(pickLotToSpend([later, soon], NOW)?.id, "soon");
  assert.equal(pickLotToSpend([soon, later], NOW)?.id, "soon");
});

test("만료일이 같으면 결정론적으로 고른다 — 같은 입력에 같은 답", () => {
  const a = lot({ id: "aaa" });
  const b = lot({ id: "bbb" });
  assert.equal(pickLotToSpend([b, a], NOW)?.id, "aaa");
  assert.equal(pickLotToSpend([a, b], NOW)?.id, "aaa");
});

test("만료된 것은 고르지 않는다", () => {
  const dead = lot({ id: "dead", expiresAt: day(-1) });
  const alive = lot({ id: "alive", expiresAt: day(200) });
  assert.equal(pickLotToSpend([dead, alive], NOW)?.id, "alive");
});

/* ── 환불 (편집장 승인 2026-10-06 · 2차) ───────────────────── */

const order = (over: Partial<Parameters<typeof refundQuote>[0]> = {}) => ({
  productKey: "bundle3" as const,
  totalKrw: PRODUCTS.bundle3.amount,
  singlePriceKrw: BUNDLE_ERA_SINGLE_PRICE_KRW,
  remaining: 2,
  paidAt: NOW,
  ...over,
});
const later = (days: number) => new Date(NOW.getTime() + days * 86400000);

test("7일 이내 + 한 권도 안 썼으면 전액 — 책장에서 묶음만 산 경우", () => {
  const q = refundQuote(order({ remaining: 3 }), later(6));
  assert.equal(q.krw, 23700);
  assert.equal(q.reason, "full_within_grace");
  assert.equal(q.usedBooks, 0);
});

test("🔴 7일이 지나면 전액이 아니다 — 안 썼어도 차감 규칙으로 넘어간다", () => {
  const q = refundQuote(order({ remaining: 3 }), later(REFUND_FULL_GRACE_DAYS + 1));
  assert.equal(q.reason, "used_deducted");
  assert.equal(q.krw, 23700); // 쓴 게 0이라 차감도 0 — 금액은 같지만 사유가 다르다
});

test("🔴 쓴 권수는 **단권가 9,900원**으로 차감한다 — 권당 단가가 아니다", () => {
  // 편집장 예시: 3권 23,700원에서 1권 사용 후 환불 → 13,800원
  const q = refundQuote(order({ remaining: 2 }), later(10));
  assert.equal(q.usedBooks, 1);
  assert.equal(q.krw, 13800);
  assert.equal(q.reason, "used_deducted");
  // 권당 단가(7,900)로 계산했다면 15,800이 나온다 — 그 안은 덮였다
  assert.notEqual(q.krw, 15800);
});

test("결제와 동시에 연 책도 «쓴 권수»에 든다 — 안 그러면 한 권을 공짜로 돌려준다", () => {
  // 묶음 3권을 페이월에서 사면 그 자리에서 1권이 열린다 → remaining 2
  assert.equal(refundQuote(order({ remaining: 2 }), later(1)).usedBooks, 1);
  // 그래서 7일 이내여도 전액이 아니다
  assert.equal(refundQuote(order({ remaining: 2 }), later(1)).reason, "used_deducted");
});

test("🔴 남은 권수가 있어도 환불액이 0이 되는 구간이 있다 — 약관에 명시해야 한다", () => {
  // 5권 34,500에서 4권 사용 → 34,500 − 39,600 < 0
  const q = refundQuote(
    { productKey: "bundle5", totalKrw: 34500, singlePriceKrw: 9900, remaining: 1, paidAt: NOW },
    later(20),
  );
  assert.equal(q.usedBooks, 4);
  assert.equal(q.remainingBooks, 1, "남은 권수는 분명히 1이다");
  assert.equal(q.krw, 0, "그런데 환불액은 0 — 이게 분쟁이 되는 자리다");
  assert.equal(q.reason, "nothing_left");
});

test("음수로 내려가지 않는다", () => {
  const q = refundQuote(
    { productKey: "bundle5", totalKrw: 34500, singlePriceKrw: 9900, remaining: 0, paidAt: NOW },
    later(20),
  );
  assert.ok(q.krw >= 0);
});

test("🔴 유효기간이 지나면 0 — 미사용분 소멸", () => {
  const q = refundQuote(order({ remaining: 3 }), later(CREDIT_VALID_DAYS + 1));
  assert.equal(q.krw, 0);
  assert.equal(q.reason, "expired");
});

test("유효기간 경과는 유예기간보다 세다 — 둘 다 해당해도 소멸", () => {
  // paidAt으로부터 180일 뒤인데 «그 시점 기준 7일 이내»인 척할 수는 없다.
  const q = refundQuote(order({ remaining: 3 }), later(CREDIT_VALID_DAYS));
  assert.equal(q.reason, "expired");
});

test("remaining이 권수를 넘어도 깨지지 않는다 — 데이터가 틀려도 음수 사용권수는 안 만든다", () => {
  const q = refundQuote(order({ remaining: 99 }), later(1));
  assert.equal(q.usedBooks, 0);
  assert.equal(q.remainingBooks, PRODUCTS.bundle3.books);
});

/* ── 적립 재료 ───────────────────────────────────────────────── */

test("🔴 단권은 lot을 만들지 않는다 — 만들면 공짜 책이 한 권 생긴다", () => {
  assert.equal(lotToCreate("single", NOW), null);
});

test("번들은 권수·단가·만료가 채워진 lot 재료를 준다", () => {
  const a = lotToCreate("bundle3", NOW);
  assert.deepEqual(a, {
    granted: 2,
    remaining: 2,
    orderTotalKrw: 23700,
    singlePriceKrw: 9900,
    expiresAt: expiresAtFrom(NOW),
  });
  const b = lotToCreate("bundle5", NOW);
  assert.equal(b?.granted, 4);
});

test("적립 직후 그 lot은 바로 쓸 수 있다", () => {
  const made = lotToCreate("bundle3", NOW)!;
  const fresh: CreditLot = { id: "new", productKey: "bundle3", ...made };
  assert.equal(isLive(fresh, NOW), true);
  assert.equal(liveBalance([fresh], NOW), 2);
});

/* ── 원장이 적립을 정한다 (Task 6) ──────────────────────────── */

test("🔴 묶음 주문만 적립 대상이다", () => {
  assert.equal(ledgerProductKey({ product_key: "bundle3" }), "bundle3");
  assert.equal(ledgerProductKey({ product_key: "bundle5" }), "bundle5");
});

test("🔴 단품은 적립하지 않는다 — 적립하면 공짜 책이 한 권 생긴다", () => {
  assert.equal(ledgerProductKey({ product_key: "single" }), null);
});

test("🔴 product_key 가 null 인 과거 주문에 이용권이 생기지 않는다", () => {
  // 이 기능 이전의 주문은 전부 null 이다. 'single' 로 읽어 적립 0.
  assert.equal(ledgerProductKey({ product_key: null }), null);
  assert.equal(ledgerProductKey({}), null);
  assert.equal(ledgerProductKey(null), null);
  assert.equal(ledgerProductKey(undefined), null);
});

test("🔴 모르는 키는 조용히 null — 원장이 오염돼도 권수를 주지 않는다", () => {
  for (const bad of ["bundle4", "BUNDLE3", " bundle3", "toString", "__proto__", ""]) {
    assert.equal(ledgerProductKey({ product_key: bad }), null, `${bad}가 적립됐다`);
  }
});

test("🔴 [ADR-0072] 단권가가 6,900 으로 내려도 묶음 환불은 동결된 9,900 으로 차감한다 — 약관 제8조 ④", () => {
  assert.equal(PRODUCTS.single.amount, 6900, "전제: 라이브 단권가가 내렸다");
  // 3권 23,700원에서 1권 사용 → 23,700 − 9,900 = 13,800 (라이브 단가로 셌다면 16,800)
  const q = refundQuote(order({ remaining: 2 }), later(10));
  assert.equal(q.krw, 13800);
  assert.notEqual(q.krw, 23700 - 6900);
  // 새로 박히는 lot 도 9,900 을 동결한다(배포 전 발급 · 배포 뒤 승인되는 묶음 주문)
  assert.equal(lotToCreate("bundle3", NOW)?.singlePriceKrw, 9900);
  assert.equal(lotToCreate("bundle5", NOW)?.singlePriceKrw, 9900);
  assert.equal(lotToCreate("single", NOW), null, "단권은 lot 이 없다");
});
