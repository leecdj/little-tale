import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { fetchWithTimeout } from "../_shared/fetchWithTimeout.ts";
import { srcFromAd, toRow } from "../_shared/metaAds.ts";

/**
 * admin-meta-ads — 관리자 «광고» 탭의 메타 광고 숫자(광고비·노출·도달·링크 클릭). **읽기 전용**.
 * [2026-10-11 편집장 «광고 이름이랑 CPM 등 다 보이게»]
 *
 * 인증: `verify_jwt=true` + 함수 안 `getUser()` + 호출자 JWT로 `is_admin()`(mkt-dashboard와 같은 이중 — 그 머리말 참조).
 * 비밀값: META_ACCESS_TOKEN(시스템 사용자 · ads_read) · META_AD_ACCOUNT_ID(act_…). 없으면 503 «not configured» —
 *   화면이 «연결 필요»로 읽는다(빈 표를 «깨졌다»로 오진하지 않게).
 * 🔴 토큰을 응답·로그에 싣지 않는다. 메타 오류 본문도 싣지 않는다(토큰 조각이 섞일 수 있다) — 상태 코드만.
 */
const GRAPH = "https://graph.facebook.com/v21.0";
const TIMEOUT_MS = 20_000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return errorResponse("unauthorized", 401);
    const { data: isAdmin, error: adminErr } = await userClient.rpc("is_admin");
    if (adminErr || isAdmin !== true) return errorResponse("forbidden", 403);

    const token = (Deno.env.get("META_ACCESS_TOKEN") ?? "").trim();
    const account = (Deno.env.get("META_AD_ACCOUNT_ID") ?? "").trim();
    if (!token || !/^act_\d+$/.test(account)) return errorResponse("not configured", 503);

    const body = await req.json().catch(() => ({})) as { since?: string; until?: string };
    const realDate = (v: unknown): string | null =>
      typeof v === "string" && DATE.test(v) && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v ? v : null;
    const since = realDate(body.since);
    const until = realDate(body.until);
    if (!since || !until || since > until) return errorResponse("bad range", 400);

    const auth = { Authorization: `Bearer ${token}` };
    const insightsUrl = `${GRAPH}/${account}/insights?` + new URLSearchParams({
      level: "ad",
      fields: "ad_id,ad_name,adset_name,campaign_name,spend,impressions,reach,inline_link_clicks",
      time_range: JSON.stringify({ since, until }),
      limit: "200",
    });
    const adsUrl = `${GRAPH}/${account}/ads?` + new URLSearchParams({
      fields: "id,creative{url_tags,object_story_spec{link_data{link},video_data{call_to_action{value{link}}}}}",
      limit: "200",
    });
    const [insRes, adsRes] = await Promise.all([
      fetchWithTimeout(insightsUrl, { headers: auth, timeoutMs: TIMEOUT_MS }),
      fetchWithTimeout(adsUrl, { headers: auth, timeoutMs: TIMEOUT_MS }),
    ]);
    if (!insRes.ok) {
      console.error("[admin-meta-ads] insights status", insRes.status);
      /* 만료 토큰은 대개 400 + OAuthException code 190 — 본문은 싣지 않고 코드만 본다(토큰 조각이 섞일 수 있다). */
      const code = await insRes.json().then((j: { error?: { code?: number } }) => j?.error?.code).catch(() => undefined);
      if (code === 190 || code === 102 || code === 200 || code === 10) return errorResponse("meta auth", 502);
      return errorResponse(insRes.status === 401 || insRes.status === 403 ? "meta auth" : "meta upstream", 502);
    }
    const ins = await insRes.json() as { data?: Record<string, unknown>[] };
    const srcByAd = new Map<string, string | null>();
    if (adsRes.ok) {
      const ads = await adsRes.json() as { data?: { id: string; creative?: { url_tags?: string; object_story_spec?: { link_data?: { link?: string }; video_data?: { call_to_action?: { value?: { link?: string } } } } } }[] };
      for (const a of ads.data ?? []) {
        const spec = a.creative?.object_story_spec;
        const link = spec?.link_data?.link ?? spec?.video_data?.call_to_action?.value?.link ?? null;
        srcByAd.set(a.id, srcFromAd(a.creative?.url_tags ?? null, link));
      }
    } else {
      console.warn("[admin-meta-ads] ads status", adsRes.status, "— 꼬리표 없이 돌려준다");
    }
    const rows = (ins.data ?? []).map((r) => toRow(r, srcByAd));
    return successResponse({ since, until, rows });
  } catch (e) {
    console.error("[admin-meta-ads] 예외", e instanceof Error ? e.name : "unknown");
    return errorResponse("internal", 500);
  }
});
