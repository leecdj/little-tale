/**
 * storyQuestionPairs.ts — story-questions/chat-summary-titles용 이전 답변 페어 빌더.
 * (StoryStudio.tsx 내장 함수를 추출 — 순수 함수 테스트 가능화 + R6 apiText 지원)
 *
 * [R6] 사용자 메시지 분리:
 *   - `text`    = 채팅 버블에 보이는 문구 (아이가 탭한 카드의 display — 이모지 포함 가능)
 *   - `apiText` = API/book-gen에 흐르는 순수 value (없으면 text 폴백 — 저장본 하위호환)
 * 미리보기 카드(block === "preview-offer")는 질문으로 치지 않음 (D6 정렬 보존).
 */

export interface PairSourceMessage {
  text: string;
  isAI: boolean;
  /** [R6] 사용자 메시지의 API용 순수 value. 없으면 text 사용. */
  apiText?: string;
  block?: string;
}

/**
 * AI 질문 ↔ 사용자 답을 순서대로 페어링한다.
 * `pendingAnswerForOpenQuestion`: 아직 state에 안 올라간 방금 보낸 답(맨 마지막 열린 질문용).
 */
export function buildStoryQuestionPairsForApi(
  msgs: PairSourceMessage[],
  pendingAnswerForOpenQuestion: string | null,
): Array<{ question: string; answer: string }> {
  const pairs: Array<{ question: string; answer: string }> = [];
  let pendingQ: string | null = null;

  for (const m of msgs) {
    // block 있는 AI 메시지(미리보기 카드·재시도 안내·[S13] 초상 리빌)는 질문이 아니다 —
    // getLastStoryQuestionMessage(StoryStudio)·resolveRestoreChoicePrompt(storyResume)와
    // 같은 불변식으로 통일(구 필터는 preview-offer만 배제해 retry-notice·리빌 문구가
    // pendingQ로 새어 그 턴의 진짜 질문을 대체했다 — 2026-07-30 S13 리뷰 실증).
    if (m.isAI && !m.block) {
      pendingQ = m.text;
    } else if (!m.isAI) {
      if (pendingQ !== null) {
        pairs.push({ question: pendingQ, answer: m.apiText ?? m.text });
        pendingQ = null;
      }
    }
  }
  const pending = pendingAnswerForOpenQuestion?.trim();
  if (pendingQ !== null && pending) {
    pairs.push({ question: pendingQ, answer: pending });
  }
  return pairs;
}
