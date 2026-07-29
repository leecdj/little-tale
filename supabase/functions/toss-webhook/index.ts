import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { assessTossApiResult, type PaymentLedgerRow } from "../_shared/paymentLedger.ts";

/**
 * toss-webhook — confirm 실패 복구 경로 (보안 10단계 성공기준 ④).
 *
 * 시나리오: 결제는 Toss에서 승인됐는데(과금 발생) 유저 브라우저가 confirm-payment에
 * 도달하지 못함(성공 리다이렉트 중 이탈·네트워크 단절). 이때 Toss가 이 웹훅으로
 * 상태 변경을 알려주면 원장을 대조해 paid를 복구한다 — 돈 냈는데 책이 잠기는 사고 방지.
 *
 * 보안 원칙: **웹훅 바디를 신뢰하지 않는다.** paymentKey만 취해 Toss API로 재조회하고
 * (GET /v1/payments/{paymentKey}, secret 인증), 응답을 원장과 대조해서만 승인한다.
 * verify_jwt=false(외부 서버 호출)지만 secret 재조회가 위조 이벤트를 무력화한다 —
 * 공격자가 아무 바디를 보내도 Toss가 "실결제 DONE"이라고 답하는 paymentKey 없이는 무효.
 *
 * 응답 규약: 처리 완료/무시 = 200 (Toss는 200 외 응답을 재시도한다), 서버 오류 = 500(재시도 유도).
 * 취소·환불 이벤트는 여기서 다루지 않는다(승인 복구 전용 — 환불 플로우는 Toss 오픈 후속).
 *
 * ⚠️ 운영 배선: Toss 개발자센터 > 웹훅에 이 함수 URL을 등록해야 실제로 호출된다.
 */
serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }

  try {
    const tossSecret = Deno.env.get("TOSS_SECRET_KEY");
    if (!tossSecret || tossSecret.trim() === "") {
      // 키 미주입 = 실검증 모드 아님 — 웹훅은 배선 전 (mock 모드에선 도달할 일도 없다)
      return new Response(JSON.stringify({ ok: false, error: "not wired" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }

    let body: { data?: { paymentKey?: unknown }; paymentKey?: unknown } = {};
    try {
      body = await req.json();
    } catch {
      return new Response(JSON.stringify({ ok: false, error: "invalid body" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }
    const rawKey = body?.data?.paymentKey ?? body?.paymentKey;
    if (typeof rawKey !== "string" || rawKey.trim() === "") {
      return new Response(JSON.stringify({ ok: false, error: "missing paymentKey" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    // 재조회 — 이벤트 바디가 아니라 Toss API 응답이 진실
    const basic = btoa(`${tossSecret}:`);
    const res = await fetch(
      `https://api.tosspayments.com/v1/payments/${encodeURIComponent(rawKey)}`,
      { headers: { Authorization: `Basic ${basic}` } },
    );
    if (!res.ok) {
      // Toss가 모르는 paymentKey = 위조/무관 이벤트 — 재시도 가치 없음, 200으로 종결
      console.warn("[toss-webhook] payment lookup failed", res.status);
      return jsonOk({ ignored: true });
    }
    const verified = (await res.json()) as {
      status?: unknown;
      totalAmount?: unknown;
      orderId?: unknown;
    };
    if (typeof verified.orderId !== "string" || verified.orderId === "") {
      return jsonOk({ ignored: true });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const { data, error: ledErr } = await admin
      .from("payment_orders")
      .select("id, story_id, user_id, amount, status, payment_key")
      .eq("id", verified.orderId)
      .maybeSingle();
    if (ledErr) {
      console.error("[toss-webhook] ledger lookup failed", ledErr);
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }
    const ledger = data as PaymentLedgerRow | null;
    if (!ledger) {
      // 우리 원장에 없는 주문(타 환경 테스트 등) — 무시
      return jsonOk({ ignored: true });
    }
    if (ledger.status === "confirmed") {
      // confirm-payment가 이미 전이시킴 — 단 "원장 confirmed ≠ stories paid 성공"
      // (검수 지적 2026-07-30): 전이 직후 stories UPDATE가 실패했을 수 있다.
      // 이 웹훅이 그 케이스의 최후 안전망이므로 paid 마킹(멱등)을 반드시 수행하고 종결한다.
      const { error: convergeErr } = await admin
        .from("stories")
        .update({ payment_status: "paid", last_saved_at: new Date().toISOString() })
        .eq("id", ledger.story_id);
      if (convergeErr) {
        console.error("[toss-webhook] paid converge failed", convergeErr);
        return new Response(JSON.stringify({ ok: false }), { status: 500 }); // Toss 재시도 유도
      }
      return jsonOk({ ok: true, already: true });
    }

    const apiCheck = assessTossApiResult(verified, ledger);
    if (!apiCheck.ok) {
      // DONE 아님(취소·대기 등) 또는 금액 불일치 — 승인 복구 대상 아님
      console.warn("[toss-webhook] not confirmable:", apiCheck.reason);
      return jsonOk({ ignored: true });
    }

    // pending → confirmed (confirm-payment와 동일 전이 가드 — 경쟁 시 한쪽만 성공)
    const { data: updRows, error: updErr } = await admin
      .from("payment_orders")
      .update({ status: "confirmed", payment_key: rawKey, updated_at: new Date().toISOString() })
      .eq("id", ledger.id)
      .eq("status", "pending")
      .select("id");
    if (updErr) {
      console.error("[toss-webhook] ledger confirm failed", updErr);
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }
    if (!updRows || updRows.length === 0) {
      return jsonOk({ ok: true, already: true });
    }

    const { error: paidErr } = await admin
      .from("stories")
      .update({ payment_status: "paid", last_saved_at: new Date().toISOString() })
      .eq("id", ledger.story_id);
    if (paidErr) {
      console.error("[toss-webhook] mark paid failed", paidErr);
      return new Response(JSON.stringify({ ok: false }), { status: 500 });
    }

    // 전이가 성공한 쪽에서만 카운트 — confirm-payment 경로와 이중 카운트 없음
    bumpFunnel("payment_confirmed");
    console.log(`[toss-webhook] recovered payment for order ${ledger.id}`);
    return jsonOk({ ok: true });
  } catch (error) {
    console.error("[toss-webhook] unhandled error", error);
    return new Response(JSON.stringify({ ok: false }), { status: 500 });
  }
});

function jsonOk(payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}
