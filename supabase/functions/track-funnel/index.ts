import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { isAutomatedUserAgent } from "../_shared/automatedVisitor.ts";
import { normalizeClientFunnelInput } from "../_shared/clientFunnelStages.ts";
import { admitFunnelSource } from "../_shared/funnelSourceAdmit.ts";
import { enforceRateLimit, type Limits } from "../_shared/rateLimit.ts";

/**
 * 계측 전용 한도 — 이미지(`{global:3000, ip:90, story:60}`)보다 한 자릿수 느슨하다.
 * 이 호출의 원가는 카운터 증가 1회이고, 한 방문자가 한 세션에 내는 이벤트는 한 자릿수다.
 * 조였을 때 잃는 것은 봇이 아니라 **CGNAT 뒤 정직한 트래픽의 통계**다(rateLimit.ts 실측 이력).
 */
const FUNNEL_LIMITS: Limits = { global: 50000, ip: 300, story: 1000 };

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
 * 4. **키는 필수, 유저 세션은 선택**(2026-08-02 개정 — ADR-0031).
 *    옛 계약은 "유저 세션 필수"였고 그 근거는 "익명 세션도 JWT를 가지므로 정상 사용자는
 *    전원 통과한다"였다. **익명 세션을 없애면 그 전제가 무너진다** — 로그인 **전**에 나는
 *    `landing_view`·`story_start_clicked`·`chat_gate_blocked` 셋이 통째로 401이 되어
 *    `funnelClient`가 조용히 버린다. 하필 "가입 벽이 전환을 얼마나 깎는가"를 재려고 만든
 *    이 함수의 **분모와 이탈 지점**이 바로 그 셋이다(감사: "분모를 만들려다 분모만 없는 상태").
 *
 *    그래서 유저 요구를 걷어내되 **인터넷 전체에 열지는 않는다**:
 *    - 플랫폼 `verify_jwt=true`는 **그대로 둔다.** 실측(2026-08-02)으로 이 게이트는
 *      publishable key만으로 통과하고(함수 형식 401 도달), 키가 아예 없으면 플랫폼이
 *      `UNAUTHORIZED_NO_AUTH_HEADER`로 먼저 막는다. 즉 `config.toml`을 내릴 필요가 없다.
 *    - 없어진 스팸 비용은 **레이트리밋으로 대체**한다(아래). 세션이 있으면 계정 축,
 *      없으면 IP 축으로 자동 분기된다(`enforceRateLimit`).
 *
 *    ⚠️ **방문자 식별자는 도입하지 않았다.** 이 카운터는 애초에 유니크 유저 수가 아니라
 *    일자×단계 합계이고(아래 중복 계수 주석), 식별자를 심는 순간 계약 1(PII 0)과
 *    처리방침 "행태 추적 도구 미사용"이 깨진다. 세는 데 필요 없는 것은 받지 않는다.
 *
 * ⚠️ 중복 계수: 같은 유저가 모달을 두 번 열면 두 번 오른다. 클라가 세션당 1회로
 * 거르지만(`src/lib/funnelClient.ts`), 이 카운터는 **일자×단계 합계**라 유니크 유저 수가
 * 아니다. 비율(가입 성공/페이월 노출)의 추세를 보는 용도이지 절대값이 아니다.
 */
serve(async (req) => {
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  /* [2026-10-10 지시서 1-6] 크롤러(메타 링크 점검 등)는 운영자처럼 세지 않는다 — 클라가 먼저 거르고 여기서 한 번 더. */
  const skipFunnel = isInternalRequest(req) || isAutomatedUserAgent(req.headers.get("user-agent"));
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    // ── 1. 스팸 상한 (옛 "유저 필수"를 대체 — 계약 4 참조) ──
    //
    // 로그인 **전** 방문자도 세어야 하므로 유저를 요구하지 않는다. 대신 남용 비용을
    // 레이트리밋으로 옮긴다. `enforceRateLimit`은 Authorization에 계정 JWT가 있으면 계정 축,
    // 없으면(= publishable key만 실린 비로그인 방문자) IP 축으로 **자동 분기**한다.
    // 적대적 방어선은 원래부터 global 축이다(rateLimit.ts 상단 주석).
    //
    // 한도는 이미지 생성보다 크게 느슨하다 — 이 호출의 원가는 카운터 증가 1회뿐이고,
    // 여기서 조이면 막는 것은 봇이 아니라 **한 IP 뒤의 정직한 가족들 통계**다(CGNAT 실측 이력).
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const limited = await enforceRateLimit(admin, req, "funnel", FUNNEL_LIMITS);
    if (limited) return limited;

    // ── 2. 단계 화이트리스트 (클라 문자열 미신뢰) ──
    let body: unknown = null;
    try {
      body = await req.json();
    } catch {
      return errorResponse("invalid body", 400);
    }
    /**
     * [차원화 2026-08-04] 단계와 **집계 축**을 함께 정규화한다.
     *
     * 거부는 단계에만 적용한다 — 차원 하나가 이상하다고 카운트를 버리면 분모가 사라져
     * 퍼널 전체가 거짓말이 된다. 차원은 언제나 안전값으로 접힌다(`clientFunnelStages.ts`).
     * 옛 `landing_view__insta` 형태도 계속 받는다: 배포 시차 동안 구 프런트가 그렇게 보낸다.
     */
    const input = normalizeClientFunnelInput(body);
    if (input === null) return errorResponse("unknown stage", 400);

    // ── 3. 카운터 (PII 0 — 넘기는 것은 단계 이름과 집계 축뿐, 식별자 0) ──
    /* [2026-10-09 정합 감사] 목록 밖 꼬리표는 하루 상한 안에서 제 이름으로 센다(`funnelSourceAdmit.ts`). */
    const source = skipFunnel
      ? input.source
      : await admitFunnelSource(admin, (body as { source?: unknown } | null)?.source, input.source);
    skipFunnel || bumpFunnel(input.stage, {
      hour: input.hour,
      source,
      variant: input.variant,
      market: input.market,
    });
    return successResponse({ ok: true });
  } catch (e) {
    console.error("track-funnel failed", e);
    return errorResponse("internal error", 500);
  }
});
