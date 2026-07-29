import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { surveyStages } from "../_shared/surveyStages.ts";

/**
 * submit-survey — 결제 후 3문항 만족도 서베이 수집 (F10, 2026-07-29 마케팅 감사).
 *
 * 설계 계약:
 * 1. **익명 집계만** — funnel_events(일자×단계 카운터)에 편승한다. 응답 row·유저 연결
 *    저장이 없다 = 개인정보 처리방침 "추적 도구 미사용"과 충돌하지 않는 존립 근거.
 *    유저 확인(auth)은 스팸 상한 목적일 뿐, user.id는 어떤 저장·로그에도 넣지 않는다.
 * 2. **서버가 키를 만든다** — 클라는 {book,child,reco} 정수 점수만 보낸다.
 *    검증·키 생성은 surveyStages(_shared)가 담당(단위 테스트로 고정).
 * 3. **funnelCounter와 달리 await한다** — 계측 훅(부수 효과)이 아니라 이 함수의
 *    존재 이유가 기록이라서다. 전부 실패하면 500을 돌려 클라가 재시도를 안내할 수 있게.
 *
 * 인증: verify_jwt=true(config.toml) + 함수 내 getUser 이중 확인(confirm-payment와 동일).
 * 서베이는 결제 후 화면에만 노출되므로 호출자는 항상 로그인 상태다.
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // ── 1. 유저 확인 (스팸 상한 — 익명 인터넷 전체에 카운터 증가를 열지 않는다) ──
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return errorResponse("unauthorized", 401);
    }

    // ── 2. 검증 + 스테이지 키 생성 (서버 상수 기반 — 클라 문자열 미신뢰) ──
    let body: unknown = null;
    try {
      body = await req.json();
    } catch {
      return errorResponse("invalid body", 400);
    }
    const stages = surveyStages(body);
    if (!stages) {
      return errorResponse("invalid survey answers", 400);
    }

    // ── 3. 카운터 증가 (service role RPC — funnel_events는 클라 직접 접근 0) ──
    const admin = createClient(supabaseUrl, serviceKey);
    const results = await Promise.all(
      stages.map((stage) => admin.rpc("increment_funnel_stage", { p_stage: stage })),
    );
    const failed = results.filter((r) => r.error);
    if (failed.length === stages.length) {
      // PII 0 로그 — 스테이지 키·에러 메시지만. 유저 식별자 금지.
      console.error("[submit-survey] all increments failed", failed[0]?.error?.message);
      return errorResponse("survey record failed", 500);
    }

    return successResponse({ ok: true });
  } catch (e) {
    console.error("[submit-survey] unhandled", e instanceof Error ? e.message : e);
    return errorResponse("internal error", 500);
  }
});
