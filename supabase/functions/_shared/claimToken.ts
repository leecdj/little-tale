/**
 * claimToken — 익명 세션이 살아 있을 때 발급하고, 로그인 직후 제시하는 **단기 인수 티켓**.
 *
 * 왜 이게 필요한가 (감사 §B P0-1): 재구매 고객은 결제할 수 없다. 중복 이메일 →
 * 제품이 "로그인 후 결제"로 안내 → 로그인하면 `auth.uid()`가 바뀌는데 만들던 story는
 * 익명 소유라 서버가 404를 준다. 되돌아올 방법이 없다.
 *
 * 왜 토큰인가 (설계검토 2차): 로그인 **후에는** 익명 세션이 이미 사라져 "원래 주인"을
 * 증명할 수단이 없다. 남는 입력이 스토리 UUID뿐인데 그건 `/preview/<uuid>`로 이미
 * 유통되므로, UUID만 받는 승계는 **소지자 토큰**이 되어 남의 책을 가져가는 통로가 된다.
 * 그래서 익명 세션이 **살아 있는 동안** 서버가 서명한 티켓을 발급하고, 로그인 뒤에는
 * 그 티켓으로만 승계한다 — 인가 근거가 "UUID를 안다"가 아니라 "그때 그 세션이었다"가 된다.
 *
 * 왜 서버가 비밀번호를 받지 않는가: Edge가 `signInWithPassword`를 대신 호출하면 GoTrue가
 * 보는 IP가 Edge egress라 레이트리밋 축이 붕괴한다(전 사용자 공유 버킷 → 한 명이 태우면
 * 정상 로그인 전면 차단, 또는 내부 취급 → 리밋 없는 패스워드 오라클). 로그인은 브라우저가
 * 직접 GoTrue에 한다.
 *
 * 상태 저장이 없다(마이그레이션 0): HMAC 서명 + 짧은 만료 + **승계 자체가 멱등**이라
 * 재사용돼도 결과가 같다. 저장소를 두면 정리 루틴 없는 표가 하나 더 생긴다(감사 §B P1-3).
 */

const TOKEN_VERSION = "v1";
/** 발급 → 로그인 → 승계까지의 현실적 상한. 짧을수록 탈취 창이 좁다. */
export const CLAIM_TOKEN_TTL_SEC = 180;

export interface ClaimTokenPayload {
  /** 이전 대상 story */
  storyId: string;
  /** 발급 시점의 익명 user — 승계 시 소스 소유 검증에 쓴다 */
  sourceUserId: string;
  /** epoch seconds */
  exp: number;
}

const enc = new TextEncoder();

function b64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function unb64url(s: string): Uint8Array {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(pad), (c) => c.charCodeAt(0));
}

/**
 * 서명 키는 service role 키에서 **파생**한다 — 키 자체를 서명에 쓰지 않고,
 * 새 시크릿 주입(사용자 작업)도 요구하지 않는다.
 */
async function signingKey(secret: string): Promise<CryptoKey> {
  const material = await crypto.subtle.digest("SHA-256", enc.encode(`story-claim-${TOKEN_VERSION}:${secret}`));
  return crypto.subtle.importKey("raw", material, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function issueClaimToken(
  payload: Omit<ClaimTokenPayload, "exp">,
  secret: string,
  nowSec: number,
): Promise<string> {
  const body: ClaimTokenPayload = { ...payload, exp: nowSec + CLAIM_TOKEN_TTL_SEC };
  const bodyB64 = b64url(enc.encode(JSON.stringify(body)));
  const sig = await crypto.subtle.sign("HMAC", await signingKey(secret), enc.encode(bodyB64));
  return `${TOKEN_VERSION}.${bodyB64}.${b64url(new Uint8Array(sig))}`;
}

export type ClaimVerifyResult =
  | { ok: true; payload: ClaimTokenPayload }
  | { ok: false; reason: "malformed" | "bad_signature" | "expired" };

export async function verifyClaimToken(
  token: string,
  secret: string,
  nowSec: number,
): Promise<ClaimVerifyResult> {
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== TOKEN_VERSION) return { ok: false, reason: "malformed" };
  const [, bodyB64, sigB64] = parts;

  let valid: boolean;
  try {
    // 상수시간 비교는 verify가 대신한다 — 문자열 == 로 직접 비교하지 않는다.
    valid = await crypto.subtle.verify("HMAC", await signingKey(secret), unb64url(sigB64), enc.encode(bodyB64));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (!valid) return { ok: false, reason: "bad_signature" };

  let payload: ClaimTokenPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(unb64url(bodyB64)));
  } catch {
    return { ok: false, reason: "malformed" };
  }
  if (typeof payload?.storyId !== "string" || typeof payload?.sourceUserId !== "string" || typeof payload?.exp !== "number") {
    return { ok: false, reason: "malformed" };
  }
  if (payload.exp <= nowSec) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}
