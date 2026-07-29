/**
 * 보안 10단계 성공기준 ①②③의 실행 가능한 형태.
 * ① 결제 증빙 없는 승인 시도 → 402  ② 금액 위조 → 원장 대조 거부  ③ paymentKey 재사용 → 거부
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { assessTossConfirm, assessTossApiResult, type PaymentLedgerRow } from "./paymentLedger.ts";

const LEDGER: PaymentLedgerRow = {
  id: "order-1",
  story_id: "story-1",
  user_id: "user-1",
  amount: 9900,
  status: "pending",
  payment_key: null,
};
const BASE = { ledger: LEDGER, userId: "user-1", paymentKey: "pk-1", orderId: "order-1", amount: 9900 };

test("① 필수 필드 누락 — paymentKey/orderId/amount 없으면 402", () => {
  for (const partial of [
    { paymentKey: undefined }, { paymentKey: "  " },
    { orderId: undefined }, { orderId: "" },
    { amount: undefined }, { amount: "9900" }, { amount: NaN },
  ]) {
    const r = assessTossConfirm({ ...BASE, ...partial } as Parameters<typeof assessTossConfirm>[0]);
    assert.equal(r.kind, "reject", JSON.stringify(partial));
    assert.equal((r as { httpStatus: number }).httpStatus, 402);
  }
});

test("서버가 발급한 적 없는 orderId(원장 미존재) → 402", () => {
  const r = assessTossConfirm({ ...BASE, ledger: null });
  assert.deepEqual(r, { kind: "reject", httpStatus: 402, reason: "unknown order" });
});

test("남의 주문 → 404 (존재 여부 은닉)", () => {
  const r = assessTossConfirm({ ...BASE, userId: "attacker" });
  assert.equal(r.kind, "reject");
  assert.equal((r as { httpStatus: number }).httpStatus, 404);
});

test("② 금액 위조 — 원장과 다른 amount는 402 (원장이 진실)", () => {
  const r = assessTossConfirm({ ...BASE, amount: 100 });
  assert.deepEqual(r, { kind: "reject", httpStatus: 402, reason: "amount mismatch" });
});

test("③ 승인 끝난 주문에 다른 paymentKey → 402 (재사용 거부)", () => {
  const r = assessTossConfirm({
    ...BASE,
    ledger: { ...LEDGER, status: "confirmed", payment_key: "pk-original" },
    paymentKey: "pk-other",
  });
  assert.equal(r.kind, "reject");
  assert.equal((r as { httpStatus: number }).httpStatus, 402);
});

test("승인 리다이렉트 이중 히트(같은 주문·같은 키) → 멱등 성공", () => {
  const r = assessTossConfirm({
    ...BASE,
    ledger: { ...LEDGER, status: "confirmed", payment_key: "pk-1" },
  });
  assert.deepEqual(r, { kind: "already-confirmed" });
});

test("failed 주문은 재승인 불가 → 402 (새 주문을 만들어야 함)", () => {
  const r = assessTossConfirm({ ...BASE, ledger: { ...LEDGER, status: "failed" } });
  assert.equal(r.kind, "reject");
});

test("정상 — pending·소유자·금액 일치면 proceed", () => {
  assert.deepEqual(assessTossConfirm(BASE), { kind: "proceed" });
});

test("Toss API 응답 대조 — DONE 아님/금액 불일치/주문 불일치는 전부 거부", () => {
  assert.equal(assessTossApiResult({ status: "CANCELED", totalAmount: 9900, orderId: "order-1" }, LEDGER).ok, false);
  assert.equal(assessTossApiResult({ status: "DONE", totalAmount: 100, orderId: "order-1" }, LEDGER).ok, false);
  assert.equal(assessTossApiResult({ status: "DONE", totalAmount: 9900, orderId: "other" }, LEDGER).ok, false);
  assert.equal(assessTossApiResult({ status: "DONE", totalAmount: 9900, orderId: "order-1" }, LEDGER).ok, true);
});
