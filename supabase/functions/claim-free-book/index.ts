import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { FREE_BOOK_GRANTS_OPEN } from "../_shared/pricing.ts";

/**
 * claim-free-book — 「계정당 한 권은 끝까지 무료」의 발급 창구. (편집장 결정 A, 2026-10-13)
 *
 * 🪦 **[2026-10-26 · ADR-0072] 무료 한 권은 은퇴했다** — `FREE_BOOK_GRANTS_OPEN === false`.
 *    조회는 `{eligible:false, reason:"retired"}`(200), 발급은 410 `free_book_retired` 다. DB 를 부르지 않는다.
 *    이미 받은 책은 그대로 열려 있다(이 함수는 열린 책을 닫지 않는다). 아래 본문은 스위치를 다시 켤 때의 경로다.
 *
 * ## 구조는 spend-credit 과 같다 — 일부러 같게 둔다
 * 책을 여는 경로가 이제 셋이다(결제 승인 · 이용권 차감 · 무료 권한). 셋이 서로 다른 모양이면
 * 네 번째가 생길 때 또 한 곳만 안 고친다 — 이 리포가 그 사고를 세 번 겪었다(DEV-LESSONS C27).
 *
 * ## 발급과 열기는 **DB 트랜잭션 하나**다
 * `claim_free_book` RPC 가 소유권 확인·책 잠금·자격 판정·발급·paid 마킹을 한 번에 한다.
 * 애플리케이션에서 둘로 나누면 그 사이 실패에서 **권한만 쓰이고 책은 안 열린다** —
 * 손님은 한 권을 잃고, 우리는 환불할 결제 기록도 없다.
 *
 * ## 🔴 자격을 여기서 판정하지 않는다
 * 「이 계정이 받을 수 있나」는 서버의 한 함수(`free_book_blocker`)만 안다. 화면이 묻는 읽기
 * 경로와 **같은 식**이다. 여기서 한 번 더 세면 그 식이 둘로 갈리고, 「무료로 보기가 떴는데
 * 눌러도 안 열리는」 상태가 결제 화면에서 난다.
 *
 * ## 🔴 호출부 계약 — `ok` 를 확인한다
 * `storyId` 가 비면 이 함수는 **조회**로 응답한다(`{eligible, reason, storyId}` · `ok` 없음).
 * 그래서 클라 버그로 `storyId` 가 `undefined` 가 되면 발급 요청이 조용히 조회가 되고 200 이
 * 나간다 — 발급은 **일어나지 않는다**(안전한 방향). 호출부는 발급 성공을 `ok === true` 로만
 * 판정해야 한다. `storyId` 를 보냈는지로 판정하면 「200 을 받았으니 열렸겠지」가 된다.
 *
 * ## 계측
 * 성공했을 때만 `free_book_claimed` 를 센다 — **서버가 찍는 단계**다(클라가 보고하면
 * 「열렸다」와 「열렸다고 말했다」가 갈린다). PII 0 계약대로 단계 이름만 보낸다.
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // verify_jwt + 함수 내 getUser 이중 확인 — spend-credit·confirm-payment 와 같은 패턴.
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return errorResponse("unauthorized", 401);
    }
    /**
     * 🔴 **익명 계정은 받지 않는다.** 이 기능의 상한은 「계정당 1권」이고, 익명 계정은
     * 무한히 만들 수 있으므로 그 상한이 무의미해진다. 지금은 익명 가입이 API 쪽에서 막혀
     * 있지만(`payStepGate` 주석), 그 전제가 풀리는 날 이 한 줄이 유일한 방어선이다.
     * `claim-story` 가 같은 이유로 같은 검사를 한다.
     */
    if (user.is_anonymous) {
      return errorResponse("account required", 403);
    }

    const admin = createClient(supabaseUrl, serviceKey);

    let body: { storyId?: string } = {};
    try {
      body = await req.json();
    } catch {
      // 아래에서 분기 — 본문 없는 GET 류 호출은 «자격 조회»로 받는다
    }
    const storyId = typeof body.storyId === "string" ? body.storyId.trim() : "";

    /**
     * 🔴 [ADR-0072] 은퇴 — **서버가 권위다.** 화면이 무료를 안 말해도, 옛 번들·직접 호출이 여기로 올 수 있다.
     *    조회는 「자격 없음」으로 답한다(오류가 아니다 — 옛 화면이 결제 화면을 그리게). 발급은 410 으로 끊는다.
     *    ⚠️ `reason` 을 `already_granted`·`has_paid_book` 로 위장하지 않는다 — 계측(`second_book_paywall`)이
     *       그 둘을 「무료를 이미 쓴 사람」으로 센다.
     */
    if (!FREE_BOOK_GRANTS_OPEN) {
      if (!storyId) return successResponse({ eligible: false, reason: "retired", storyId: null });
      return errorResponse("free_book_retired", 410, { code: "free_book_retired" });
    }

    /**
     * storyId 가 없으면 **조회**다 — 화면이 「무료로 보기」를 띄울지 묻는 자리.
     * 🔴 조회에서도 발급하지 않는다. 읽기와 쓰기를 한 경로에 섞으면 「화면을 그렸을 뿐인데
     *    권한이 사라지는」 사고가 난다(새로고침 한 번에 한 권).
     */
    if (!storyId) {
      const { data, error } = await admin.rpc("free_book_eligibility", { p_user_id: user.id });
      if (error) {
        console.error("[claim-free-book] eligibility rpc failed", error);
        return errorResponse("eligibility check failed", 500);
      }
      const e = (data ?? {}) as {
        eligible?: boolean;
        reason?: string | null;
        /** 이미 썼다면 **어느 책**이었나 — 책장에서 그 책으로 보내는 데 쓴다(T2). */
        storyId?: string | null;
      };
      /**
       * 🔴 `storyId` 를 **그대로 흘려보낸다** (2026-10-14 reviewer [심각 · orphan]).
       * 초판은 RPC 가 이 값을 만드는데 Edge 가 버려서 소비부가 0건이었다 — 클라는 RPC 를
       * 직접 못 부르므로 T2 가 쓸 길이 아예 없었다. producer 만 있고 consumer 가 0건이면
       * 그건 기능이 아니라 죽은 코드다(커널 객관성 §영향도 분석).
       */
      return successResponse({
        eligible: e.eligible === true,
        reason: e.reason ?? null,
        storyId: e.storyId ?? null,
      });
    }

    const { data, error } = await admin.rpc("claim_free_book", {
      p_user_id: user.id,
      p_story_id: storyId,
    });
    if (error) {
      console.error("[claim-free-book] rpc failed", error);
      return errorResponse("claim failed", 500);
    }

    const result = (data ?? {}) as { ok?: boolean; reason?: string; already?: boolean };
    if (!result.ok) {
      // 소유가 아니면 404(존재 여부 비노출) · 자격 없음은 402(= 결제가 필요하다는 뜻).
      if (result.reason === "not_found") return errorResponse("story not found", 404);
      if (result.reason === "already_granted" || result.reason === "has_paid_book") {
        return errorResponse("free book already used", 402);
      }
      return errorResponse("claim failed", 500);
    }

    /**
     * 🔴 **이미 열려 있던 책은 세지 않는다.** `already === true` 는 경쟁 호출·재시도라
     *    같은 사건을 두 번 세게 된다 — 「무료 책을 몇 명이 받았나」가 분모로 쓰이는 숫자다.
     */
    /**
     * 🔴 운영자·지인 계정은 **세지 않는다** (reviewer [경고]). `confirm-payment` 가 같은
     * 입장이다(`skipFunnel`). 이 단계는 「무료 책을 받은 낯선 부모 수」의 분모로 쓰일
     * 숫자라, 내부 테스트가 섞이면 10/23 판정이 그만큼 낙관으로 기운다.
     */
    if (result.already !== true && !isInternalRequest(req)) {
      bumpFunnel("free_book_claimed");
    }

    return successResponse({ ok: true, storyId, already: result.already === true });
  } catch (error) {
    console.error("[claim-free-book] unhandled error", error);
    return errorResponse(error instanceof Error ? error.message : "claim-free-book failed", 500);
  }
});
