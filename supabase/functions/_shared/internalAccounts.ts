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
/* [2026-10-10 편집장 «person6@example.com도 운영자 계정»] 클라 `src/lib/internalAccount.ts`와 같은 목록. */
export const INTERNAL_EMAILS: readonly string[] = ["[비공개 메일]", "person6@example.com", "claude-qa-quickpay@littletale.co.kr"];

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

/**
 * [2026-10-09 데이터 정합 감사] 진짜 손님이 오는 주소. 브라우저 요청의 Origin이 이 밖이면
 * (로컬 개발 서버 `localhost:8455`·Vercel 미리보기 `*.vercel.app`) **실서비스 카운터에 올리지 않는다.**
 * 감사 실측: 개발 중 새로고침·미리보기 점검이 전부 실서비스 `funnel_events`에 쌓이고 있었고,
 * 합계 카운터라 나중에 골라 뺄 수 없었다. 프런트 `src/lib/internalAccount.ts`의 같은 목록과 한 쌍이다.
 * ⚠️ 도메인을 새로 붙이면 **두 곳에 함께** 적는다 — 빠뜨리면 그 도메인 방문이 조용히 0이 된다.
 */
export const PRODUCTION_HOSTS: readonly string[] = ["littletale.co.kr", "www.littletale.co.kr"];

/**
 * 브라우저가 실서비스가 아닌 주소에서 보낸 요청인가. Origin이 **없으면** 아니다(false) —
 * 서버끼리의 호출(결제 웹훅 등)은 Origin을 안 싣고, 그건 진짜 손님의 결제다.
 */
export function isNonProductionOrigin(req: Request | undefined | null): boolean {
  if (!req) return false;
  const origin = req.headers.get("Origin");
  if (!origin) return false;
  try {
    return !PRODUCTION_HOSTS.includes(new URL(origin).hostname.toLowerCase());
  } catch {
    return true;
  }
}

/**
 * 이 요청을 퍼널 카운터에서 뺄지 — 운영자 본인 계정이거나, 실서비스가 아닌 주소에서 왔으면 뺀다.
 * (이름은 호출부 7곳의 `const skipFunnel = isInternalRequest(req)`를 그대로 두려고 유지한다.)
 */
export function isInternalRequest(req: Request | undefined | null): boolean {
  if (!req) return false;
  if (isNonProductionOrigin(req)) return true;
  const email = emailFromAuthHeader(req.headers.get("Authorization"));
  return !!email && INTERNAL_EMAILS.includes(email);
}
