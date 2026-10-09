/**
 * internalAccounts.ts — 운영자 본인 계정(테스트·검수용)을 성과 지표에서 뺀다.
 *
 * [2026-10-09 편집장] «admin 대시보드 성과를 추적할 때 내 계정까지 같이 있어 헷갈린다 —
 * [비공개 메일] 계정은 항상 제외».
 *
 * 퍼널 카운터(`funnel_events`)는 (날·단계) 합계만 쌓아 **나중에 사람을 골라 뺄 수 없다** —
 * 그래서 **쌓는 순간** 뺀다. 요청의 Authorization JWT를 **서명 검증 없이** 읽어 email만 본다:
 * 위조하면 «자기 이벤트가 안 세어질 뿐»이라 얻는 게 없고, 카운터 경로에 검증 왕복을 더하지 않는다.
 * 프런트(`src/lib/internalAccount.ts`)와 DB(`internal_accounts` 테이블)가 같은 목록을 쓴다 —
 * 셋 중 하나만 바꾸면 그 면만 섞인다(아래 목록이 원본, 나머지는 같은 값을 적는다).
 */
export const INTERNAL_EMAILS: readonly string[] = ["[비공개 메일]"];

/** JWT payload의 email을 읽는다(서명 검증 없음 — 위 머리 주석). 없거나 깨졌으면 null. */
export function emailFromAuthHeader(auth: string | null | undefined): string | null {
  try {
    const token = (auth ?? "").replace(/^Bearer\s+/i, "");
    const part = token.split(".")[1];
    if (!part) return null;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof json?.email === "string" ? json.email.toLowerCase() : null;
  } catch {
    return null;
  }
}

/** 이 요청이 운영자 본인 계정인가 — 퍼널 카운터가 이 요청을 세지 않을지 정한다. */
export function isInternalRequest(req: Request | undefined | null): boolean {
  if (!req) return false;
  const email = emailFromAuthHeader(req.headers.get("Authorization"));
  return !!email && INTERNAL_EMAILS.includes(email);
}
