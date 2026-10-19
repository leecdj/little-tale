/**
 * parenting-test-stats — 「지금까지 참여한 엄마 N명 중 상위 X%」의 **분포**를 돌려준다.
 *
 * [2026-10-18 편집장 결정 1-A «실제 참여자 분포»] 근거 없는 백분위(가정 기준선)는 기각됐다. 숫자는 우리 참여자에서만 나온다.
 *
 * 무엇을 주나: `{ counts: { "<총점>": n, … }, total: N }` — `funnel_events`의 `ptest_score_<n>` 단계를 전 기간 합산한 것.
 * 백분위 계산은 클라(`parentingTest.ts` `ptestTopPercent`)가 한다 — 내 총점은 서버로 보내지 않는다(보낼 이유도 없다).
 *
 * PII 0: 읽는 것은 (단계, 합계)뿐이다. 날짜·출처·시장 축은 합산해 버린다(누가 언제 몇 점이었는지는 애초에 없다).
 * 쓰기는 `track-funnel`이 한다(이 함수는 읽기 전용 — 서비스 키는 RLS(정책 없음)를 넘기 위한 것).
 *
 * 캐시 60초 — **isolate 메모리**에서. 클라가 POST(`functions.invoke`)로 부르므로 HTTP `Cache-Control`은 효과가 없다(검수 W-a).
 * 한 명 차이는 N≥30에서 1%p 안이라 60초 묵은 분포로 충분하다.
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { errorResponse } from "../_shared/response.ts";
import { enforceRateLimit, type Limits } from "../_shared/rateLimit.ts";
import { PTEST_SCORE_MAX, PTEST_SCORE_MIN } from "../_shared/clientFunnelStages.ts";

/* 리포트 1회 = 호출 1회. 이미지 생성보다 훨씬 느슨하게 — 조이면 막히는 것은 봇이 아니라 한 IP 뒤의 가족들이다(track-funnel과 같은 이유). */
const STATS_LIMITS: Limits = { global: 20000, ip: 120, story: 1000 };

const CACHE_MS = 60_000;
let cached: { at: number; body: string } | null = null;
const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const limited = await enforceRateLimit(admin, req, "ptstats", STATS_LIMITS);
    if (limited) return limited;

    if (cached && Date.now() - cached.at < CACHE_MS) {
      return new Response(cached.body, { status: 200, headers: jsonHeaders });
    }

    /* 🔴 PostgREST는 기본 1,000행에서 자른다. 행은 PK(day, hour, stage, source, variant, market, book_lang)마다 하나라
       총점 65종 × 시간 × 출처가 쌓이면 한 달 안에 넘는다 — 조용히 잘리면 분포가 「최근」이 아니라 「임의」가 된다.
       그래서 페이지로 다 읽는다(상한 50쪽 = 5만 행 — 그보다 크면 집계 RPC로 옮길 때다).
       🔴 정렬은 **PK 전 컬럼**이어야 한다(검수 2차 [심각]) — `day, stage`만으로는 같은 날 같은 점수의 행 순서가 정해지지 않아
       페이지 경계에서 행이 겹치거나 빠진다. 바로 이 루프가 필요해지는 시점에 합계가 조용히 틀어지는 결함이었다. */
    const PAGE = 1000;
    const MAX_PAGES = 50;
    const rows: { stage: string; count: number | string }[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, error } = await admin
        .from("funnel_events")
        .select("stage, count")
        .like("stage", "ptest_score_%")
        .order("day", { ascending: true })
        .order("hour", { ascending: true })
        .order("stage", { ascending: true })
        .order("source", { ascending: true })
        .order("variant", { ascending: true })
        .order("market", { ascending: true })
        .order("book_lang", { ascending: true })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) return errorResponse("stats unavailable", 500);
      const chunk = (data ?? []) as { stage: string; count: number | string }[];
      rows.push(...chunk);
      if (chunk.length < PAGE) break;
      if (page === MAX_PAGES - 1) console.warn("[parenting-test-stats] 50쪽 상한에 닿았다 — 분포가 잘린다. 집계 RPC로 옮길 때.");
    }

    const counts: Record<string, number> = {};
    let total = 0;
    for (const row of rows) {
      const score = Number(row.stage.slice("ptest_score_".length));
      const n = Number(row.count);
      if (!Number.isInteger(score) || score < PTEST_SCORE_MIN || score > PTEST_SCORE_MAX || !Number.isFinite(n) || n <= 0) continue;
      counts[String(score)] = (counts[String(score)] ?? 0) + n;
      total += n;
    }
    const body = JSON.stringify({ counts, total });
    cached = { at: Date.now(), body };
    return new Response(body, { status: 200, headers: jsonHeaders });
  } catch (e) {
    console.error("[parenting-test-stats]", e);
    return errorResponse("stats unavailable", 500);
  }
});
