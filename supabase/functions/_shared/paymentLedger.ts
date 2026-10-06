/**
 * 주문 원장(payment_orders) 대조 판정 — 순수 로직.
 *
 * confirm-payment·toss-webhook의 거부/승인 결정을 IO 없는 함수로 분리해
 * node --test로 검증한다(보안 10단계 성공기준 ①②③이 이 파일의 테스트다).
 * DB 읽기/쓰기·Toss API 호출은 각 Edge 함수가 하고, "이 상태에서 승인해도 되는가"의
 * 판단은 전부 여기로 모은다 — 판정이 두 함수에 흩어지면 한쪽이 조용히 약해진다.
 */

export interface PaymentLedgerRow {
  id: string;
  /**
   * 🔴 **null 일 수 있다**(2026-10-06). 책장에서 묶음만 사는 경로에는 대상 책이 없다.
   *    기존 주문은 전부 값이 있다 — NOT NULL 을 «완화»만 했다.
   */
  story_id: string | null;
  user_id: string;
  amount: number;
  status: "pending" | "confirmed" | "failed";
  payment_key: string | null;
  /**
   * [결제 귀속 2026-10-06] 이 결제를 데려온 유입 출처 꼬리표. 옛 주문은 `null`이다.
   * 🔴 **거부 판정에 쓰지 않는다** — `assessConfirm`·`assessTossApiResult`의 3중 대조에
   *    이 값이 끼면 귀속 실패가 결제를 막는다. 승인 **뒤** 계측에만 쓴다.
   */
  funnel_source?: string | null;
  /**
   * 무엇을 샀는가. **null 은 단품 시절의 주문**이다(이 기능 이전 행) — 'single' 로 읽는다.
   * 🔴 적립 권수는 **이 원장이 정한다.** 승인 때 클라이언트 말을 다시 듣지 않는다.
   */
  product_key?: string | null;
  /** 이 결제로 이용권에 쌓일 권수. null 은 0 과 같게 읽는다(단품 시절 행). */
  credits_granted?: number | null;
  /** 마지막 갱신 시각. confirmed 행에서는 **승인 시각**이다(만료 계산의 기준). */
  updated_at?: string | null;
}

export type ConfirmAssessment =
  | { kind: "reject"; httpStatus: number; reason: string }
  /** 같은 주문·같은 paymentKey의 재확인 — 승인 리다이렉트 이중 히트는 성공으로 응답(멱등) */
  | { kind: "already-confirmed" }
  | { kind: "proceed" };

/** Toss confirm 요청을 원장과 대조. Toss API를 부르기 *전*의 1차 게이트. */
export function assessTossConfirm(input: {
  ledger: PaymentLedgerRow | null;
  userId: string;
  paymentKey: unknown;
  orderId: unknown;
  amount: unknown;
}): ConfirmAssessment {
  const { ledger, userId, paymentKey, orderId, amount } = input;

  // ① 필수 필드 — 빈/불량 바디는 402 (성공기준 ①: 결제 증빙 없는 승인 시도 차단)
  if (typeof paymentKey !== "string" || paymentKey.trim() === "") {
    return { kind: "reject", httpStatus: 402, reason: "missing paymentKey" };
  }
  if (typeof orderId !== "string" || orderId.trim() === "") {
    return { kind: "reject", httpStatus: 402, reason: "missing orderId" };
  }
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    return { kind: "reject", httpStatus: 402, reason: "missing amount" };
  }

  // 원장에 없는 주문 = 서버가 발급한 적 없는 orderId (클라 자작 주문 차단)
  if (!ledger) {
    return { kind: "reject", httpStatus: 402, reason: "unknown order" };
  }
  // 남의 주문 — 존재 여부를 드러내지 않는다(confirm-payment의 404 은닉과 같은 취지)
  if (ledger.user_id !== userId) {
    return { kind: "reject", httpStatus: 404, reason: "order not found" };
  }

  if (ledger.status === "confirmed") {
    // 같은 키의 재확인 = 승인 리다이렉트 새로고침/이중 히트 → 멱등 성공.
    // 다른 키 = 승인 끝난 주문에 다른 결제를 붙이려는 시도 → 거부(성공기준 ③).
    return ledger.payment_key === paymentKey
      ? { kind: "already-confirmed" }
      : { kind: "reject", httpStatus: 402, reason: "order already confirmed" };
  }
  if (ledger.status === "failed") {
    return { kind: "reject", httpStatus: 402, reason: "order already failed — create a new order" };
  }

  // ② 금액 위조 — 원장이 진실. 클라가 보낸 amount는 대조용일 뿐이다.
  if (amount !== ledger.amount) {
    return { kind: "reject", httpStatus: 402, reason: "amount mismatch" };
  }

  return { kind: "proceed" };
}

/**
 * Toss API 응답(confirm 응답 또는 GET /v1/payments/{paymentKey} 조회)을 원장과 대조.
 * Toss가 200을 줬어도 상태·금액·주문이 원장과 어긋나면 승인하지 않는다.
 */
export function assessTossApiResult(
  verified: { status?: unknown; totalAmount?: unknown; orderId?: unknown },
  ledger: PaymentLedgerRow,
): { ok: true } | { ok: false; reason: string } {
  if (verified.status !== "DONE") {
    return { ok: false, reason: `payment status is ${String(verified.status)}` };
  }
  if (verified.totalAmount !== ledger.amount) {
    return { ok: false, reason: "paid amount does not match order ledger" };
  }
  if (verified.orderId !== ledger.id) {
    return { ok: false, reason: "orderId does not match order ledger" };
  }
  return { ok: true };
}
