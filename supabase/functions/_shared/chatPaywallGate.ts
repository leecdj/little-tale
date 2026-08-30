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
  // 🔴 [Fix round 1] 정수가 아닌 q는 fail-**closed**로 막는다(=게이트한다), 흘려보내지 않는다.
  // 오늘은 이 분기가 사실상 도달 불가다 — `validateRequestBody.ts`의 `storyQuestionsBodySchema`가
  // `currentQuestionNumber: z.number().int()`로 정수 아닌 값을 이미 400에서 걷어낸다. 하지만
  // 그 전제는 이 파일 밖에 있고 안정적이지 않다 — 형제 스키마 `storyHintsBodySchema`의 동급
  // 필드는 이미 `z.union([zStr, z.number()])`로 느슨해졌다. zod 쪽이 조용히 같은 방향으로
  // 풀리면, "판정 불능 = 무료 통과"였던 옛 동작은 결제 없이 q>=4 콘텐츠가 새는 경로가 된다.
  // 페이월의 기본값은 fail-closed다 — 판정 불능은 안전한 쪽(막음)으로 떨어져야 한다.
  if (!Number.isInteger(q)) return true;
  return q >= CHAT_PAYWALL_FIRST_PAID_Q;
}

/**
 * [Fix round 1 — Finding 1] prewarm 억제 — story-questions가 **다음** 턴(nextQ)의 버블
 * 원문을 미리 렌더해 이번 응답에 실어 보내기 전에 반드시 거친다.
 *
 * 🔴 prewarm은 메타데이터가 아니라 **콘텐츠 배달 경로**다. 본문 게이트(`isPaidGatedQuestion`을
 * `currentQuestionNumber`에 적용하는 호출부)는 **현재** 질문만 본다 — nextQ가 유료 구간이면
 * 그 원문이 이번(무료) 응답에 얹혀 새 나간다. 오늘은 이름 종속 문항이 Q1뿐이라
 * (`turnPrewarm.ts` 실측 잠금) nextQ>=4에서 후보가 항상 비어 **우연히** 무해하지만, 저작이
 * 바뀌어 Q4 버블에 `{이름}`/`{주인공}`이 들어가는 순간 결제 없이 유료 턴이 새는 경로가 된다.
 * 이름을 따로 붙인 이유 — 호출부에서 "이건 페이월 억제다"가 보여야 나중에 누군가
 * "어차피 항상 빈 배열인데" 하고 **최적화로 지우지 않는다.**
 */
export function isPrewarmSuppressed(nextQ: number, flagOn: boolean): boolean {
  return isPaidGatedQuestion(nextQ, flagOn);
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
