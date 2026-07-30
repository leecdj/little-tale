/**
 * kakaoAccount.ts — 결제 시점 카카오 계정 연결의 **순수 판정**.
 *
 * 설계(2026-07-31 편집장 결정): 결제 직전 4필드 타이핑(이메일·비번·비번확인)을 카카오 1탭으로
 * 대체한다. **익명 우선 진입은 그대로 둔다** — 소유권 버그 클래스는 승계(#678)가 이미 닫았으므로
 * 채팅 진입 로그인 벽(법무 문서 개정·법정대리인 동의 재검토·어른 확인 재설계 동반)은 하지 않는다.
 *
 * 🔴 **`signInWithOAuth`가 아니라 `linkIdentity`를 쓴다.** 전자는 **새 계정**을 만들어 익명 uid를
 * 갈아치우므로 만들던 책이 남의 것이 된다(감사 §B P0-2와 같은 소실). 후자는 현재 익명 유저에
 * 카카오 신원을 **덧붙이므로 uid가 보존**된다 — `upgradeToEmailAccount`가 이메일로 하는 일을
 * 카카오로 하는 것이다. 승계 티켓조차 필요 없다.
 *
 * ⚠️ Supabase 대시보드에서 **Manual linking 허용**이 켜져 있어야 동작한다(Auth → Settings).
 * 꺼져 있으면 `linkIdentity`가 422로 실패한다 — 아래 `classifyLinkError`가 그 경우를 구분해
 * "설정 문제"로 보고하므로, 사용자에게 엉뚱한 안내를 하지 않는다.
 */

/** 카카오 버튼 노출 flag. 콘솔 설정(provider + manual linking) 전에는 OFF가 기본. */
export function isKakaoLoginEnabled(env?: { VITE_KAKAO_LOGIN?: string }): boolean {
  const raw = (env ?? (import.meta as unknown as { env?: Record<string, string> }).env ?? {})
    .VITE_KAKAO_LOGIN;
  return raw === "1" || raw === "true";
}

export type KakaoLinkFailure =
  /** 이 카카오가 **다른 계정**에 이미 연결돼 있다 — 재구매 고객. 이메일 경로(승계)로 보낸다. */
  | "already_linked_elsewhere"
  /** 대시보드에서 manual linking이 꺼져 있거나 provider 미설정 — **우리 설정 문제**다. */
  | "not_configured"
  /** 사용자가 카카오 화면에서 취소 */
  | "cancelled"
  /** 그 외 */
  | "unknown";

/**
 * `linkIdentity` 실패를 사용자에게 무엇을 말할지로 분류한다.
 *
 * 🔴 분류를 뭉개면 안 되는 이유: "이미 가입된 카카오"는 **사용자가 할 일이 있는 상태**(이메일로
 * 로그인)이고, "설정 안 됨"은 **사용자가 아무것도 할 수 없는 상태**다. 둘을 같은 문구로 처리하면
 * 우리 설정 사고가 사용자 탓처럼 보이고, 원인 파악도 늦어진다.
 */
export function classifyLinkError(err: { message?: string; status?: number } | null | undefined): KakaoLinkFailure {
  const msg = (err?.message ?? "").toLowerCase();
  if (!msg && !err?.status) return "unknown";
  if (/identity.*already|already.*linked|already.*registered|user_already_exists/.test(msg)) {
    return "already_linked_elsewhere";
  }
  if (/manual linking|not enabled|disabled|provider.*not|unsupported/.test(msg)) return "not_configured";
  if (/cancel|denied|access_denied/.test(msg)) return "cancelled";
  if (err?.status === 422) return "not_configured";
  return "unknown";
}

/** 실패 분류 → 아이 화면에도 뜰 수 있는 문구(원문 노출 금지 — W2-5와 같은 규율). */
export function kakaoLinkMessage(kind: KakaoLinkFailure): string {
  switch (kind) {
    case "already_linked_elsewhere":
      return "이미 가입된 카카오예요. 아래 이메일로 로그인해 주세요.";
    case "not_configured":
      return "카카오 연결을 준비 중이에요. 아래 이메일로 계속해 주세요.";
    case "cancelled":
      return "카카오 연결을 취소했어요. 다시 시도하거나 이메일로 계속해 주세요.";
    default:
      return "카카오 연결에 실패했어요. 아래 이메일로 계속해 주세요.";
  }
}

/** 카카오 왕복 후 결제 시트를 자동으로 다시 여는 표식. sessionStorage 키(탭 스코프). */
export const KAKAO_RESUME_KEY = "pay_resume_after_kakao";

/**
 * 카카오에서 돌아온 직후인가 = 결제 시트를 다시 열어야 하는가.
 *
 * ⚠️ **표식은 읽는 즉시 지운다**(호출부 책임). 안 지우면 이후 모든 방문에서 결제 시트가 열린다.
 */
export function shouldResumePayment(store: Pick<Storage, "getItem"> | undefined | null): boolean {
  try {
    return store?.getItem(KAKAO_RESUME_KEY) === "1";
  } catch {
    return false;
  }
}
