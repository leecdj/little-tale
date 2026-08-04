import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { resolveOwnedStoryId } from "../_shared/storyOwnership.ts";
import { DIGITAL_STORY_PRICE_KRW } from "../_shared/pricing.ts";
// 공유 귀속 — 토큰 형식 검증만 재사용한다(비밀은 저장하지 않고 share id로 바꾼다).
import { isWellFormedToken } from "../_shared/shareLink.ts";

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

    let body: { storyId?: string; referredByShare?: string } = {};
    try {
      body = await req.json();
    } catch {
      // storyId 없이도 동작 — 서버가 in-progress row를 해석
    }

    const admin = createClient(supabaseUrl, serviceKey);
    // storyId가 없으면 폴백이 대상을 정한다 — **이미 산 책은 후보에서 뺀다.**
    // 넣으면 결제 끝난 책에 새 주문이 발급되고, 아래 409 `already_paid`가 그제야 막는다.
    const owned = await resolveOwnedStoryId(admin, user.id, body.storyId, {
      fallbackPaymentStatus: "unpaid",
    });
    if (!owned.ok) {
      return errorResponse(owned.error, owned.httpStatus);
    }

    // 🔴 이미 결제가 끝난 책이면 **주문을 만들지 않는다** (2026-07-31 편집장 결정).
    //
    // 왜 서버가 막는가: 프런트는 `hasPaidDigital`이 false로 보이면 결제 버튼을 다시 띄운다.
    // 그 상태는 실제로 도달한다 — 결제 후 빈 책에 착지했던 R4, 오래 켜둔 탭, 다른 기기.
    // 고객이 "책이 안 보여서 다시 결제"하는 것이 가장 흔한 이중과금 시나리오다.
    // 테스트 키 구간에선 돈이 안 빠지지만 라이브 키에선 **실제 이중 청구**가 된다.
    //
    // 원장(confirmed 주문)과 stories.payment_status **둘 다** 본다 — mock·레거시 경로로
    // paid가 된 책은 원장에 주문이 없을 수 있고, 반대로 stories 갱신만 실패한 경우도 있다.
    // 어느 한쪽이라도 "샀다"고 하면 산 것으로 취급한다(과금 쪽으로 기울지 않는다).
    // 🔴 fail-CLOSED — 조회가 실패하면 "결제 안 했다"로 넘기지 않는다.
    // 비대칭이 이 선택을 강제한다: 오탐(정상 결제를 막음)은 사용자가 다시 눌러 복구되지만,
    // fail-open으로 새는 이중과금은 **환불 경로가 아직 없어 되돌릴 방법이 없다**
    // (toss-webhook은 취소·환불 이벤트를 다루지 않는다). 게다가 payment_orders에는
    // story당 confirmed 중복을 막는 유니크 제약이 없어 **이 가드가 유일한 방어선**이다.
    // 같은 함수 아래 pending 조회(exErr)와 동일한 패턴으로 맞춘다. (검수 지적 2026-07-31)
    const [paidOrderRes, storyRowRes] = await Promise.all([
      admin
        .from("payment_orders")
        .select("id")
        .eq("story_id", owned.storyId)
        .eq("user_id", user.id)
        .eq("status", "confirmed")
        .limit(1)
        .maybeSingle(),
      admin
        .from("stories")
        .select("payment_status")
        .eq("id", owned.storyId)
        .maybeSingle(),
    ]);
    if (paidOrderRes.error || storyRowRes.error) {
      console.error(
        "[create-payment-order] paid-state lookup failed",
        paidOrderRes.error?.message ?? storyRowRes.error?.message,
      );
      return errorResponse("payment status check failed", 500);
    }
    const paidOrder = paidOrderRes.data;
    const storyRow = storyRowRes.data;
    if (paidOrder || storyRow?.payment_status === "paid") {
      // 409 + storyId — 프런트가 결제창 대신 그 책으로 보내도록(막기만 하면 "왜 안 되지"로 끝난다).
      return errorResponse("already_paid", 409, { storyId: owned.storyId });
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

    /**
     * [공유 귀속 2026-08-04 · P5] 이 결제를 데려온 공유 링크를 기록한다.
     *
     * 왜 방문자 식별자를 만들지 않는가: 필요한 것은 "이 방문자가 누구인가"가 아니라
     * **"이 결제가 어느 링크에서 왔나"**다. 토큰은 부모가 만든 링크의 ID이지
     * 방문자의 신분증이 아니라, 처리방침의 "행태 추적 도구 미사용"을 건드리지 않는다.
     *
     * 🔴 **토큰이 아니라 share id를 저장한다.** 토큰은 그 자체로 책을 여는 비밀이라
     * (평문 저장), 두 번째 테이블에 복제하면 유출면이 두 배가 된다.
     *
     * 실패는 전부 조용한 null이다 — 귀속은 있으면 좋은 정보이지 결제의 조건이 아니다.
     * 여기서 400을 던지면 잘못된 ref 하나가 **결제를 막는다**.
     */
    let referredByShare: string | null = null;
    if (isWellFormedToken(body.referredByShare)) {
      const { data: refShare } = await admin
        .from("story_shares")
        .select("id")
        .eq("token", body.referredByShare)
        .is("revoked_at", null)
        .maybeSingle();
      referredByShare = (refShare as { id?: string } | null)?.id ?? null;
    }

    const { data: order, error: insErr } = await admin
      .from("payment_orders")
      .insert({
        story_id: owned.storyId,
        user_id: user.id,
        amount: DIGITAL_STORY_PRICE_KRW,
        ...(referredByShare ? { referred_by_share: referredByShare } : {}),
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
