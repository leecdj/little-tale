import { corsHeaders } from "./constants.ts";

const jsonCorsHeaders: HeadersInit = {
  ...corsHeaders,
  "Content-Type": "application/json",
};

/**
 * 오류 응답. `extra`는 **클라가 다음 행동을 고르는 데 필요한 최소 정보**만 담는다
 * (예: already_paid + storyId → 결제창 대신 그 책으로 보낸다). 막기만 하면 사용자는
 * "왜 안 되지"로 끝난다. 🔴 PII·내부 상세는 넣지 않는다 — 오류 본문은 로그·리포트로 퍼진다.
 */
export function errorResponse(
  message: string,
  status = 500,
  extra?: Record<string, unknown>,
): Response {
  return new Response(JSON.stringify({ error: message, ...(extra ?? {}) }), {
    status,
    headers: jsonCorsHeaders,
  });
}

export function successResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: jsonCorsHeaders,
  });
}
