/**
 * edgeHeaders.ts — Edge Function 호출용 공통 헤더.
 *
 * [보안 2026-07-28 P1-1] `Authorization`에 **세션 access_token**을 싣는다.
 * 대부분의 직접 fetch 호출부는 publishable(anon) 키를 Authorization에 넣고 있었는데,
 * 그 키는 모든 방문자가 공유하므로 서버가 **호출자를 식별할 수 없다** → 소유권 검증이 불가능했다.
 * 그 결과 `generate-images`의 결제 게이트가 "이 storyId가 paid인가"만 묻고
 * "이 호출자가 그 story의 주인인가"는 못 물어, paid storyId 하나가 **범용 게이트 토큰**이 됐다.
 *
 * `apikey`는 그대로 publishable 키다 — Supabase 게이트웨이가 프로젝트를 식별하는 용도이고
 * 비밀이 아니다. 신원은 `Authorization`의 JWT가 담당한다.
 *
 * 익명 로그인(`signInAnonymously`) 사용자도 정상 세션이므로 토큰이 있다.
 * 세션이 아직 없으면 `Authorization`을 생략한다 — 무료 구간은 서버가 무인증을 허용하므로
 * 정상 동작하고(절대룰 #6), 유료 구간만 서버가 401/402로 막는다.
 *
 * 원형은 `portraitGeneration.ts`의 로컬 `buildHeaders()`였고 여기로 승격했다.
 */
import { supabase } from "@/integrations/supabase/client";

export async function buildEdgeHeaders(
  extra?: Record<string, string>,
): Promise<Record<string, string>> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...extra };

  const apikey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (typeof apikey === "string" && apikey.trim()) headers.apikey = apikey.trim();

  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // 세션 조회 실패는 치명적이지 않다 — 무료 구간은 무인증으로도 동작한다.
  }
  return headers;
}
