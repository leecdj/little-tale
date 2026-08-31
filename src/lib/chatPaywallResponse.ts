/**
 * Q3 페이월 신호 판별 — `story-questions`가 미결제 q>=4에 돌려주는 403.
 *
 * 🔴 왜 status만으로 판정하지 않나 — 403은 게이트웨이·프록시도 쓸 수 있다.
 *    본문 discriminator까지 맞을 때만 페이월로 본다. 모르면 false = 기존 오류 경로(안전).
 * 🔴 `clone()` 필수 — 호출부가 뒤에서 본문을 다시 읽는다(에러 메시지 추출).
 *
 * 서버 단일 소스: `supabase/functions/_shared/chatPaywallGate.ts` CHAT_PAYWALL_ERROR.
 */
export const CHAT_PAYWALL_ERROR = "chat_paywall_required";

export async function isChatPaywallResponse(res: Response): Promise<boolean> {
  if (res.status !== 403) return false;
  try {
    const body = await res.clone().json();
    return body?.error === CHAT_PAYWALL_ERROR;
  } catch {
    return false;
  }
}
