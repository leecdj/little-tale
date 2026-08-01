import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { normalizeClientFunnelStage } from "../_shared/clientFunnelStages.ts";

/**
 * track-funnel — 프런트에서만 관측 가능한 결제 퍼널 3단계를 서버 카운터에 올린다.
 *
 * 존재 이유: 결제 앞 가입 벽이 전환을 얼마나 깎는지 **측정할 데이터가 지금 0건**이다.
 * 기존 단계(chat_q*·teaser_text_requested·payment_confirmed)는 전부 Edge가 자기 실행 중
 * 기록하는데, 페이월 노출·계정 생성·결제 시작은 서버를 거치지 않아 관측 구멍이었다.
 * 이 함수 없이는 "벽을 옮길까"를 데이터가 아니라 취향으로 결정하게 된다.
 *
 * 설계 계약 4개:
 * 1. **PII 0** — 받는 것은 단계 이름 하나뿐. user.id는 스팸 상한 확인에만 쓰고
 *    어떤 저장·로그에도 넣지 않는다(submit-survey와 동일 원칙). 처리방침
 *    "행태 추적 도구를 사용하지 않습니다"와 충돌하지 않는 존립 근거다.
 * 2. **서버가 목록을 소유** — 허용 단계는 `_shared/clientFunnelStages.ts`의 닫힌 목록.
 *    클라 문자열을 그대로 카운터 키로 쓰지 않는다(테이블 팽창·오염 차단).
 * 3. **본 흐름 불가침** — 실패해도 제품은 모른다. 클라는 응답을 기다리지 않고,
 *    이 함수도 카운터 실패를 삼킨다(`bumpFunnel` 자체가 fire-and-forget).
 * 4. **인증 필수**(verify_jwt=true) — 익명 세션도 JWT를 갖는다. 즉 정상 사용자는
 *    전원 통과하고, 봇은 익명 세션 발급부터 해야 해서 카운터 오염 비용이 올라간다.
 *
 * ⚠️ 중복 계수: 같은 유저가 모달을 두 번 열면 두 번 오른다. 클라가 세션당 1회로
 * 거르지만(`src/lib/funnelClient.ts`), 이 카운터는 **일자×단계 합계**라 유니크 유저 수가
 * 아니다. 비율(가입 성공/페이월 노출)의 추세를 보는 용도이지 절대값이 아니다.
 */
serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    // ── 1. 유저 확인 (스팸 상한 — 인터넷 전체에 카운터 증가를 열지 않는다) ──
    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return errorResponse("unauthorized", 401);

    // ── 2. 단계 화이트리스트 (클라 문자열 미신뢰) ──
    let body: unknown = null;
    try {
      body = await req.json();
    } catch {
      return errorResponse("invalid body", 400);
    }
    // 접미사(`__insta`)까지 여기서 정규화한다 — 클라는 `landing_view__insta` 형태로 보내고,
    // 미등록 출처는 `__other`로 접힌다(거부하면 그 유입의 계측이 통째로 사라진다).
    const stage = normalizeClientFunnelStage((body as { stage?: unknown } | null)?.stage);
    if (stage === null) return errorResponse("unknown stage", 400);

    // ── 3. 카운터 (PII 0 — 넘기는 것은 단계 이름뿐) ──
    bumpFunnel(stage);
    return successResponse({ ok: true });
  } catch (e) {
    console.error("track-funnel failed", e);
    return errorResponse("internal error", 500);
  }
});
