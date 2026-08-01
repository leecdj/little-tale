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
 * - `link`   = 지금 익명 세션에 소셜을 **덧붙인다**(uid 보존 → 만들던 책이 살아남는다).
 *              단, 그 소셜이 이미 다른 계정에 붙어 있으면 **반드시 실패**한다.
 * - `signin` = 그 소셜 계정으로 **로그인한다**(세션 교체). 신규면 가입, 기존이면 로그인 —
 *              **양쪽 다 정상 동작**한다. 대가는 현재 익명 세션의 작업이 끊긴다는 것뿐이다.
 */
export type SocialFlow = "link" | "signin";

/**
 * 어느 쪽으로 보낼 것인가.
 *
 * 🔴 비대칭이 판정 방향을 정한다(`anonymousLossWarning`과 같은 규율):
 * - 잃을 것이 **있는데** `signin`을 고르면 → 만들던 책이 영구 소실(되돌릴 수 없다).
 * - 잃을 것이 **없는데** `link`를 고르면 → 재방문자가 로그인 불가(위 사고).
 *
 * 그래서 **잃을 것이 실제로 없을 때만** `signin`으로 간다. 개수를 셀 수 없으면(손상·비정상)
 * "있다"고 보고 보존 쪽으로 기운다.
 *
 * `forceSignIn`은 왕복에서 `identity_already_exists`를 받고 돌아온 재시도다 —
 * 그 사람은 정의상 **이미 계정이 있는 사람**이므로 연결을 한 번 더 시도할 이유가 없다.
 *
 * 🔴 `gateEnabled`(채팅 진입 로그인 게이트)가 켜지면 위 비대칭의 **한쪽 항이 사라진다**
 * (2026-08-01 실사용 지적). 게이트의 계약이 "익명은 아무것도 만들 수 없다"이므로 익명 세션이
 * 잃을 것은 정의상 없고, `localStoryCount > 0`은 **로그인해서 만들고 로그아웃한 흔적**일 뿐이다
 * (`signOut()`이 `magicmo_saved_stories`를 안 지운다). 그런데 그걸 "잃을 것 있음"으로 읽어
 * `link`를 고르면 재방문자는 **매번** `identity_already_exists`로 튕기고 두 번 눌러야 한다 —
 * 로그아웃한 소셜 가입자 전원이 겪는 영구 마찰이다. 게이트 ON에서는 그래서 항상 `signin`이다.
 */
export function chooseSocialFlow(input: {
  /** 이 기기(localStorage)에 남아 있는 이야기 수. `getSavedStories().length`. */
  localStoryCount: number;
  /** 직전 왕복이 "이미 가입된 계정"으로 실패해 돌아온 재시도인가. */
  forceSignIn?: boolean;
  /** 채팅 진입 로그인 게이트가 켜져 있는가 — 켜져 있으면 익명이 만든 책은 존재하지 않는다. */
  gateEnabled?: boolean;
}): SocialFlow {
  if (input.forceSignIn) return "signin";
  if (input.gateEnabled) return "signin";
  const raw = input.localStoryCount;
  // 판정 불가(NaN·undefined)는 **있다**로 본다 — 보존이 안전한 실패 방향이다.
  const count = Number.isFinite(raw) ? Math.max(0, Math.trunc(raw)) : 1;
  return count > 0 ? "link" : "signin";
}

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
