import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { buildSharedStory, isWellFormedToken } from "../_shared/shareLink.ts";
import { clientIpFromXff, globalDayKey, ipWindowKey, isRateLimited } from "../_shared/tts/rateLimit.ts";
// [계측] PII 0 — 단계 이름만 보낸다. 토큰·스토리ID를 넘기지 않는다(funnelCounter.ts 원칙 1).
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";

/**
 * shared-story — 공유 토큰으로 책을 **읽기 전용** 조회 (F9).
 *
 * 설계: docs/superpowers/specs/2026-07-31-f9-share-link-design.md
 * 무인증(verify_jwt=false) — 링크 수신자는 로그인하지 않는다. 그래서 두 가지가 계약이다:
 *
 * 1. **필드 선별은 서버가 강제**한다 — `buildSharedStory`(단위 테스트로 잠김)가 화이트리스트
 *    5키/페이지 3키만 조립한다. DB row를 그대로 반환하는 경로가 존재하지 않는다.
 * 2. **레이트리밋은 fail-open**이다 — 이 경로는 DB 읽기라 비용이 사실상 0이고, 기능의 성공
 *    조건이 "링크가 널리 열리는 것"이다. `guardPaidCall`(fail-closed 503)을 그대로 쓰면
 *    카운터가 흔들릴 때 자랑하려고 연 링크가 503이 된다(설계 §9-4). 전용 scope를 써서
 *    공유 트래픽이 **유료 생성 예산을 갉아먹지 않게** 한다 — 기존 scope 재사용 금지.
 */
const SHARE_SCOPE = "share-view";
// 공유는 바이럴이 정상이라 상한이 넉넉하다. 이 값은 "폭주 차단"이지 "이용 억제"가 아니다.
const SHARE_LIMITS = { global: 100_000, ip: 600, story: 100_000 };

serve(async (req) => {
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  const skipFunnel = isInternalRequest(req);
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const url = new URL(req.url);
    let token = url.searchParams.get("token");
    if (!token && req.method === "POST") {
      try {
        token = ((await req.json()) as { token?: string })?.token ?? null;
      } catch {
        /* 쿼리 파라미터 경로만 쓰는 클라이언트도 허용 */
      }
    }
    // 형식 사전 검증 — 명백한 쓰레기는 DB를 때리기 전에 거른다.
    // 실패 응답은 아래 모든 실패와 **같은 404**다(존재 여부 은닉).
    if (!isWellFormedToken(token)) return errorResponse("not found", 404);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    if (!supabaseUrl || !serviceKey) {
      console.error("[shared-story] service env missing");
      return errorResponse("internal error", 500);
    }
    const admin = createClient(supabaseUrl, serviceKey);

    // ── 레이트리밋 (fail-open) ──
    const now = new Date();
    const ip = clientIpFromXff(req.headers.get("x-forwarded-for"));
    try {
      const { data, error } = await admin.rpc("increment_tts_counters", {
        p_global: globalDayKey(now, SHARE_SCOPE),
        p_ip: ipWindowKey(ip, now, SHARE_SCOPE),
        p_story: `subj:${SHARE_SCOPE}:${token}`,
      });
      const row = (Array.isArray(data) ? data[0] : data) as
        | { global_count: number; ip_count: number; story_count: number }
        | undefined;
      if (!error && row) {
        const counts = { global: row.global_count, ip: row.ip_count, story: row.story_count };
        if (isRateLimited(counts, SHARE_LIMITS)) {
          console.warn(`[shared-story] rate limited ip=${ip}`);
          return errorResponse("too many requests", 429);
        }
      }
      // error·row 없음 = 계측 실패 → **통과시킨다**(fail-open, 위 주석 참조)
    } catch (e) {
      console.warn("[shared-story] rate limit threw, fail-open:", e instanceof Error ? e.message : e);
    }

    // ── 토큰 → 살아있는 공유 조회 ──
    const { data: share, error: shareErr } = await admin
      .from("story_shares")
      .select("id, story_id, revoked_at, view_count")
      .eq("token", token)
      .is("revoked_at", null)
      .maybeSingle();
    if (shareErr) {
      console.error("[shared-story] share lookup failed", shareErr.message);
      return errorResponse("internal error", 500);
    }
    if (!share) return errorResponse("not found", 404);

    const { data: story, error: storyErr } = await admin
      .from("stories")
      .select("title, final_title, theme, language, cover_image_url, character_data, pages, payment_status, status")
      .eq("id", share.story_id)
      .maybeSingle();
    if (storyErr) {
      console.error("[shared-story] story lookup failed", storyErr.message);
      return errorResponse("internal error", 500);
    }
    // 발급 후 상태가 바뀌었을 수 있다(환불 등) — 조회 시점에도 재확인. 실패는 같은 404.
    if (!story || story.payment_status !== "paid" || story.status !== "completed") {
      return errorResponse("not found", 404);
    }

    /**
     * ── [공유 카드 2026-08-04] meta 전용 모드 — **세지 않고** 제목·표지만 돌려준다 ──
     *
     * 소비자는 `/s/:token`을 서빙하는 서버리스 함수 하나뿐이다. 그 함수는 메신저 크롤러가
     * 읽을 og 태그를 채우려고 이걸 부른다.
     *
     * 🔴 **본문 경로를 재사용하면 안 되는 이유**: 아래 조회 계측이 `view_count`를 올리고
     *    `share_viewed`를 발화한다. 크롤러 방문까지 그걸 태우면 **바이럴 계수(K)가 부풀려진다** —
     *    카카오톡은 링크 하나를 여러 번 긁고, 그건 사람이 책을 연 것이 아니다.
     *    지금 K는 광고를 대신할 유일한 채널이라 이 오염이 곧 잘못된 예산 판단이 된다.
     *
     * 자격 판정(살아있는 토큰 · paid · completed)은 위에서 이미 통과했으므로, 이 분기는
     * 본문 경로와 **정확히 같은 문을 지난다** — 취소된 링크는 여기서도 404다.
     * 노출 필드는 두 개뿐이고 둘 다 이미 공개 자산이다(표지는 public 버킷 URL).
     */
    if (url.searchParams.get("meta") === "1") {
      return successResponse({
        title:
          (typeof story.final_title === "string" && story.final_title) ||
          (typeof story.title === "string" && story.title) ||
          null,
        coverImageUrl: typeof story.cover_image_url === "string" ? story.cover_image_url : null,
      });
    }

    // ── 조회 계측 (탐지 프리미티브, 설계 §9-6) — 실패해도 본문은 돌려준다 ──
    admin
      .from("story_shares")
      .update({
        view_count: (typeof share.view_count === "number" ? share.view_count : 0) + 1,
        ...(share.view_count ? {} : { first_viewed_at: now.toISOString() }),
      })
      .eq("id", share.id)
      .then(() => undefined, () => undefined);

    /**
     * [바이럴 계측 2026-08-04 · P5] 공유 링크가 **열린** 횟수를 퍼널에도 올린다.
     *
     * `story_shares.view_count`가 이미 있는데 왜 또 세나 — 그건 **링크별** 카운터라
     * 퍼널의 다른 단계와 나란히 놓고 비율을 낼 수 없다(테이블도 축도 다르다).
     * 바이럴 계수는 "결제 1건이 새 방문 몇 명을 만드는가"라서 결제·방문과 **같은 축**에
     * 있어야 계산된다.
     *
     * 왜 이게 목표의 주력 지표인가: 광고 예산 100만원/월로는 목표 매출의 2.4%밖에 못 산다
     * (설계 §2). 나머지 97.6%는 유기적 유입이어야 하고, 그 유일한 측정 수단이 이 체인이다.
     */
    skipFunnel || bumpFunnel("share_viewed");

    // ── 화이트리스트 조립 (DB row를 그대로 넘기지 않는다) ──
    return successResponse(buildSharedStory(story as Record<string, unknown>));
  } catch (e) {
    console.error("[shared-story] unhandled", e instanceof Error ? e.message : e);
    return errorResponse("internal error", 500);
  }
});
