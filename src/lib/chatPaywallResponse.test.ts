/**
 * 403 페이월 신호의 판별 계약.
 * 🔴 status만 보면 안 된다 — Supabase 게이트웨이가 다른 이유로 403을 줄 수 있다.
 *    본문 discriminator까지 맞아야 페이월로 인정한다(fail-safe: 모르면 페이월 아님 = 기존 오류 경로).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isChatPaywallResponse, CHAT_PAYWALL_ERROR } from "./chatPaywallResponse.ts";

const res = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

test("403 + chat_paywall_required면 페이월이다", async () => {
  assert.equal(await isChatPaywallResponse(res(403, { error: CHAT_PAYWALL_ERROR })), true);
});

test("402는 페이월이 아니다 — AI 크레딧 부족으로 이미 점유돼 있다", async () => {
  assert.equal(await isChatPaywallResponse(res(402, { error: CHAT_PAYWALL_ERROR })), false);
});

test("403이어도 다른 이유면 페이월이 아니다", async () => {
  assert.equal(await isChatPaywallResponse(res(403, { error: "forbidden" })), false);
});

test("본문이 JSON이 아니어도 던지지 않는다", async () => {
  assert.equal(
    await isChatPaywallResponse(new Response("nope", { status: 403 })),
    false,
  );
});

test("응답을 소비하지 않는다 — 호출부가 본문을 다시 읽을 수 있다", async () => {
  const r = res(403, { error: CHAT_PAYWALL_ERROR });
  await isChatPaywallResponse(r);
  const body = await r.json();
  assert.equal(body.error, CHAT_PAYWALL_ERROR);
});
