/**
 * 이용권(「남은 이야기」) 순수 로직.
 *
 * DB를 모르는 계산만 둔다 — 적립 권수, 만료일, 차감 순서, 환불액.
 * 여기에 Supabase 호출을 섞지 말 것: 이 파일이 테스트 가능한 이유가 그것이다.
 *
 * ## 왜 잔량이 숫자 하나가 아닌가 (2026-10-06 개정)
 *
 * 편집장 확정 두 가지가 스칼라 잔량으로는 계산 불가다:
 *   D — 유효기간이 **결제일로부터 1년**이고 결제 건마다 따로 센다 → 건별 만료일이 필요
 *   E — 환불이 **결제 총액 − (쓴 권수 × 결제 당시 단품가)** 인데 둘 다 건별로 다르다 →
 *       결제 시점의 총액과 단품가를 **건별로 동결**해야 한다
 * 그래서 이용권은 «구매 건(lot)»으로 보관하고, 잔량은 그 합으로 **계산**한다.
 * 합계를 따로 저장하지 않는다 — 진실이 둘이 되면 어긋나는 날이 온다.
 */

import { PRODUCTS, CREDIT_VALID_DAYS, BUNDLE_ERA_SINGLE_PRICE_KRW, type ProductKey } from "./pricing.ts";

/** 이용권 한 덩어리 — `story_credit_lots` 한 행에 대응한다. */
export interface CreditLot {
  id: string;
  productKey: ProductKey;
  /** 적립 당시 권수 */
  granted: number;
  /** 아직 안 쓴 권수 */
  remaining: number;
  /**
   * 결제 당시 **주문 총액**(원). 환불의 출발점이다.
   * 🔴 라이브 카탈로그를 다시 보지 않는다 — 그때 낸 돈을 기준으로 돌려줘야 한다.
   */
  orderTotalKrw: number;
  /**
   * 결제 당시 **단품 가격**(원). 환불에서 쓴 권수를 차감하는 단가다.
   * 🔴 이것도 동결한다 — 약관이 「단품 상품의 판매가격(**결제 당시** 9,900원)」이라고 약속하므로,
   *    나중에 단품가를 올리면 옛 구매자의 환불액이 계약 문구와 달라진다(2026-10-06 검수 [심각]).
   */
  singlePriceKrw: number;
  /** 만료 시각(ISO) */
  expiresAt: string;
}

/**
 * 이 결제로 **이용권에 쌓이는** 권수.
 *
 * 🔴 지금 여는 책 한 권은 빼고 센다 — 3권을 사면 이 책 1권 + 이용권 2권이다.
 *    빼지 않으면 3권을 사고 4권을 보게 된다.
 */
export function creditsToGrant(books: number): number {
  if (!Number.isInteger(books) || books < 1) return 0;
  return books - 1;
}

/** 상품 키로 바로 — 호출부가 `PRODUCTS`를 다시 열지 않게. */
export function creditsForProduct(key: ProductKey): number {
  return creditsToGrant(PRODUCTS[key].books);
}

/** 결제 시각으로부터의 만료 시각. 결제 건마다 따로 계산한다(결정 D). */
export function expiresAtFrom(paidAt: Date): string {
  const t = new Date(paidAt.getTime());
  t.setUTCDate(t.getUTCDate() + CREDIT_VALID_DAYS);
  return t.toISOString();
}

/** 아직 살아 있는 lot인가 — 안 만료됐고 남은 권수가 있다. */
export function isLive(lot: CreditLot, now: Date): boolean {
  return lot.remaining > 0 && new Date(lot.expiresAt).getTime() > now.getTime();
}

/** 지금 쓸 수 있는 총 권수 — 만료된 것은 세지 않는다. */
export function liveBalance(lots: readonly CreditLot[], now: Date): number {
  return lots.reduce((sum, l) => (isLive(l, now) ? sum + l.remaining : sum), 0);
}

export function canSpend(lots: readonly CreditLot[], now: Date): boolean {
  return liveBalance(lots, now) > 0;
}

/**
 * 다음에 쓸 lot — **먼저 만료될 것부터**.
 *
 * 🔴 늦게 산 것을 먼저 쓰면 먼저 산 것이 만료돼 사라진다 — 손님이 손해본다.
 *    만료일이 같으면 id 순으로 결정론적으로 고른다(같은 입력에 같은 답이 나와야 한다).
 */
export function pickLotToSpend(lots: readonly CreditLot[], now: Date): CreditLot | null {
  const live = lots.filter((l) => isLive(l, now));
  if (live.length === 0) return null;
  return live.slice().sort((a, b) => {
    const d = new Date(a.expiresAt).getTime() - new Date(b.expiresAt).getTime();
    return d !== 0 ? d : a.id.localeCompare(b.id);
  })[0];
}

/* ───────────────────────── 환불 (약관에 적히는 계산) ───────────────────────── */

/**
 * 한 권도 안 썼으면 **전액 환불**이 되는 유예 기간(일).
 * 편집장 승인 2026-10-06(2차). 약관에 적히는 숫자다 — 바꾸면 약관도 같은 커밋에서 바꾼다.
 */
export const REFUND_FULL_GRACE_DAYS = 7;

export type RefundReason =
  /** 7일 이내 + 한 권도 안 씀 → 전액 */
  | "full_within_grace"
  /** 쓴 권수를 단권가로 차감한 잔액 */
  | "used_deducted"
  /** 유효기간 경과 → 미사용분 소멸 */
  | "expired"
  /** 차감하고 나니 남는 게 없다 */
  | "nothing_left";

export interface RefundQuote {
  krw: number;
  reason: RefundReason;
  /** 이미 쓴 권수(결제 때 바로 연 그 책을 포함한다) */
  usedBooks: number;
  /** 아직 안 쓴 권수 */
  remainingBooks: number;
}

/**
 * 묶음 주문의 환불액 (편집장 승인 2026-10-06 — **1차의 「권당 단가」 안을 덮는다**).
 *
 * 규칙:
 *   ① 결제 후 `REFUND_FULL_GRACE_DAYS` 이내 **그리고 한 권도 안 썼으면** → 전액
 *   ② 그 밖에는 → 주문 총액 − (쓴 권수 × **단권가 9,900원**)
 *   ③ 유효기간(`CREDIT_VALID_DAYS`) 경과 → 0 (미사용분 소멸)
 *
 * 🔴 차감 단가가 **권당 단가(7,900·6,900)가 아니라 단권가(9,900)** 인 것이 핵심이다.
 *    묶음 할인은 «끝까지 쓸 때» 주는 것이라, 중간에 그만두면 쓴 만큼은 정가로 센다.
 *    예: 3권 23,700원에서 1권 사용 후 환불 → 23,700 − 9,900 = **13,800원**.
 *
 * ⚠️ 그래서 **남은 권수가 있어도 환불액이 0이 되는 구간이 생긴다.**
 *    5권(34,500)에서 4권을 쓰면 34,500 − 39,600 < 0 → 0원인데 1권이 남아 있다.
 *    이건 결함이 아니라 위 규칙의 귀결이다. 다만 **고객에게는 그렇게 안 보인다** —
 *    약관에 「차감 후 잔액이 없으면 환불액이 없습니다」를 명시하지 않으면 분쟁이 된다.
 *
 * 🔴 `usedBooks`는 **결제와 동시에 연 그 책을 포함한다.** 묶음을 사면 그 자리에서 한 권이
 *    열리기 때문이다(책장에서 묶음만 산 경우에만 0). 포함하지 않으면 한 권을 공짜로 돌려준다.
 */
export function refundQuote(
  order: {
    productKey: ProductKey;
    /** 결제 당시 총액 — lot 에 동결된 값을 넘긴다 */
    totalKrw: number;
    /** 결제 당시 단품가 — lot 에 동결된 값을 넘긴다 */
    singlePriceKrw: number;
    remaining: number;
    paidAt: Date;
  },
  now: Date,
): RefundQuote {
  const books = PRODUCTS[order.productKey].books;
  /**
   * ⚠️ clamp 방향이 **비대칭**이고, 그건 의도다.
   *   · `remaining` 이 음수로 오염 → 0 으로 올린다 = 쓴 권수를 최대로 본다 = **환불 최소**
   *   · `remaining` 이 권수 초과로 오염 → books 로 내린다 = 쓴 권수를 0 으로 본다 = **환불 최대**
   * 즉 양쪽 다 «데이터가 틀렸을 때 계산이 터지지 않는 것»을 택했지, 어느 한쪽에 유리하게
   * 기울인 것이 아니다. 오염된 `remaining` 자체는 DB check 제약(`0 <= remaining <= granted`)이
   * 먼저 막으므로, 여기 도달하는 경우는 코드 버그뿐이다 — **그때는 조용히 틀린 돈을 주느니
   * 양 끝으로 튀어 눈에 띄는 쪽**이 낫다.
   */
  const remainingBooks = Math.max(0, Math.min(order.remaining, books));
  const usedBooks = books - remainingBooks;

  if (now.getTime() >= new Date(expiresAtFrom(order.paidAt)).getTime()) {
    return { krw: 0, reason: "expired", usedBooks, remainingBooks };
  }

  const graceEnds = order.paidAt.getTime() + REFUND_FULL_GRACE_DAYS * 86400000;
  if (usedBooks === 0 && now.getTime() <= graceEnds) {
    return { krw: order.totalKrw, reason: "full_within_grace", usedBooks, remainingBooks };
  }

  // 🔴 라이브 카탈로그(`PRODUCTS.single.amount`)가 아니라 **동결된 결제 당시 단품가**를 쓴다.
  //    약관이 「결제 당시」라고 약속했고, 단품가는 앞으로 바뀔 수 있다.
  const deducted = order.totalKrw - usedBooks * order.singlePriceKrw;
  if (deducted <= 0) {
    return { krw: 0, reason: "nothing_left", usedBooks, remainingBooks };
  }
  return { krw: deducted, reason: "used_deducted", usedBooks, remainingBooks };
}

/**
 * 적립할 lot의 재료 — confirm-payment가 이걸로 행을 만든다.
 * 적립할 권수가 0이면(단권) `null` — **행을 만들지 않는다.**
 */
export function lotToCreate(
  productKey: ProductKey,
  paidAt: Date,
): {
  granted: number;
  remaining: number;
  orderTotalKrw: number;
  singlePriceKrw: number;
  expiresAt: string;
} | null {
  const granted = creditsForProduct(productKey);
  if (granted <= 0) return null;
  return {
    granted,
    remaining: granted,
    // 🔴 환불 재료 둘을 **결제 시점에 박는다**(`story_credit_lots.order_total_krw`·`single_price_krw`).
    //    나중에 가격이 바뀌어도 그때 낸 돈과 그때의 단품가로 계산해야 약관과 어긋나지 않는다.
    orderTotalKrw: PRODUCTS[productKey].amount,
    // 🔴 [ADR-0072] 라이브 단권가(6,900)가 아니라 **묶음을 팔던 때의 단권가**(9,900) — 약관 제8조 ④ 의 숫자다.
    singlePriceKrw: BUNDLE_ERA_SINGLE_PRICE_KRW,
    expiresAt: expiresAtFrom(paidAt),
  };
}

/**
 * 원장 행에서 **적립 대상 상품 키**를 읽는다 — 적립할 게 없으면 `null`.
 *
 * 🔴 여기가 「무엇을 적립하나」의 **유일한 출처**다. 요청 본문을 보지 않는다.
 * 🔴 `product_key` 가 null 인 행은 **단품 시절의 주문**이다(이 기능 이전). 'single' 로 읽고,
 *    단품은 적립이 0이므로 null 을 돌려준다 — 과거 주문에 이용권이 생기지 않는다.
 * 🔴 모르는 키도 null — 원장이 오염됐을 때 **조용히 권수를 주지 않는다.**
 */
export function ledgerProductKey(
  row: { product_key?: string | null } | null | undefined,
): ProductKey | null {
  const key = row?.product_key ?? "single";
  if (!Object.prototype.hasOwnProperty.call(PRODUCTS, key)) return null;
  const k = key as ProductKey;
  return creditsForProduct(k) > 0 ? k : null;
}

/**
 * 승인 흐름에서 **적립을 실행할지**와 그 재료를 한 번에 정한다.
 *
 * ## 왜 함수로 뽑았나 (2026-10-06 검수 [심각])
 *
 * 적립 블록을 Edge 핸들러 안에 인라인으로 두었더니, **정상 승인 경로에서 원장 변수가
 * 세팅되지 않아 적립이 한 번도 실행되지 않았다.** 소스 문자열 검사도, 「블록을 지우면
 * 빨개지는가」 변이 시험도 그 구멍을 못 봤다 — 둘 다 **「있는가」만 재고 「도달하는가」를
 * 안 쟀기** 때문이다. 도달성은 실행해 봐야 안다.
 *
 * 그래서 판정을 **IO 없는 함수**로 꺼낸다. 핸들러는 이 함수가 돌려준 것을 그대로 insert 하고,
 * 테스트는 「원장이 이러면 이게 나온다」를 **실행으로** 확인한다.
 *
 * `null` = 적립할 것이 없다(단품·과거 주문·오염된 키·원장 없음).
 */
export function grantFromLedger(
  ledger: { id: string; user_id: string; product_key?: string | null } | null | undefined,
  paidAt: Date,
): {
  user_id: string;
  order_id: string;
  product_key: ProductKey;
  granted: number;
  remaining: number;
  order_total_krw: number;
  single_price_krw: number;
  expires_at: string;
} | null {
  if (!ledger) return null;
  const key = ledgerProductKey(ledger);
  if (!key) return null;
  const made = lotToCreate(key, paidAt);
  if (!made) return null;
  return {
    user_id: ledger.user_id,
    order_id: ledger.id,
    product_key: key,
    granted: made.granted,
    remaining: made.remaining,
    order_total_krw: made.orderTotalKrw,
    single_price_krw: made.singlePriceKrw,
    expires_at: made.expiresAt,
  };
}
