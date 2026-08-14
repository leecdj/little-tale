import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { assessTossApiResult, type PaymentLedgerRow } from "../_shared/paymentLedger.ts";
import { guardPaidCall, type Limits } from "../_shared/rateLimit.ts";

/**
 * 웹훅 한도 — 다른 scope보다 **한 자릿수 넉넉하다.** 이유는 아래 호출부 주석 참조:
 * 정상 웹훅을 막는 손해(결제 복구 지연)가 아웃바운드 낭비보다 크다.
 *
 * - `global` 100,000/일 — 사실상 끄기. 전역 축은 **공격자가 채우면 Toss까지 막는** 공유
 *   자원이라, 여기서는 방어가 아니라 공격 표면이 된다. 실질 방어는 IP 축이 한다.
 * - `ip` 120/10분 — 한 IP가 초당 0.2건. 결제 상태 변경이 그 속도로 오는 일은 없다.
 * - `story` 100,000/일 — subject를 안 넘기므로 IP 일일 축으로 쓰인다. 넉넉히.
 *
 * env override: `TOSS_WH_RL_GLOBAL_MAX` · `TOSS_WH_RL_IP_WINDOW_MAX` · `TOSS_WH_RL_SUBJECT_MAX`.
 */
const TOSS_WEBHOOK_LIMITS: Limits = { global: 100_000, ip: 120, story: 100_000 };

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

    /**
     * ⚠️ **여기서 400을 쓰지 마라** (2026-08-14 수정 — 예전엔 400이었다).
     *
     * 위 §응답 규약대로 **Toss는 200이 아닌 응답을 재시도한다.** 그런데 이 함수가 읽는 것은
     * `data.paymentKey` 하나뿐이라, paymentKey를 안 싣는 이벤트를 하나라도 구독하면
     * (`DEPOSIT_CALLBACK` = 가상계좌 입금 알림이 대표적) 매번 400이 나가고 **Toss가 무한히
     * 재시도**한다. 잘못된 바디는 재시도해도 영원히 잘못된 바디다 — 재시도를 유도할 이유가 없다.
     *
     * 아래 "Toss가 모르는 paymentKey" 경로가 이미 같은 이유로 200을 쓴다 — 규약을 맞춘다.
     * 🚫 200 대신 4xx로 되돌리지 말 것. 되돌리려면 구독 이벤트 화이트리스트가 선행돼야 한다.
     */
    let body: { data?: { paymentKey?: unknown }; paymentKey?: unknown } = {};
    try {
      body = await req.json();
    } catch {
      console.warn("[toss-webhook] invalid body — ignored");
      return jsonOk({ ignored: true, reason: "invalid body" });
    }
    const rawKey = body?.data?.paymentKey ?? body?.paymentKey;
    if (typeof rawKey !== "string" || rawKey.trim() === "") {
      // 우리가 다루지 않는 이벤트 타입(취소·입금콜백 등)이 대부분 여기로 온다.
      console.warn("[toss-webhook] no paymentKey — ignored");
      return jsonOk({ ignored: true, reason: "missing paymentKey" });
    }

    /**
     * 레이트리밋 — **막으려는 것은 위조가 아니라 아웃바운드 낭비**다.
     * 위조 이벤트는 바로 아래 Toss 재조회가 무력화한다(§보안 원칙). 남는 손해는 누군가
     * 이 엔드포인트를 두들길 때마다 **우리가 Toss API를 대신 호출해 주는 것**이다.
     * 그래서 가드를 바디 파싱 뒤·재조회 **직전**에 둔다 — 형식이 틀린 폭주는 JSON 파싱
     * 비용만 쓰고 위에서 끝나고, 비싼 경로만 계량된다.
     *
     * 🔴 **한도를 넉넉히 잡는 이유**: 이 웹훅은 "돈은 나갔는데 책이 안 열림"의 유일한 복구
     * 경로다. 정상 트래픽을 막는 손해가 낭비보다 훨씬 크다. 다행히 축이 IP라 공격자 폭주는
     * **공격자 IP의 버킷만** 채운다 — Toss의 IP는 자기 버킷을 따로 갖는다.
     * 그리고 막혀도 **429는 Toss가 재시도**하므로 이벤트가 사라지지 않는다(유실이 아니라 지연).
     *
     * ⚠️ 세션이 없는 서버-서버 호출이라 계정 축은 성립하지 않는다(`actorFromAuthHeader` → null).
     *    IP 축이 되는 것이 여기서는 폴백이 아니라 **의도된 동작**이다.
     * ⚠️ `subject`를 넘기지 않는다 — subject 버킷은 만료가 없어서, paymentKey를 subject로
     *    쓰면 재시도가 쌓인 결제 하나가 **영구히 복구 불가**가 될 수 있다.
     */
    const rlBlocked = await guardPaidCall(req, "toss-webhook", TOSS_WEBHOOK_LIMITS, "TOSS_WH_RL");
    if (rlBlocked) return rlBlocked;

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
