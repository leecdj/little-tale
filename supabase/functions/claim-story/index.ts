import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { issueClaimToken, verifyClaimToken } from "../_shared/claimToken.ts";

/**
 * claim-story — 익명으로 만들던 책 1권을 기존 계정으로 넘긴다 (감사 §B P0-1).
 *
 * 해결하는 것: 재구매 고객이 결제를 못 한다. 두 번째 책을 만들다 결제하면
 * "이미 가입된 이메일이에요"가 뜨고(실측 확인: GoTrue `422 email_exists`),
 * 시키는 대로 로그인하면 `auth.uid()`가 바뀌어 그 책이 남의 것이 되어 404가 난다.
 *
 * 2단계인 이유 = 인가 증명(설계검토 2차). 로그인 후에는 익명 세션이 사라져 원 소유를
 * 증명할 수 없으므로, **익명 세션이 살아 있을 때** 티켓을 받아 둔다:
 *
 *   issue  ← 익명 JWT.   대상 검증 후 서명된 단기 티켓 발급
 *   (브라우저가 직접 로그인 — 서버는 비밀번호를 만지지 않는다)
 *   redeem ← 타깃 JWT + 티켓.  단일 UPDATE로 이전
 *
 * 계약 (전부 설계검토가 요구한 것):
 * 1. **unpaid + in-progress만.** 결제된 책은 절대 이전 대상이 아니다.
 * 2. **단일 UPDATE + returning.** 검증과 쓰기가 나뉘면 그 사이 `confirm-payment`가
 *    paid를 찍어 결제된 책이 넘어갈 수 있다. 조건을 WHERE에 전부 싣는다.
 * 3. **멱등.** 이미 타깃 소유면 성공으로 답한다 — 응답 유실 후 재시도가 404로 떨어지면
 *    "전부 성공했는데 영구히 결제 못 하는" 상태가 된다(고치려던 것과 같은 상태).
 * 4. **1건만.** 티켓에 박힌 그 story 하나. 프로필 일괄 이전 금지.
 * 5. **타깃 프로필을 서버가 정하고 응답에 싣는다.** 클라가 다른 프로필을 적재하면
 *    결제는 되는데 책장에서 안 보인다(`MyLibrary`는 단일 프로필로 조회).
 *
 * ⚠️ storage 파일은 옮기지 않는다(이번 릴리스). 옛 `{anonUid}/…` 경로가 그대로 유효하고,
 * 결제 직전 `backupPagesBeforeCheckout`이 클라 인메모리 URL을 다시 써넣으므로 지우면
 * **유료 책 앞 4장·표지가 404가 된다**(설계검토 위험 1). 옛 소유자는 `claimed_from_user_id`에
 * 남겨 나중에 삭제 계획이 두 프리픽스를 계산할 수 있게 한다.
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

    let body: { action?: unknown; storyId?: unknown; token?: unknown };
    try {
      body = await req.json();
    } catch {
      return errorResponse("invalid body", 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);
    const nowSec = Math.floor(Date.now() / 1000);

    // ── issue: 익명 세션이 살아 있을 때만 ────────────────────────────────
    if (body.action === "issue") {
      // 익명이 아닌 세션에 티켓을 주면 "로그인한 사람이 남의 책을 지목"하는 경로가 열린다.
      if (!user.is_anonymous) return errorResponse("not anonymous", 403);
      if (typeof body.storyId !== "string" || !body.storyId) return errorResponse("storyId required", 400);

      // 소스 소유 + 대상 자격을 여기서 확인한다(발급 자체를 아무 UUID로 못 하게).
      const { data: story, error: sErr } = await admin
        .from("stories")
        .select("id, child_profile_id, status, payment_status, child_profiles!inner(parent_id)")
        .eq("id", body.storyId)
        .maybeSingle();
      if (sErr) {
        console.error("[claim-story] story lookup failed", sErr);
        return errorResponse("lookup failed", 500);
      }
      const parentId = (story as { child_profiles?: { parent_id?: string } } | null)?.child_profiles?.parent_id;
      // 소유 아님은 존재 여부를 숨겨 404로 (storyOwnership과 같은 규율).
      if (!story || parentId !== user.id) return errorResponse("story not found", 404);
      if (story.status !== "in-progress" || story.payment_status !== "unpaid") {
        return errorResponse("not claimable", 409);
      }

      const token = await issueClaimToken({ storyId: story.id, sourceUserId: user.id }, serviceKey, nowSec);
      return successResponse({ ok: true, token });
    }

    // ── redeem: 로그인 직후, 타깃 세션으로 ──────────────────────────────
    if (body.action === "redeem") {
      if (typeof body.token !== "string" || !body.token) return errorResponse("token required", 400);
      // 타깃은 정식 계정이어야 한다 — 익명끼리 옮길 이유가 없고, 열면 표면만 넓어진다.
      if (user.is_anonymous) return errorResponse("target must be a registered account", 403);

      const v = await verifyClaimToken(body.token, serviceKey, nowSec);
      if (!v.ok) return errorResponse(v.reason === "expired" ? "token expired" : "invalid token", 401);

      // 타깃 프로필 — 없으면 만든다. `ensureChildProfileForCurrentUser`와 **같은 규칙**
      // (가장 오래된 것)을 쓴다. 어긋나면 클라가 다른 프로필을 적재해 책장에서 사라진다.
      const { data: profiles, error: pErr } = await admin
        .from("child_profiles")
        .select("id")
        .eq("parent_id", user.id)
        .order("created_at", { ascending: true })
        .limit(1);
      if (pErr) {
        console.error("[claim-story] profile lookup failed", pErr);
        return errorResponse("profile lookup failed", 500);
      }
      let targetProfileId = profiles?.[0]?.id as string | undefined;
      if (!targetProfileId) {
        const { data: created, error: cErr } = await admin
          .from("child_profiles")
          .insert({ parent_id: user.id, name: "내 아이" })
          .select("id")
          .single();
        if (cErr || !created) {
          console.error("[claim-story] profile create failed", cErr);
          return errorResponse("profile create failed", 500);
        }
        targetProfileId = created.id;
      }

      // 멱등 먼저 — 이미 타깃 소유면 성공. (응답 유실 후 재시도가 여기서 산다.)
      const { data: already } = await admin
        .from("stories")
        .select("id")
        .eq("id", v.payload.storyId)
        .eq("child_profile_id", targetProfileId)
        .maybeSingle();
      if (already) {
        return successResponse({ ok: true, storyId: v.payload.storyId, profileId: targetProfileId, alreadyOwned: true });
      }

      // 소스 프로필 목록 — 티켓에 박힌 익명 user의 것만.
      const { data: srcProfiles } = await admin
        .from("child_profiles")
        .select("id")
        .eq("parent_id", v.payload.sourceUserId);
      const srcIds = (srcProfiles ?? []).map((p: { id: string }) => p.id);
      if (srcIds.length === 0) return errorResponse("story not found", 404);

      // 🔴 단일 UPDATE — 조건을 전부 WHERE에 싣는다(계약 2). 0행이면 실패로 보고한다.
      const { data: moved, error: uErr } = await admin
        .from("stories")
        .update({ child_profile_id: targetProfileId, claimed_from_user_id: v.payload.sourceUserId })
        .eq("id", v.payload.storyId)
        .in("child_profile_id", srcIds)
        .eq("status", "in-progress")
        .eq("payment_status", "unpaid")
        .select("id");
      if (uErr) {
        console.error("[claim-story] transfer failed", uErr);
        return errorResponse("transfer failed", 500);
      }
      if (!moved || moved.length === 0) {
        // 그 사이 결제됐거나(paid) 완성됐거나 이미 다른 곳으로 갔다 — 조용히 성공으로 넘기지 않는다.
        return errorResponse("not claimable", 409);
      }

      // 이 story에 매달린 미승인 주문의 소유자도 함께 옮긴다 — 안 하면 confirm 단계에서
      // user_id 불일치로 그 결제가 거부된다(설계검토 위험 11). 실패해도 결제는 새 주문으로
      // 진행되므로 치명적이지 않다.
      const { error: oErr } = await admin
        .from("payment_orders")
        .update({ user_id: user.id, updated_at: new Date().toISOString() })
        .eq("story_id", v.payload.storyId)
        .eq("user_id", v.payload.sourceUserId)
        .eq("status", "pending");
      if (oErr) console.error("[claim-story] pending order transfer failed (non-fatal)", oErr);

      return successResponse({ ok: true, storyId: v.payload.storyId, profileId: targetProfileId });
    }

    return errorResponse("unknown action", 400);
  } catch (e) {
    console.error("claim-story failed", e);
    return errorResponse("internal error", 500);
  }
});
