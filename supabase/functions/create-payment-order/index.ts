import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { resolveOwnedStoryId } from "../_shared/storyOwnership.ts";
import { DIGITAL_STORY_PRICE_KRW } from "../_shared/pricing.ts";

/**
 * create-payment-order — 결제창을 열기 *전에* 서버가 주문 원장을 발급한다.
 *
 * 왜: 금액·대상 스토리의 진실을 서버가 먼저 기록해야 confirm-payment가
 * "클라가 보낸 금액"이 아니라 "서버가 발급한 주문"과 대조할 수 있다
 * (보안 10단계 성공기준 ② — 금액 위조 차단의 전제).
 *
 * 흐름: JWT 유저 확인 → 스토리 소유권 해석(storyId 없으면 최근 in-progress) →
 *       payment_orders에 pending row 삽입(금액 = 서버 상수) → { orderId, storyId, amount } 반환.
 * 프런트는 orderId·amount를 그대로 Toss 결제창에 넘긴다(재계산 금지).
 *
 * TOSS 키 불필요 — 원장 발급은 DB 작업뿐이라 mock/실검증 모드 공통으로 안전하다
 * (mock 모드 프런트는 이 함수를 호출하지 않는다 — VITE_TOSS_CLIENT_KEY 분기).
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // 유저 확인 (verify_jwt=true + 함수 내 getUser 이중 확인 — confirm-payment와 동일 패턴)
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return errorResponse("unauthorized", 401);
    }

    let body: { storyId?: string } = {};
    try {
      body = await req.json();
    } catch {
      // storyId 없이도 동작 — 서버가 in-progress row를 해석
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const owned = await resolveOwnedStoryId(admin, user.id, body.storyId);
    if (!owned.ok) {
      return errorResponse(owned.error, owned.httpStatus);
    }

    // 같은 스토리의 동일 금액 pending 주문이 있으면 재사용(검수 반영 2026-07-30) —
    // 결제창 이탈 후 재시도마다 새 행이 쌓이는 것을 막고, orderId가 안정적이라 멱등에도 유리.
    const { data: existing, error: exErr } = await admin
      .from("payment_orders")
      .select("id")
      .eq("story_id", owned.storyId)
      .eq("user_id", user.id)
      .eq("amount", DIGITAL_STORY_PRICE_KRW)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (exErr) {
      console.error("[create-payment-order] pending lookup failed", exErr);
      return errorResponse("order lookup failed", 500);
    }
    if (existing) {
      return successResponse({
        ok: true,
        orderId: existing.id,
        storyId: owned.storyId,
        amount: DIGITAL_STORY_PRICE_KRW,
      });
    }

    const { data: order, error: insErr } = await admin
      .from("payment_orders")
      .insert({
        story_id: owned.storyId,
        user_id: user.id,
        amount: DIGITAL_STORY_PRICE_KRW,
      })
      .select("id")
      .single();
    if (insErr || !order) {
      console.error("[create-payment-order] insert failed", insErr);
      return errorResponse("order creation failed", 500);
    }

    return successResponse({
      ok: true,
      orderId: order.id,
      storyId: owned.storyId,
      amount: DIGITAL_STORY_PRICE_KRW,
    });
  } catch (error) {
    console.error("[create-payment-order] unhandled error", error);
    return errorResponse(
      error instanceof Error ? error.message : "create-payment-order failed",
      500,
    );
  }
});
