import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { fetchWithTimeout } from "../_shared/fetchWithTimeout.ts";

/**
 * mkt-dashboard — 마케팅 현황판 HTML을 **관리자에게만** 돌려주는 읽기 전용 창구.
 *
 * 왜 이 함수가 있나 (2026-10-06): Aside(마케팅 비서)가 하루 1~2번 갱신하는 정적 HTML이
 * R2 공개 버킷에 있다. 주소는 추측 불가하지만 **공개**다. 그 주소를 프런트 번들에 박으면
 * 번들을 뜯는 누구나 영구히 읽는다(번들은 공개 — AdminDashboard.tsx 머리말의 그 전제).
 * 그래서 주소는 Edge 비밀값(`MKT_DASHBOARD_URL`)에만 두고, 서버가 읽어서 본문만 넘긴다.
 * 10/14 본 구현(명세 v2)이 나오면 이 함수와 탭은 그걸로 교체된다 — **임시 창구다.**
 *
 * 인증: `verify_jwt=true`(게이트웨이) + 함수 내 `getUser()` + `is_admin()` 이중.
 * 🔴 `is_admin()`은 **호출자 JWT로 부른다**(anon 키 + Authorization 헤더). service_role로
 *    부르면 안 된다 — `is_admin()`은 service_role을 무조건 통과시키므로
 *    (migration 20260922060000) 서버 키로 물으면 "항상 관리자"라는 답만 돌아온다.
 *    즉 여기서 service_role을 쓰는 순간 방벽이 사라진다.
 *
 * 입력 없음: 본문·쿼리를 **아무것도 읽지 않는다.** 가져올 주소가 비밀값 한 개로 고정이라
 * 호출자가 목적지를 고를 여지가 0이다(서버측 요청 위조 표면 없음).
 *
 * 응답은 HTML 문자열이고 **신뢰하지 않는다** — 공개 버킷을 경유하므로 프런트는 스크립트를
 * 못 돌리는 sandbox iframe으로만 띄운다(가드: _shared/mktDashboardWiring.test.ts).
 */

/** 본문 상한. 시안이 약 1.6MB라 넉넉히 두 배 이상. 무한 본문을 메모리로 끌어오지 않기 위한 선. */
const MAX_BYTES = 6 * 1024 * 1024;
/** R2가 느릴 때 함수가 영원히 매달리지 않게. */
const FETCH_TIMEOUT_MS = 20_000;

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const authHeader = req.headers.get("Authorization") ?? "";
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return errorResponse("unauthorized", 401);

    // 관리자 판별의 유일 원본은 DB다 — 이메일 목록을 여기에 복제하지 않는다(갈린다).
    const { data: isAdmin, error: adminErr } = await userClient.rpc("is_admin");
    if (adminErr || isAdmin !== true) {
      // 무엇이 있는지 말하지 않는다 — 존재를 알려주는 것 자체가 정보다.
      return errorResponse("forbidden", 403);
    }

    // 비밀값 미설정이면 스스로 거부한다(purge-storage 패턴) — 설정 전에 빈 화면이 뜨면
    // "깨졌다"로 읽히고, 그 오진이 런칭 주에 더 비싸다.
    const target = (Deno.env.get("MKT_DASHBOARD_URL") ?? "").trim();
    if (!target) return errorResponse("not configured", 503);
    if (!target.startsWith("https://")) {
      console.error("[mkt-dashboard] MKT_DASHBOARD_URL이 https가 아니다");
      return errorResponse("misconfigured", 503);
    }

    let upstream: Response;
    try {
      upstream = await fetchWithTimeout(target, {
        // 하루 1~2번 갱신본을 보는 화면이다 — 캐시된 옛 본문을 보여주면 판단이 틀린다.
        cache: "no-store",
        redirect: "follow",
        timeoutMs: FETCH_TIMEOUT_MS,
      });
    } catch (e) {
      // 🔴 `.message`를 싣지 않는다 — Deno의 fetch 실패 메시지는 대개
      //    `error sending request for url (https://pub-….r2.dev/…)` 꼴로 **주소를 품는다**
      //    (검수 지적 2026-10-06). 함수 로그도 유출 경로이고, 이 변경의 존재 이유가 주소
      //    비공개다. 진단에 필요한 건 종류(TypeError·TimeoutError…)뿐이다.
      console.error("[mkt-dashboard] upstream fetch 실패", (e as Error).name);
      return errorResponse("upstream unreachable", 502);
    }
    if (!upstream.ok) {
      console.error("[mkt-dashboard] upstream 상태", upstream.status);
      return errorResponse("upstream error", 502);
    }

    const declared = Number(upstream.headers.get("content-length") ?? "0");
    if (declared > MAX_BYTES) {
      console.error("[mkt-dashboard] 본문이 상한 초과", declared);
      return errorResponse("upstream too large", 502);
    }

    const html = await upstream.text();
    // content-length가 없는 응답(chunked)도 있으므로 받은 뒤 한 번 더 센다.
    if (html.length > MAX_BYTES) {
      console.error("[mkt-dashboard] 본문이 상한 초과(수신 후)", html.length);
      return errorResponse("upstream too large", 502);
    }
    if (!html.trim()) return errorResponse("upstream empty", 502);

    // 🔴 응답에 주소를 담지 않는다. 담는 순간 비밀값을 클라에 넘기는 것과 같다.
    return successResponse({
      html,
      bytes: html.length,
      fetchedAt: new Date().toISOString(),
    });
  } catch (e) {
    console.error("[mkt-dashboard] 처리 실패", (e as Error).message);
    return errorResponse("internal error", 500);
  }
});
