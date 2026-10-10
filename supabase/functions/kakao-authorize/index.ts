import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { pingResponse } from "../_shared/pingProbe.ts";

/**
 * kakao-authorize — «카카오톡 앱으로 바로 로그인»의 중계 (2026-10-10 편집장 «카카오 로그인이 병목»).
 *
 * 앱이 만든 Supabase authorize 주소(PKCE 검증값은 앱 브라우저에 남아 있다)를 **서버에서 한 번 따라가**
 * Supabase가 카카오로 보내려던 주소(kauth.kakao.com/oauth/authorize?redirect_uri·state·scope)를 돌려준다.
 * 브라우저는 교차 출처 리다이렉트의 Location을 못 읽어서 이 한 단계가 서버에 있어야 한다.
 * 앱은 그 값으로 카카오 SDK `Auth.authorize({ throughTalk: true })` — 웹 로그인 화면 없이 카카오톡이 열린다.
 *
 * 비밀 없음 · 저장 없음. 받는 주소는 우리 Supabase의 카카오 authorize만, 돌려주는 주소는 kauth.kakao.com만.
 * 판정 규칙은 앱 쪽 `src/lib/kakaoTalkLoginCore.ts`(isOurKakaoAuthorizeUrl · parseKakaoAuthorize)와 같다.
 */
const ALLOWED_HOSTS = ["your-project-ref.supabase.co", "littletale.supabase.co"];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const ping = pingResponse(req);
  if (ping) return ping;
  const json = (payload: unknown, status = 200) =>
    new Response(JSON.stringify(payload), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status });

  try {
    const input = await req.json().catch(() => null) as { url?: string } | null;
    let u: URL;
    try { u = new URL(input?.url ?? ""); } catch { return json({ error: "bad url" }, 400); }
    if (u.protocol !== "https:" || !ALLOWED_HOSTS.includes(u.hostname) || u.pathname !== "/auth/v1/authorize"
      || u.searchParams.get("provider") !== "kakao") {
      return json({ error: "bad url" }, 400);
    }
    const res = await fetch(u.toString(), { redirect: "manual", signal: AbortSignal.timeout(8000) });
    const location = res.headers.get("location") ?? "";
    let loc: URL;
    try { loc = new URL(location); } catch { return json({ error: "no redirect" }, 502); }
    if (loc.hostname !== "kauth.kakao.com" || loc.pathname !== "/oauth/authorize") return json({ error: "unexpected redirect" }, 502);
    return json({ location: loc.toString() });
  } catch (e) {
    console.error("[kakao-authorize] error", e instanceof Error ? e.message : String(e));
    return json({ error: "internal" }, 500);
  }
});
