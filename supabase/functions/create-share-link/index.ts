import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { generateShareToken, assessShareEligibility } from "../_shared/shareLink.ts";
import { STORYBOOK_PAGE_COUNT } from "../_shared/storyPageCount.ts";

/**
 * create-share-link — 읽기 전용 공개 링크 **발급/취소** (F9).
 *
 * 설계: docs/superpowers/specs/2026-07-31-f9-share-link-design.md
 * 인증: verify_jwt=true + 함수 내 getUser 이중(confirm-payment 패턴).
 * 자격: 결제 완료 + 완성 + 페이지 온전성 — 판정은 _shared/shareLink.ts(단위 테스트로 잠김).
 *
 * ⚠️ 토큰 생성이 **서버 전용**인 이유: 클라가 만들면 예측 가능한 값이 들어올 수 있고,
 * story_shares는 클라 쓰기 권한이 0이라(마이그레이션 revoke) 이 함수가 유일한 발급 경로다.
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return errorResponse("unauthorized", 401);

    let body: { storyId?: string; action?: string } = {};
    try {
      body = await req.json();
    } catch {
      return errorResponse("invalid body", 400);
    }
    const { storyId } = body;
    const action = body.action === "revoke" ? "revoke" : "create";
    if (typeof storyId !== "string" || storyId.length < 8) {
      return errorResponse("storyId required", 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);

    // ── 소유권 검증 (child_profiles.parent_id 경유 — confirm-payment와 같은 단일 소유 모델) ──
    const { data: profiles, error: profErr } = await admin
      .from("child_profiles")
      .select("id")
      .eq("parent_id", user.id);
    if (profErr) {
      console.error("[create-share-link] profile lookup failed", profErr.message);
      return errorResponse("profile lookup failed", 500);
    }
    const profileIds = (profiles ?? []).map((p) => p.id);
    if (profileIds.length === 0) return errorResponse("story not found", 404);

    const { data: story, error: storyErr } = await admin
      .from("stories")
      .select("id, child_profile_id, payment_status, status, pages")
      .eq("id", storyId)
      .maybeSingle();
    if (storyErr) {
      console.error("[create-share-link] story lookup failed", storyErr.message);
      return errorResponse("story lookup failed", 500);
    }
    // 미소유는 미존재와 같은 응답 — 존재 여부까지 은닉(confirm-payment:66-80 패턴)
    if (!story || !profileIds.includes(story.child_profile_id as string)) {
      return errorResponse("story not found", 404);
    }

    // ── 취소: 살아있는 링크를 전부 revoke (멱등) ──
    if (action === "revoke") {
      const { error: revErr } = await admin
        .from("story_shares")
        .update({ revoked_at: new Date().toISOString() })
        .eq("story_id", storyId)
        .is("revoked_at", null);
      if (revErr) {
        console.error("[create-share-link] revoke failed", revErr.message);
        return errorResponse("revoke failed", 500);
      }
      return successResponse({ ok: true, revoked: true });
    }

    // ── 발급: 자격 판정(결제·완성·페이지 온전성) ──
    const eligible = assessShareEligibility({
      paymentStatus: story.payment_status,
      status: story.status,
      pages: story.pages,
      expectedPageCount: STORYBOOK_PAGE_COUNT,
    });
    if (!eligible.ok) {
      return errorResponse(eligible.reason, eligible.httpStatus);
    }

    // 살아있는 링크가 있으면 재사용 — 부모가 버튼을 여러 번 눌러도 링크가 안 바뀐다
    // (주문 원장 멱등과 같은 이유: 이미 보낸 링크가 죽으면 안 된다).
    const { data: existing } = await admin
      .from("story_shares")
      .select("token")
      .eq("story_id", storyId)
      .is("revoked_at", null)
      .limit(1)
      .maybeSingle();
    if (existing?.token) {
      return successResponse({ ok: true, token: existing.token, reused: true });
    }

    const token = generateShareToken();
    const { error: insErr } = await admin
      .from("story_shares")
      .insert({ story_id: storyId, token });
    if (insErr) {
      console.error("[create-share-link] insert failed", insErr.message);
      return errorResponse("share link creation failed", 500);
    }
    return successResponse({ ok: true, token, reused: false });
  } catch (e) {
    console.error("[create-share-link] unhandled", e instanceof Error ? e.message : e);
    return errorResponse("internal error", 500);
  }
});
