import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { surveyStages, SURVEY_KEYS } from "../_shared/surveyStages.ts";
import { normalizeComment } from "../_shared/surveyComment.ts";

/**
 * submit-survey — 결제 후 3문항 만족도 서베이 수집 (F10, 2026-07-29 마케팅 감사).
 *
 * 설계 계약:
 * 1. **익명 집계만** — 점수는 funnel_events(일자×단계 카운터)에 편승한다. 유저 연결
 *    저장이 없다 = 개인정보 처리방침 "추적 도구 미사용"과 충돌하지 않는 존립 근거.
 *    유저 확인(auth)은 스팸 상한 목적일 뿐, user.id는 어떤 저장·로그에도 넣지 않는다.
 * 2. **서버가 키를 만든다** — 클라는 {book,child,reco} 정수 점수만 보낸다.
 *    검증·키 생성은 surveyStages(_shared)가 담당(단위 테스트로 고정).
 * 2-1. **선택 자유서술(2026-07-31 추가)** — `comment`가 오면 `survey_comments`에 넣는다.
 *    그 표에는 작성자 식별 컬럼이 없고 날짜만 남는다. 연락처·길이 검증은
 *    `_shared/surveyComment.ts`가 담당. 본문은 **로그에 절대 남기지 않는다**.
 *    ⚠️ 이 항목이 생기면서 개인정보처리방침 §2 수집 항목 표에 행이 추가됐다
 *    ("이 목록이 전부"라고 선언한 표라 누락 시 문서가 거짓이 된다).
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
    // 점수와 선택 서술을 분리한다. surveyStages는 **정확히 3키**만 허용하므로
    // comment가 섞인 채로 넘기면 통째로 400이 된다.
    const rec = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
    const allowed = new Set<string>([...SURVEY_KEYS, "comment"]);
    if (Object.keys(rec).some((k) => !allowed.has(k))) {
      return errorResponse("unexpected field", 400);
    }
    const stages = surveyStages(Object.fromEntries(SURVEY_KEYS.map((k) => [k, rec[k]])));
    if (!stages) {
      return errorResponse("invalid survey answers", 400);
    }
    const normalized = normalizeComment(rec.comment);
    if (!normalized.ok) {
      return errorResponse(`invalid comment: ${normalized.reason}`, 400);
    }

    const admin = createClient(supabaseUrl, serviceKey);

    // ── 3. 선택 서술 저장 (있을 때만) ──
    // 카운터보다 **먼저** 넣는다: 여기서 실패하면 아무것도 안 센 상태라 클라가 그대로
    // 재시도해도 중복 집계가 안 생긴다. (반대 순서면 재시도가 점수를 두 번 센다.)
    // ⚠️ 반대 방향 위험도 있다 — comment 저장 성공 후 카운터가 **전부** 실패하면 500이 나가고,
    //    클라는 comment state를 비우지 않으므로 재시도 시 **같은 글이 한 번 더 저장**된다.
    //    익명 의견의 중복은 지표 중복집계보다 피해가 작다고 보고 이 순서를 택했다.
    //    "댓글 중복이 안 생긴다"는 뜻이 아니다(2026-07-31 검수 지적 — 비대칭 서술 교정).
    // ⚠️ 저장 실패 시 500 — 사용자가 쓴 글을 조용히 버리지 않는다.
    // 🔴 comment 본문은 어떤 로그에도 남기지 않는다(로그가 곧 비익명 사본이 된다).
    if (normalized.comment) {
      const { error: cErr } = await admin
        .from("survey_comments")
        .insert({ comment: normalized.comment });
      if (cErr) {
        console.error("[submit-survey] comment insert failed", cErr.message);
        return errorResponse("survey record failed", 500);
      }
    }

    // ── 4. 카운터 증가 (service role RPC — funnel_events는 클라 직접 접근 0) ──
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
