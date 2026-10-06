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
 *   E — 환불이 **남은 권수 × 권당 단가**인데 단가가 상품마다 다르다 → 건별 단가가 필요
 * 그래서 이용권은 «구매 건(lot)»으로 보관하고, 잔량은 그 합으로 **계산**한다.
 * 합계를 따로 저장하지 않는다 — 진실이 둘이 되면 어긋나는 날이 온다.
 */

import { PRODUCTS, CREDIT_VALID_DAYS, unitPriceKrw, type ProductKey } from "./pricing.ts";

/** 이용권 한 덩어리 — `story_credit_lots` 한 행에 대응한다. */
export interface CreditLot {
  id: string;
  productKey: ProductKey;
  /** 적립 당시 권수 */
  granted: number;
  /** 아직 안 쓴 권수 */
  remaining: number;
  /** 적립 당시 권당 단가(원) — 나중에 가격이 바뀌어도 **이 값으로** 환불한다 */
  unitPriceKrw: number;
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

/**
 * 한 주문의 **환불 가능액**(결정 E) — 남은 권수 × 그 주문의 권당 단가.
 * 이미 쓴 권수는 환불하지 않는다. 만료된 lot도 환불하지 않는다(유효기간이 지나면 권리가 없다).
 */
export function refundableKrw(lot: CreditLot, now: Date): number {
  if (!isLive(lot, now)) return 0;
  return lot.remaining * lot.unitPriceKrw;
}

/**
 * 적립할 lot의 재료 — confirm-payment가 이걸로 행을 만든다.
 * 적립할 권수가 0이면(단권) `null` — **행을 만들지 않는다.**
 */
export function lotToCreate(
  productKey: ProductKey,
  paidAt: Date,
): { granted: number; remaining: number; unitPriceKrw: number; expiresAt: string } | null {
  const granted = creditsForProduct(productKey);
  if (granted <= 0) return null;
  return {
    granted,
    remaining: granted,
    unitPriceKrw: unitPriceKrw(productKey),
    expiresAt: expiresAtFrom(paidAt),
  };
}
