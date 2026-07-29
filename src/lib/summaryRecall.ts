/**
 * [S9] Q10 요약 대기 "조각 회상" — 아이가 챗에서 고른 힌트 카드를 메시지 로그에서 추출.
 *
 * 요약 fetch(여정 최장 무방비 대기, ~27s+) 동안 점 3개 대신 이 카드들을 슬라이드쇼로
 * 되짚는다(SummaryRecall). 추출 규칙은 채팅 렌더와 동일한 진실을 쓴다 — 사용자 메시지의
 * `hintCard`(카드 선택 답변에만 마킹, StoryStudio handleSendMessage) + 표시 라벨(text).
 * 타이핑 답변·게임 답변은 카드가 아니므로 제외 — 카드가 0장이면 호출부가 기존 점 3개를
 * 유지한다(회귀 0 폴백).
 */

import { stripLeadingEmoji } from "./choiceCardArt.ts";

export interface RecallCard {
  /** choice-cards/{id}.webp 아트 키 — 없으면 렌더가 테마 글리프로 폴백 */
  id?: string;
  /** 카드에 그대로 렌더됐던 표시 라벨 */
  label: string;
}

/** summaryRecallCards가 읽는 최소 메시지 형태 (StoryStudio Message의 부분집합) */
export interface RecallSourceMessage {
  isAI: boolean;
  text: string;
  hintCard?: { id?: string };
  block?: string;
}

/**
 * 메시지 로그 → 회상 카드 목록 (선택 순서 유지).
 * - 사용자 메시지 + hintCard 마킹만 (AI·block 메시지 제외)
 * - 라벨은 stripLeadingEmoji — msg.text는 팔레트 display 원문(선두 이모지 포함)이고,
 *   렌더 규약(choiceCardArt.ts §2)은 "이모지는 시각 요소 금지, 라벨에서 strip".
 *   ChatBubble(HintCardBody)·ChoiceCards와 동일 — 같은 문구가 챗과 회상에서 갈리면 안 된다.
 * - 라벨이 비면 회상에 쓸 내용이 없으므로 제외
 */
export function summaryRecallCards(messages: readonly RecallSourceMessage[]): RecallCard[] {
  const cards: RecallCard[] = [];
  for (const msg of messages) {
    if (msg.isAI || msg.block || !msg.hintCard) continue;
    const label = stripLeadingEmoji(msg.text);
    if (!label) continue;
    cards.push({ ...(msg.hintCard.id ? { id: msg.hintCard.id } : {}), label });
  }
  return cards;
}
