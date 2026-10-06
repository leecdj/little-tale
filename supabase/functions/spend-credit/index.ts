import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { isBundleEnabledServer } from "../_shared/bundleGate.ts";

/**
 * spend-credit — 이용권 1장을 써서 책 한 권을 연다.
 *
 * ## 아이는 이 함수가 돈 것을 모른다
 * 잔량이 있으면 페이월이 **아예 안 뜨고** 서버가 조용히 한 장을 쓴다(ADR-0064 결정 2).
 * 그래서 응답에 잔량·가격·「사용했어요」 같은 말을 담지 않는다 — 호출부가 그걸 그리면
 * 아이 화면에 재화가 나타난다.
 *
 * ## 차감과 열기는 **DB 트랜잭션 하나**다
 * `spend_story_credit` RPC 가 소유권 확인·lot 잠금·차감·paid 마킹을 한 번에 한다.
 * 애플리케이션에서 두 번의 UPDATE 로 나누면 그 사이에서 실패했을 때
 * **이용권만 사라지고 책은 안 열린다**(결제 기록도 없어 환불 근거가 애매해진다).
 *
 * ## 🔴 서버 게이트
 * 묶음이 꺼져 있으면 이용권도 존재하지 않는다 — 이 경로도 함께 닫는다.
 * 프런트 플래그(`VITE_BUNDLE`)는 `import.meta.env` 라 Deno 에서 안 먹는다(`bundleGate.ts`).
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    if (!isBundleEnabledServer()) {
      return errorResponse("bundle not available", 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // verify_jwt + 함수 내 getUser 이중 확인 — confirm-payment·create-payment-order 와 같은 패턴.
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
      // 아래에서 400
    }
    /**
     * 🔴 `storyId` 는 **필수**다. confirm-payment 의 폴백(「최근 in-progress 를 고른다」)을
     *    여기 들여오면 안 된다 — 그쪽은 방금 결제한 흐름이라 대상이 거의 확실하지만,
     *    이용권은 **아무 때나 쓸 수 있어** 엉뚱한 책을 여는 창이 훨씬 넓다.
     */
    const storyId = typeof body.storyId === "string" ? body.storyId.trim() : "";
    if (!storyId) {
      return errorResponse("storyId required", 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const { data, error } = await admin.rpc("spend_story_credit", {
      p_user_id: user.id,
      p_story_id: storyId,
    });
    if (error) {
      console.error("[spend-credit] rpc failed", error);
      return errorResponse("spend failed", 500);
    }

    const result = (data ?? {}) as { ok?: boolean; reason?: string; already?: boolean };
    if (!result.ok) {
      // 소유가 아니면 404(존재 여부 비노출) · 잔량 없으면 402(결제가 필요하다는 뜻)
      if (result.reason === "not_found") return errorResponse("story not found", 404);
      if (result.reason === "no_credit") return errorResponse("no credit", 402);
      return errorResponse("spend failed", 500);
    }

    // 🔴 잔량을 돌려주지 않는다 — 호출부가 그걸 아이 화면에 그릴 수 있다(ADR-0064 결정 2).
    //    부모 화면의 잔량은 별도 경로가 책임진다.
    return successResponse({ ok: true, storyId, already: result.already === true });
  } catch (error) {
    console.error("[spend-credit] unhandled error", error);
    return errorResponse(error instanceof Error ? error.message : "spend-credit failed", 500);
  }
});
