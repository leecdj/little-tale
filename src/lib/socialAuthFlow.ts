/**
 * socialAuthFlow.ts — 소셜 로그인의 **순수 판정**: 지금 이 버튼은 "연결"인가 "로그인"인가,
 * 그리고 OAuth 왕복에서 돌아온 주소에 실린 실패를 무엇이라 읽을 것인가.
 *
 * 🔴 왜 생겼나 (2026-08-01 프로덕션 실측 확정)
 * 로그인 화면의 카카오·구글이 **`linkIdentity` 하나뿐**이었다. 그건 "지금 이 익명 유저에게
 * 이 소셜을 새로 붙여라"라는 뜻이라, **이미 그 소셜로 가입한 사람**은 GoTrue가 항상 거절한다:
 *
 *   https://littletale.co.kr/?error=server_error&error_code=identity_already_exists
 *     &error_description=Identity+is+already+linked+to+another+user#…&sb=
 *
 * (실제 착지 주소. GoTrue `linkIdentityToUser` → `ErrorCodeIdentityAlreadyExists`)
 *
 * 그 거절은 **OAuth 왕복 뒤 서버 콜백**에서 난다 — 클라이언트의 `linkErr`로는 절대 안 잡힌다.
 * `kakaoAccount.classifyLinkError`가 `already_linked_elsewhere`를 잡아준다는 전제는 **틀렸다**:
 * 그 경로로는 오지 않는다(리다이렉트 전 즉시 실패만 걸린다).
 * 게다가 앱에는 그 주소 파라미터를 읽는 코드가 **0줄**이라 완전히 침묵했다 — 사용자는
 * "로그인을 눌렀는데 아무 말 없이 원래 화면, 여전히 로그아웃"만 본다.
 *
 * 결과: **소셜로 가입한 모든 재방문자가 로그인 불가.** 소셜 가입자는 비밀번호가 없어
 * 이메일 경로도 막혀 있으므로 완전 잠김이다.
 *
 * 이 파일이 순수한 이유: 판정이 곧 계약이라 `node --test` 그물 안에 있어야 한다
 * (supabase 클라이언트를 물면 못 들어온다 — `payStepGate.ts`·`anonymousLossWarning.ts`와 같은 모델).
 */

export type SocialProvider = "kakao" | "google";

/**
 * 🔴 `SocialFlow` 타입과 `chooseSocialFlow` 판정이 여기 있었다 (2026-08-02 제거, ADR-0031).
 *
 * 판정은 "익명이 만들던 책을 지킬 것인가"의 두 갈래였다 — `link`(익명 uid에 소셜을 덧붙여
 * 작업물 보존) vs `signin`(세션 교체). ADR-0029가 `linkIdentity` 고정 때문에 **소셜 가입자
 * 전원이 로그인 불가**였던 사고를 고치며 도입한 것이다.
 *
 * 익명 세션이 사라지면 지킬 작업물이 없으므로 판정이 **상수로 무너진다** — 남는 답은 언제나
 * `signInWithOAuth`다. 실제로 게이트가 켜진 뒤로는 이미 그랬다(`if (gateEnabled) return "signin"`).
 * 그래서 함수를 지우고 `Login.tsx`가 `signInWithOAuth`를 직접 부른다.
 *
 * ⚠️ `linkIdentity` 자체는 **아직 살아 있다** — 결제 화면의 카카오 1탭(`PreviewStory`)이
 * 직접 호출한다. 그쪽 정리는 결제 시트 익명 UI 제거와 한 배치다.
 */

// ── OAuth 복귀 주소에 실린 실패 ─────────────────────────────────────────────

export type OAuthFailure =
  /** 그 소셜이 **다른 계정**에 이미 연결돼 있다 = 재방문자. `signin`으로 재시도하면 풀린다. */
  | "identity_already_exists"
  /** 소셜이 확인된 이메일을 주지 않았다(카카오 이메일 동의 거부 등). 확인 메일이 발송된 상태. */
  | "email_not_confirmed"
  /** 사용자가 provider 화면에서 취소·거부 */
  | "cancelled"
  | "unknown";

export interface OAuthReturnError {
  kind: OAuthFailure;
  /** GoTrue 원문 코드 — 로그·재현용. 사용자에게 그대로 노출하지 않는다(W2-5 규율). */
  raw: string;
}

function toParams(s: string | null | undefined): URLSearchParams {
  const v = s ?? "";
  return new URLSearchParams(v.startsWith("?") || v.startsWith("#") ? v.slice(1) : v);
}

/** `error_code`가 진짜 신호다. 옛 흐름은 `error=access_denied`만 주기도 해서 폴백을 둔다. */
function pickCode(params: URLSearchParams): string | null {
  return params.get("error_code") || params.get("error") || null;
}

/**
 * 🔴 **인증 메일이 착지하는 경로** — 소셜 복귀 처리가 여기를 가로채면 안 된다.
 *
 * 실사고(2026-08-03): 만료된 비밀번호 재설정 링크를 누르면 GoTrue가 이렇게 되돌려보낸다 —
 *   `https://littletale.co.kr/reset-password#error=access_denied&error_code=otp_expired`
 * 그런데 `useOAuthReturn`은 주소에 `error`만 있으면 **무조건 소셜 복귀 실패**로 읽고
 * `/login`으로 밀어냈다. 그래서 비밀번호를 잊은 부모가 **"소셜 로그인에 실패했어요"**라는
 * 전혀 무관한 문구를 보고 막혔다. 소셜을 한 번도 안 쓴 사람에게도 그랬다.
 *
 * 더 나쁜 것: `ResetPassword.tsx`에 만료 안내 화면("재설정 메일 다시 받기")이 **이미 있는데
 * 도달조차 못 했다** — 막다른 길을 막으려고 만든 화면이 죽어 있었다(감사 PRD-P0-002 무력화).
 *
 * 판정을 **경로**로 하는 이유: 에러 코드로 가르면 GoTrue가 코드를 하나 추가할 때마다 뚫린다.
 * "이 화면은 자기 에러를 스스로 설명한다"가 안정적인 계약이다.
 */
export const AUTH_EMAIL_LANDING_PATHS = ["/reset-password"] as const;

/** 위 경로인가. 쿼리·해시가 붙어 있어도 되도록 pathname만 받는다. */
export function isAuthEmailLanding(pathname: string | null | undefined): boolean {
  const p = (pathname ?? "").replace(/\/+$/, "") || "/";
  return (AUTH_EMAIL_LANDING_PATHS as readonly string[]).includes(p);
}

/**
 * 복귀 주소에서 실패를 읽는다. 실패가 없으면 `null`.
 *
 * ⚠️ GoTrue `redirectErrors`는 같은 내용을 **쿼리와 프래그먼트 양쪽에** 싣는다.
 * 둘 다 봐야 한다 — 한쪽만 보면 흐름(PKCE/implicit)에 따라 놓친다.
 */
export function parseOAuthError(
  search: string | null | undefined,
  hash: string | null | undefined,
): OAuthReturnError | null {
  const raw = pickCode(toParams(search)) ?? pickCode(toParams(hash));
  if (!raw) return null;
  return { kind: classifyOAuthFailure(raw), raw };
}

export function classifyOAuthFailure(raw: string): OAuthFailure {
  const v = (raw ?? "").toLowerCase();
  if (v.includes("identity_already_exists")) return "identity_already_exists";
  if (v.includes("email_not_confirmed")) return "email_not_confirmed";
  if (v.includes("access_denied") || v.includes("cancel")) return "cancelled";
  return "unknown";
}

const PROVIDER_LABEL: Record<SocialProvider, string> = { kakao: "카카오", google: "구글" };

/** 아이 화면에도 뜰 수 있는 문구 — 원문 노출 금지, 다음 행동을 문장 안에 담는다. */
export function socialReturnMessage(kind: OAuthFailure, provider: SocialProvider | null): string {
  const p = provider ? PROVIDER_LABEL[provider] : "소셜";
  switch (kind) {
    case "identity_already_exists":
      return `이미 ${p}로 가입하신 적이 있어요. 아래 ${p} 버튼을 한 번 더 누르면 그 계정으로 로그인돼요.`;
    case "email_not_confirmed":
      return `${p} 계정의 이메일 확인이 필요해요. 메일함에서 확인 메일을 열어주세요.`;
    case "cancelled":
      return `${p} 로그인을 취소했어요. 다시 시도하거나 이메일로 계속해 주세요.`;
    default:
      return `${p} 로그인에 실패했어요. 다시 시도하거나 이메일로 계속해 주세요.`;
  }
}

// ── 왕복 너머로 나르는 표식 ────────────────────────────────────────────────
//
// 복귀 주소는 provider도 returnTo도 알려주지 않는다(에러 파라미터뿐). 떠나기 전에 남겨야
// 돌아와서 "무엇이 실패했고 어디로 돌려보낼지"를 안다. `pendingTermsConsent.ts`와 같은 문법:
// sessionStorage(탭 스코프) + 만료 + 검증 후 사용.

export const SOCIAL_MARK_KEY = "social_login_mark";
export const SOCIAL_MARK_TTL_MS = 15 * 60 * 1000;

export interface SocialLoginMark {
  /**
   * `null` = 어느 소셜이었는지 모른다. 표식이 유실된 채 실패만 돌아온 경우(다른 탭·프라이빗
   * 모드·TTL 초과)다 — 그래도 **실패 사실은 전해야 한다**. 침묵이 이 사고의 본체였다.
   */
  provider: SocialProvider | null;
  /** 로그인 후 돌아갈 내부 경로. 저장소를 왕복했으므로 **쓰는 쪽에서 다시 sanitize**한다. */
  returnTo: string | null;
  at: number;
  /** 왕복이 실패해 돌아왔다 — 로그인 화면이 소비해 배너 + `signin` 모드로 전환한다. */
  failure?: OAuthFailure;
}

type WritableStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** 리다이렉트 **직전**에 부른다. 저장 실패는 삼킨다 — 로그인을 막지 않는다. */
export function writeSocialLoginMark(
  store: WritableStore | undefined | null,
  mark: SocialLoginMark,
): void {
  try {
    store?.setItem(SOCIAL_MARK_KEY, JSON.stringify(mark));
  } catch {
    /* 표식이 없으면 복구 안내를 못 할 뿐, 로그인 자체는 진행된다 */
  }
}

export function clearSocialLoginMark(store: WritableStore | undefined | null): void {
  try {
    store?.removeItem(SOCIAL_MARK_KEY);
  } catch {
    /* 못 지워도 TTL이 결국 막는다 */
  }
}

/**
 * 표식을 읽는다(소비하지 않음). 만료·손상·부재는 전부 `null`.
 *
 * 소비하지 않는 이유: 복귀 수신부는 표식에 `failure`를 **덧써서** 로그인 화면에 넘겨야 한다.
 * 지우는 것은 그 문맥을 실제로 쓴 쪽(로그인 화면)의 책임이다.
 */
export function readSocialLoginMark(
  store: Pick<Storage, "getItem"> | undefined | null,
  nowMs: number,
  ttlMs: number = SOCIAL_MARK_TTL_MS,
): SocialLoginMark | null {
  let raw: string | null = null;
  try {
    raw = store?.getItem(SOCIAL_MARK_KEY) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const o = parsed as Record<string, unknown>;

  // provider는 **모르면 null로 강등**한다(표식 전체를 버리지 않는다) — 시각(`at`)만 성하면
  // "언제 시도했는지"는 유효하고, 그걸로 실패 안내까지는 할 수 있다.
  const provider = o.provider === "kakao" || o.provider === "google" ? o.provider : null;
  if (typeof o.at !== "number" || !Number.isFinite(o.at)) return null;

  const age = nowMs - o.at;
  // 음수(기기 시계가 뒤로 감)도 무효 — 그 표식은 신뢰할 근거가 없다.
  if (age < 0 || age > ttlMs) return null;

  const failure =
    o.failure === "identity_already_exists" ||
    o.failure === "email_not_confirmed" ||
    o.failure === "cancelled" ||
    o.failure === "unknown"
      ? o.failure
      : undefined;

  return {
    provider,
    returnTo: typeof o.returnTo === "string" ? o.returnTo : null,
    at: o.at,
    ...(failure ? { failure } : {}),
  };
}
