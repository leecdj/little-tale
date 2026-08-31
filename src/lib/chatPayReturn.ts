/**
 * chatPayReturn.ts — **챗 한가운데서 시작한 결제**가 돌아올 자리를 남기는 표식.
 *
 * ## 왜 필요한가 (Task 8에서 발견 — 앞 페이즈의 전제가 틀렸다)
 * 앞 페이즈는 `PaymentSuccess.tsx`를 "옛 미리보기 플로우 전용"이라며 손대지 않았다.
 * 그 전제는 **거짓**이다: `payments.ts`가 `successUrl`을 `${origin}/payment/success`로
 * **하드코딩**하므로, `ChatPaywall`에서 시작한 결제도 정확히 같은 페이지에 착지한다.
 * 그리고 그 페이지는 승인 후 `/preview/:id`로 보낸다 — Q4에서 결제한 부모에게는
 * **아직 한 쪽도 쓰이지 않은 책**이다. 아이가 답한 것은 Q1~Q3뿐이라 본문이 없다.
 *
 * 그래서 "이 결제는 챗에서 시작했다"를 결제 전에 남겨 두고, 착지에서 그걸 보고
 * 챗으로 돌려보낸다. 표식이 없으면 착지는 **오늘과 한 글자도 다르지 않게** 동작한다
 * (= 플래그 OFF에서 동결).
 *
 * ## 왜 dbStoryId를 함께 적나 — 엉뚱한 결제를 챗으로 끌고 가지 않기 위해
 * sessionStorage는 탭 수명을 산다. 챗에서 페이월을 봤다가 "나중에 할게요"로 물러난 뒤
 * 같은 탭에서 **다른 경로로** 결제하면(미리보기 등) 표식만 보고 챗으로 보내는 오배송이 난다.
 * 승인된 storyId와 표식의 storyId가 **같을 때만** 챗으로 돌린다 — 다르면 표식을 무시한다.
 *
 * ⚠️ `savedId`는 DB row id가 아니라 **로컬 저장분 id**(`storyStorage.saveStory`)다.
 *    챗 복원(`resumeStory`)이 그 형태를 요구한다 — 책장의 '이어 만들기'와 같은 입구다.
 */

/** sessionStorage 키. 값은 아래 `ChatPayReturn`의 JSON. */
export const CHAT_PAY_RETURN_KEY = "chat_paywall_return_v1";

export interface ChatPayReturn {
  /** 로컬 저장분 id — 이걸로 `getSavedStories()`에서 이야기를 찾아 복원 state로 넘긴다. */
  savedId: string;
  /** 이 결제가 붙을 DB row. 승인 결과와 대조해 오배송을 막는다(모르면 생략). */
  dbStoryId?: string;
}

export function serializeChatPayReturn(v: ChatPayReturn): string {
  return JSON.stringify(v);
}

/** 손상·구버전·타입 불일치는 전부 null(=표식 없음)로 접는다 — 복원은 실패해도 결제는 끝났다. */
export function parseChatPayReturn(raw: string | null | undefined): ChatPayReturn | null {
  if (!raw) return null;
  try {
    const m = JSON.parse(raw) as { savedId?: unknown; dbStoryId?: unknown };
    if (typeof m.savedId !== "string" || !m.savedId) return null;
    return typeof m.dbStoryId === "string" && m.dbStoryId
      ? { savedId: m.savedId, dbStoryId: m.dbStoryId }
      : { savedId: m.savedId };
  } catch {
    return null;
  }
}

/**
 * 이 승인 결과를 챗으로 돌려보내도 되는가.
 * 표식에 dbStoryId가 있으면 **정확히 일치**할 때만 참이다(오배송 방지, 위 주석).
 * 표식에 dbStoryId가 없으면(챗이 DB row를 아직 못 만든 세션) 대조할 근거가 없으므로
 * 표식을 그대로 신뢰한다 — 그 표식은 이 탭의 챗이 직접 심은 것이다.
 */
export function chatPayReturnMatches(
  marker: ChatPayReturn | null,
  confirmedStoryId: string | undefined,
): boolean {
  if (!marker) return false;
  if (!marker.dbStoryId) return true;
  return !!confirmedStoryId && marker.dbStoryId === confirmedStoryId;
}
