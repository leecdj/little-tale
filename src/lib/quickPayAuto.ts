/** 카카오 왕복을 넘어 «무엇을 사려 했나»를 들고 가는 표식 — 머리말은 `quickPayLogin.ts`. 순수 함수(테스트 대상). */
import type { CheckoutProductKey } from "./checkoutProduct.ts";

export const QUICK_PAY_AUTO_KEY = "quick_pay_auto_v1";
/** 카카오 왕복은 길어야 몇 분이다 — 그보다 오래된 표식은 결제창을 자동으로 열 근거가 못 된다. */
export const QUICK_PAY_AUTO_TTL_MS = 15 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function saveQuickPayAuto(store: Store | undefined | null, productKey: CheckoutProductKey, nowMs: number): void {
  try { store?.setItem(QUICK_PAY_AUTO_KEY, JSON.stringify({ productKey, at: nowMs })); } catch { /* 저장 못 하면 돌아와서 시트가 한 번 더 묻는다 */ }
}

/** 지우지 않고 들여다본다 — 복귀 화면이 «결제 창 여는 중»을 처음부터 띄울지 정할 때. */
export function hasQuickPayAuto(store: Pick<Storage, "getItem"> | undefined | null): boolean {
  try { return !!store?.getItem(QUICK_PAY_AUTO_KEY); } catch { return false; }
}

/** 꺼내면서 지운다 — 한 번만 쓴다(새로고침이 결제창을 또 띄우지 않게). */
export function takeQuickPayAuto(store: Store | undefined | null, nowMs: number): CheckoutProductKey | null {
  let raw: string | null = null;
  try { raw = store?.getItem(QUICK_PAY_AUTO_KEY) ?? null; store?.removeItem(QUICK_PAY_AUTO_KEY); } catch { return null; }
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { productKey?: unknown; at?: unknown };
    if (typeof v.productKey !== "string" || typeof v.at !== "number") return null;
    if (nowMs - v.at > QUICK_PAY_AUTO_TTL_MS || nowMs < v.at) return null;
    return v.productKey as CheckoutProductKey;
  } catch {
    return null;
  }
}

