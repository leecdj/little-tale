import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { shouldMockApprove } from "../_shared/paymentGate.ts";

/**
 * confirm-payment — 결제 승인의 유일한 서버측 진입점.
 *
 * 흐름:
 *   1. Authorization 헤더의 유저 JWT로 사용자 확인 (verify_jwt=true + 함수 내 getUser 이중 확인)
 *   2. 대상 스토리 소유권 검증 (child_profiles.parent_id = user.id)
 *      - storyId 있으면 그 row, 없으면 유저의 in-progress row (구 markInProgressPaid 서버 이식)
 *   3. (Toss seam) TOSS_SECRET_KEY 있으면 /v1/payments/confirm로 결제 실검증
 *   4. service role로 payment_status='paid' 마킹
 *
 * ⚠️ 정직성: TOSS_SECRET_KEY가 없는 현 단계에선 결제 실검증을 건너뛰고(mock),
 *    "소유자가 요청했다"만 확인해 paid 마킹한다. 진짜 결제 강제는 키 주입 시 완성된다.
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // ── 1. 유저 확인 (요청자 JWT 컨텍스트) ──
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return errorResponse("unauthorized", 401);
    }

    let body: { storyId?: string; paymentKey?: string; orderId?: string; amount?: number } = {};
    try {
      body = await req.json();
    } catch {
      // storyId 없이도 동작(in-progress 마킹) — 빈 바디 허용
    }
    const { storyId, paymentKey, orderId, amount } = body;

    const admin = createClient(supabaseUrl, serviceKey);

    // ── 2. 소유권 검증 → 마킹 대상 story id 확정 ──
    // 유저의 child_profile id 집합 (RLS 우회 service role이므로 parent_id 필터 필수)
    const { data: profiles, error: profErr } = await admin
      .from("child_profiles")
      .select("id")
      .eq("parent_id", user.id);
    if (profErr) {
      console.error("[confirm-payment] child_profiles lookup failed", profErr);
      return errorResponse("profile lookup failed", 500);
    }
    const profileIds = (profiles ?? []).map((p) => p.id);
    if (profileIds.length === 0) {
      return errorResponse("no owned profile", 403);
    }

    let targetStoryId: string | null = null;
    if (storyId) {
      // 지정 story가 이 유저 소유인지 확인 (소유 아니면 404 — 존재 여부 노출 안 함)
      const { data: story, error: sErr } = await admin
        .from("stories")
        .select("id, child_profile_id")
        .eq("id", storyId)
        .maybeSingle();
      if (sErr) {
        console.error("[confirm-payment] story lookup failed", sErr);
        return errorResponse("story lookup failed", 500);
      }
      if (!story || !profileIds.includes(story.child_profile_id)) {
        return errorResponse("story not found", 404);
      }
      targetStoryId = story.id;
    } else {
      // storyId 없으면 유저의 가장 최근 in-progress row (구 markInProgressPaid 로직 서버 이식)
      const { data: inprog, error: ipErr } = await admin
        .from("stories")
        .select("id")
        .in("child_profile_id", profileIds)
        .eq("status", "in-progress")
        .order("last_saved_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (ipErr) {
        console.error("[confirm-payment] in-progress lookup failed", ipErr);
        return errorResponse("in-progress lookup failed", 500);
      }
      if (!inprog) {
        return errorResponse("no in-progress story", 404);
      }
      targetStoryId = inprog.id;
    }

    // ── 3. Toss 실검증 seam ──
    const tossSecret = Deno.env.get("TOSS_SECRET_KEY");
    if (!shouldMockApprove(tossSecret)) {
      // TODO(toss/Phase 3D): 활성화 시 아래 실검증을 켠다. 실패하면 402로 막고 paid 마킹하지 않는다.
      //   const basic = btoa(`${tossSecret}:`);
      //   const res = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      //     method: "POST",
      //     headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/json" },
      //     body: JSON.stringify({ paymentKey, orderId, amount }),
      //   });
      //   if (!res.ok) return errorResponse("payment verification failed", 402);
      //   const verified = await res.json();
      //   // verified.status === 'DONE' && verified.totalAmount === amount 확인
      if (!paymentKey || !orderId || typeof amount !== "number") {
        return errorResponse("missing toss payment fields", 400);
      }
      // 실검증 배선 전까지는 안전하게 막는다(키가 있는데 배선이 없으면 승인 X).
      return errorResponse("toss verification not yet wired", 402);
    }

    // ── 4. paid 마킹 (service role) ──
    const { error: updErr } = await admin
      .from("stories")
      .update({ payment_status: "paid", last_saved_at: new Date().toISOString() })
      .eq("id", targetStoryId);
    if (updErr) {
      console.error("[confirm-payment] mark paid failed", updErr);
      return errorResponse("mark paid failed", 500);
    }

    // 익명 퍼널 카운터(F4) — 결제 확정. PII 없음(단계명만, storyId 미전달).
    bumpFunnel("payment_confirmed");
    return successResponse({ ok: true, storyId: targetStoryId, mock: true });
  } catch (error) {
    console.error("[confirm-payment] unhandled error", error);
    return errorResponse(error instanceof Error ? error.message : "confirm-payment failed", 500);
  }
});
