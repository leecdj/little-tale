/**
 * [2026-10-20 · ADR-0070] **리포트 결제는 책 퍼널로 세지 않는다** — 소스 계약 검사(Edge 는 Deno 라 node:test 가 못 띄운다).
 *
 * 막는 결함: 무료 한 권을 받았던 부모가 9,900원 리포트를 사면 `second_book_paid`(ADR-0068 T3 **판정 숫자**)가 올라가고,
 * `payment_confirmed`(관리자 여정 25)에 리포트가 섞인다 — 검수 [심각]. 판정은 **원장**(`product_key`)이 한다.
 * 그리고 승인 응답이 `productKey` 를 실어야 착지가 책/리포트를 표식이 아니라 원장으로 가른다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";

const code = (rel: string) =>
  readFileSync(new URL(rel, import.meta.url), "utf8")
    .split("\n")
    .filter((l) => { const t = l.trim(); return t && !t.startsWith("//") && !t.startsWith("*") && !t.startsWith("/*"); })
    .join("\n");

const CONFIRM = code("../confirm-payment/index.ts");
const WEBHOOK = code("../toss-webhook/index.ts");

for (const [name, src] of [["confirm-payment", CONFIRM], ["toss-webhook", WEBHOOK]] as const) {
  test(`🔴 ${name}: 리포트 판정이 원장 product_key 로 서고, 두 계측 호출보다 앞에 있다`, () => {
    const iJudge = src.indexOf('product_key === "report"');
    const iConfirmed = src.indexOf('bumpFunnel("payment_confirmed"');
    const iSecond = src.indexOf('bumpFunnel("second_book_paid"');
    assert.ok(iJudge > 0, "리포트 판정(product_key === \"report\")이 없다 — 리포트가 책 퍼널로 센다");
    assert.ok(iConfirmed > iJudge && iSecond > iJudge, "판정이 계측 뒤에 있다 — 계측이 먼저 올라간다");
    assert.ok(/isReportOrder/.test(src.slice(iJudge, iConfirmed)), "판정 결과가 payment_confirmed 호출 조건에 들어가지 않는다");
    assert.ok(!/body\.productKey|body\?\.productKey/.test(src.slice(0, iJudge + 60)), "판정이 요청 본문을 본다 — 원장을 봐야 한다");
  });
}

test("🔴 confirm-payment 응답이 원장의 productKey 를 싣는다 — 착지가 표식이 아니라 원장으로 가른다", () => {
  assert.ok(/successResponse\(\{[^}]*productKey:\s*targetLedger\?\.product_key/.test(CONFIRM), "응답에 productKey 가 없다");
});

test("🔴 착지(PaymentSuccess)는 productKey 를 1순위로, 표식은 폴백으로만 본다", () => {
  const page = readFileSync(new URL("../../../src/pages/PaymentSuccess.tsx", import.meta.url), "utf8");
  assert.ok(/confirmed\.productKey === "report"/.test(page), "착지가 원장 값을 안 본다");
  assert.ok(/confirmed\.productKey === undefined && !confirmed\.storyId && reportReturn/.test(page), "표식 폴백이 productKey 가 **없을 때만** 서지 않는다 — stale 표식이 책장 묶음을 리포트로 보낸다");
});
