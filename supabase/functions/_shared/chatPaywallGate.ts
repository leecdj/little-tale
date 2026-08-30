/**
 * Q3 페이월 게이트 — "이 질문을 줘도 되는가"의 판정.
 *
 * 🔴 왜 402가 아니라 403인가 — 클라이언트에서 402는 이미 **"AI 크레딧 부족"**이고
 * 그 분기가 `recoverTurnInWorld()`(되감기 + 재시도 버블)를 부른다. 페이월에 402를 쓰면
 * 아이에게 "크레딧 부족" 토스트가 뜨고 재시도 무한 루프가 된다.
 * 클라가 쓰는 status 전수 = 402·422·429·501. 403이 비어 있다.
 *
 * 🔴 왜 `fallbackPaymentStatus: "any"`인가 — 이 게이트가 결제 상태를 **직접** 판정한다.
 * 해석 단계에서 unpaid로 좁히면 결제된 책이 "없는 책"이 되고, paid로 좁히면 미결제 책이
 * 404가 되어 **페이월이 아니라 오류**로 보인다. 해석은 넓게, 판정은 여기서.
 */
import { resolveOwnedStoryId } from "./storyOwnership.ts";

/** 프런트가 이 문자열로 페이월을 식별한다. 바꾸면 `src/lib/chatPaywallResponse.ts`도 함께. */
export const CHAT_PAYWALL_ERROR = "chat_paywall_required";

/** 무료 구간은 Q1~Q3. 여기가 유일한 정의 — 문구·약관에 숫자를 복제하지 않는다. */
export const CHAT_PAYWALL_FIRST_PAID_Q = 4;

type DbClient = Parameters<typeof resolveOwnedStoryId>[0];

export type PaywallVerdict =
  | { ok: true }
  | { ok: false; reason: "not-owned" | "unpaid" | "lookup-failed" };

export function isPaidGatedQuestion(q: number, flagOn: boolean): boolean {
  if (!flagOn) return false;
  if (!Number.isInteger(q)) return false;
  return q >= CHAT_PAYWALL_FIRST_PAID_Q;
}

export async function verifyChatPaid(
  admin: DbClient,
  userId: string,
  storyId: string | undefined,
): Promise<PaywallVerdict> {
  const owned = await resolveOwnedStoryId(admin, userId, storyId, { fallbackPaymentStatus: "any" });
  if (!owned.ok) return { ok: false, reason: "not-owned" };

  const { data: story, error } = await admin
    .from("stories")
    .select("payment_status")
    .eq("id", owned.storyId)
    .maybeSingle();
  if (error) {
    console.error("[chatPaywallGate] payment lookup failed — fail closed", error);
    return { ok: false, reason: "lookup-failed" };
  }
  if (!story || (story as { payment_status?: string }).payment_status !== "paid") {
    return { ok: false, reason: "unpaid" };
  }
  return { ok: true };
}
