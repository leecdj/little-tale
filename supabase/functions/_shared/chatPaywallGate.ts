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
 * ⚠️ [Fix round 1 — Finding 1] 이 인자는 storyId가 **있을 때**만 실행되는 경로에 대한
 * 설명이다 — storyId가 없으면 아래 `verifyChatPaid`가 `resolveOwnedStoryId`를 아예
 * 부르지 않고 그 앞에서 fail-closed로 끊는다. 이유는 `verifyChatPaid` 주석 참고.
 */
import { resolveOwnedStoryId } from "./storyOwnership.ts";

/** 프런트가 이 문자열로 페이월을 식별한다. 바꾸면 `src/lib/chatPaywallResponse.ts`도 함께. */
export const CHAT_PAYWALL_ERROR = "chat_paywall_required";

/**
 * 무료 구간은 **Q1~Q4**. 여기가 유일한 정의 — 문구·약관에 숫자를 복제하지 않는다.
 *
 * 🔴 **4 → 5 (2026-10-06 · 편집장 결정 1-A).** 종전엔 아이가 Q3을 답한 **직후, Q4를 받기
 *    전에** 벽을 만났다. 결정: 「Q4까지 하고 나서 물어본다」 — 이야기가 더 서 있는 자리에서
 *    설득하고, 로그인·결제가 겹치는 체감 단계도 한 턴 뒤로 밀린다.
 *
 * ⚠️ **원가 판단 정정**: 제안 때 「무료가 한 턴 늘면 원가도 한 턴」이라고 적었는데
 *    **과장이었다.** 챗 텍스트는 전부 결정론 저작이라 LLM 비용이 **0**이고, 늘어나는 것은
 *    그 턴의 **낭독 TTS뿐**이다. 편집장이 「원가 나갈 게 없지 않나」로 반박했고 그 쪽이 맞다.
 *
 * ⚠️ **`FREE_QUESTION_LIMIT`(프런트, 값 5)와 숫자가 같아졌지만 같은 축이 아니다.** 그쪽은
 *    「무료 질문 **한도**」(은퇴 상수, 소비부 0)이고 이쪽은 「첫 **유료** 질문 번호」다 —
 *    지금 무료는 네 문항이고 다섯째가 유료다. 숫자가 겹쳐 더 헷갈리게 됐으니 한 축으로
 *    읽지 말 것(`src/lib/storyConstants.ts`의 은퇴 표시 참조).
 */
export const CHAT_PAYWALL_FIRST_PAID_Q = 5;

type DbClient = Parameters<typeof resolveOwnedStoryId>[0];

export type PaywallVerdict =
  | { ok: true }
  | { ok: false; reason: "not-owned" | "unpaid" | "lookup-failed" | "no-story-id" };

export function isPaidGatedQuestion(q: number, flagOn: boolean): boolean {
  if (!flagOn) return false;
  // 🔴 [Fix round 1] 정수가 아닌 q는 fail-**closed**로 막는다(=게이트한다), 흘려보내지 않는다.
  // 오늘은 이 분기가 사실상 도달 불가다 — `validateRequestBody.ts`의 `storyQuestionsBodySchema`가
  // `currentQuestionNumber: z.number().int()`로 정수 아닌 값을 이미 400에서 걷어낸다. 하지만
  // 그 전제는 이 파일 밖에 있고 안정적이지 않다 — 형제 스키마 `storyHintsBodySchema`의 동급
  // 필드는 이미 `z.union([zStr, z.number()])`로 느슨해졌다. zod 쪽이 조용히 같은 방향으로
  // 풀리면, "판정 불능 = 무료 통과"였던 옛 동작은 결제 없이 **유료 구간**(= `CHAT_PAYWALL_FIRST_PAID_Q`
  // 이상) 콘텐츠가 새는 경로가 된다. ⚠️ 여기에 숫자를 박지 말 것 — 경계는 옮겨진다(4→5, 2026-10-06).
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
  // 🔴 [Fix round 1 — Finding 1] storyId 없으면 **여기서** fail-closed. `resolveOwnedStoryId`에
  // 위임하지 않는다 — 그 함수는 storyId가 없으면 유저의 가장 최근 `in-progress` 책으로
  // "넓게" 해석하는데(`fallbackPaymentStatus: "any"` — 필터 없음), 실제로 이 경로가 뚫렸다:
  // `createInProgressStory`가 DB row 생성에 실패하면(프로필 id 없음 등, `chatEntryGate.ts:26`)
  // 지금 플레이 중인 책은 DB에 없고, 그런데 그 유저가 **다른** 책을 이미 결제해서 그 책이
  // (정상적으로) `payment_status='paid'`인 채 `in-progress`로 남아 있으면(`storyOwnership.ts`
  // 주석이 이 상태를 정상으로 취급), 폴백이 그 오래된 결제 책을 골라 이번 신규 책이 그 결제를
  // 빌려 쓴다 — **유료 구간이 공짜가 되는** 실제 우회로(경계는 `CHAT_PAYWALL_FIRST_PAID_Q`).
  //
  // storyId를 모르면 "그 책"의 결제 상태를 검증할 방법이 없다 — 어떤 책을 볼지도 모르는데
  // 결제됐다고 판정할 근거가 없다. 그리고 "책 row가 없다"는 "결제된 적이 없다"와 동치다 —
  // 결제는 언제나 어떤 책 row에 대해 일어나기 때문이다(결제 성공 시 그 row의
  // `payment_status`를 `paid`로 세운다 — row 자체가 없으면 결제도 없다).
  // 그래서 storyId 부재는 소유권 조회 없이 즉시 미결제로 판정한다.
  if (!storyId) return { ok: false, reason: "no-story-id" };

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
