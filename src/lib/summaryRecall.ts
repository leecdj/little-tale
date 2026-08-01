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

/**
 * 카드 1장 노출 시간 — 4-8세가 그림+글귀를 알아보는 호흡(버블 낭독 페이싱과 유사대).
 * SummaryRecall의 순환 주기이자 아래 게이트 계산의 단위 — **한 곳에서만 정의한다**
 * (두 값이 갈리면 게이트가 애니메이션보다 먼저·나중에 열려 연출이 어긋난다).
 */
export const CARD_CYCLE_MS = 2600;

/**
 * 게이트가 기다려 주는 **최대 장수**. 조각이 8장이어도 8바퀴를 기다리지 않는다.
 *
 * 왜 3인가: 1장(2.6초)은 사장님이 관측한 "떴다가 사라진다"와 사실상 같고, 4장(10.4초)은
 * 이미 피날레 풀스크린 + 마무리 낭독을 거친 아이에게 **아무 할 일 없는 대기**가 너무 길다.
 * 3장 ≈ 7.8초 = "내가 고른 것들이 지나갔다"가 남는 최소치. 튜닝은 이 상수 한 줄.
 */
export const RECALL_GATE_MAX_CARDS = 3;

/**
 * 제목 다이얼로그를 **몇 ms 잡아둘 것인가**(회상 한 바퀴).
 *
 * 🔴 계약: 이 값은 **지연**이지 차단이 아니다. 0을 돌려주는 경우(카드 없음·모션 감소)는
 * 게이트를 즉시 통과시켜야 한다 — 회상이 렌더되지 않는 경로에서 팝업이 영원히 안 열리면
 * 여정이 통째로 막힌다(여기가 이 기능의 유일한 치명 실패 모드).
 *
 * - `cardCount === 0`: 회상 대신 점 3개가 뜬다(StudioChatLog) → 기다릴 연출이 없다
 * - `reduced`(prefers-reduced-motion): 순환 없이 정적 썸네일 줄 → 기다려도 변하는 게 없다
 */
export function recallGateHoldMs(opts: {
  cardCount: number;
  reduced: boolean;
  cycleMs?: number;
}): number {
  const { cardCount, reduced, cycleMs = CARD_CYCLE_MS } = opts;
  if (reduced || cardCount <= 0) return 0;
  return Math.min(cardCount, RECALL_GATE_MAX_CARDS) * cycleMs;
}
