import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { StudioChatLog } from './StudioChatLog';
import type { RecallCard } from '@/lib/summaryRecall';
import { createRef } from 'react';

/**
 * 조각 회상의 **수명** 회귀 가드 (2026-08-01).
 *
 * ## 왜 이 테스트가 존재하는가
 * "회상이 한 바퀴 돌면 제목 팝업을 연다"는 게이트를 붙였는데, 검수에서 **게이트가 기다리는
 * 그 컴포넌트가 먼저 언마운트되는** 구조가 잡혔다: 회상이 `shouldShowChatLoadingIndicator`
 * (= `isLoading && !bubbleRevealActive`) 아래에 있어서, 요약 fetch가 끝나 `isLoading`이
 * false가 되는 순간 사라졌다. 그러면 완료 신호가 영영 안 오고 fail-open 백스톱이 빈 화면
 * ~10초를 채운다 — 고치려던 증상(1초 만에 덮임)보다 나쁜 화면.
 *
 * 소스 정규식 테스트로는 이 **런타임 상호작용**을 잡을 수 없어서(검수 지적) 여기서
 * 실제 렌더 전이로 고정한다. 고정하는 건 문구가 아니라 **누가 회상을 끄는가**이다.
 */
const CARDS: RecallCard[] = [
  { id: 'adventure.goal.0', label: '반짝이는 보물을 찾자!' },
  { id: 'adventure.helper.1', label: '파랑새랑 같이 가자!' },
];

const RECALL_LABEL = '이야기를 정리하는 중';

function baseProps(over: Partial<Parameters<typeof StudioChatLog>[0]> = {}) {
  return {
    messages: [],
    sayBubbles: [],
    revealedBubbleCount: 0,
    isLoading: true,
    messagesEndRef: createRef<HTMLDivElement>(),
    containerRef: createRef<HTMLDivElement>(),
    onPreviewGenerate: () => {},
    onPreviewSkip: () => {},
    onPreviewContinue: () => {},
    ...over,
  } as Parameters<typeof StudioChatLog>[0];
}

afterEach(cleanup);

// ── 핵심 회귀: 요약이 끝나도(isLoading=false) 회상은 살아 있어야 한다 ──────────
test('🔴 isLoading이 false가 돼도 회상은 언마운트되지 않는다 (수명 주인 = finaleRecallActive)', () => {
  const { rerender } = render(<StudioChatLog {...baseProps({ summaryRecallCards: CARDS })} />);
  expect(screen.getByLabelText(RECALL_LABEL)).toBeTruthy();

  // 요약 fetch 완료 = isLoading false. 종전 구현은 여기서 회상이 사라졌다.
  rerender(<StudioChatLog {...baseProps({ summaryRecallCards: CARDS, isLoading: false })} />);
  expect(screen.queryByLabelText(RECALL_LABEL)).toBeTruthy();
});

test('회상을 끄는 건 카드 회수(=finaleRecallActive off)뿐이다', () => {
  const { rerender } = render(
    <StudioChatLog {...baseProps({ summaryRecallCards: CARDS, isLoading: false })} />,
  );
  expect(screen.queryByLabelText(RECALL_LABEL)).toBeTruthy();

  rerender(<StudioChatLog {...baseProps({ summaryRecallCards: undefined, isLoading: false })} />);
  expect(screen.queryByLabelText(RECALL_LABEL)).toBeNull();
});

// ── 기존 순서 보존: 마무리 멘트 낭독 중엔 회상이 아직 안 보인다 ────────────────
// bubbleRevealActive = companion && 마지막 AI 메시지 있음 && sayBubbles 미공개분 존재
// (StudioChatLog:73). companion flag는 테스트 환경에서 OFF라 stub으로 켠다.
vi.mock('@/lib/companionFlag', () => ({ isCompanionChatEnabled: () => true }));

test('버블 낭독 중(bubbleRevealActive)에는 회상이 뜨지 않는다 — 기존 순서 보존', () => {
  render(
    <StudioChatLog
      {...baseProps({
        summaryRecallCards: CARDS,
        messages: [{ text: '마무리 멘트', isAI: true }],
        sayBubbles: ['아직 읽는 중', '두 번째 줄'],
        revealedBubbleCount: 1, // 2개 중 1개만 공개 = reveal 진행 중
      })}
    />,
  );
  expect(screen.queryByLabelText(RECALL_LABEL)).toBeNull();
});

test('낭독이 끝나면(전량 공개) 회상이 나타난다', () => {
  render(
    <StudioChatLog
      {...baseProps({
        summaryRecallCards: CARDS,
        messages: [{ text: '마무리 멘트', isAI: true }],
        sayBubbles: ['다 읽음', '두 번째 줄'],
        revealedBubbleCount: 2, // 전량 공개 = reveal 종료
        isLoading: false, // 요약도 이미 끝난 상태 — 그래도 회상은 떠야 한다
      })}
    />,
  );
  expect(screen.getByLabelText(RECALL_LABEL)).toBeTruthy();
});

// ── 회귀 0 폴백: 카드가 없으면 종전대로 점 3개 ────────────────────────────────
test('카드 0장이면 기존 점 3개(TypingIndicator) 그대로', () => {
  render(<StudioChatLog {...baseProps({ summaryRecallCards: [] })} />);
  expect(screen.queryByLabelText(RECALL_LABEL)).toBeNull();
  expect(screen.getByLabelText('입력 중')).toBeTruthy();
});

// ── 풀스크린이 덮었다 돌아오면 한 바퀴를 **처음부터** ─────────────────────────
// [2026-08-01 CEO 실사용] 홀드가 안 보이는 시간까지 세서 비트가 "1초+3초"로 쪼개졌다.
// 호출부(StoryStudio)는 풀스크린 동안 카드를 회수해 회상을 내린다 — 그때 홀드가
// 리셋되고 복귀 후 온전한 한 바퀴가 도는지를 여기서 고정한다.
test('🔴 카드 회수(풀스크린)로 언마운트되면 홀드가 리셋되고, 복귀 후 한 바퀴를 처음부터 돈다', () => {
  vi.useFakeTimers();
  try {
    const onDone = vi.fn();
    const props = { summaryRecallCards: CARDS, onRecallFirstPassDone: onDone };
    const { rerender } = render(<StudioChatLog {...baseProps(props)} />);
    vi.advanceTimersByTime(4000); // 한 바퀴(5200ms)에 못 미친 채 풀스크린이 덮는다
    expect(onDone).not.toHaveBeenCalled();

    rerender(<StudioChatLog {...baseProps({ ...props, summaryRecallCards: undefined })} />);
    vi.advanceTimersByTime(30_000); // 풀스크린이 오래 떠 있어도 홀드는 안 흘러야 한다
    expect(onDone).not.toHaveBeenCalled();

    rerender(<StudioChatLog {...baseProps(props)} />); // 복귀
    vi.advanceTimersByTime(5199); // 남은 1200ms가 아니라 **전체 5200ms**를 다시 기다린다
    expect(onDone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(onDone).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

// ── 완료 신호: 한 바퀴 뒤 1회만 ───────────────────────────────────────────────
test('회상 한 바퀴(카드수 × 주기) 뒤 onFirstPassDone이 정확히 1회 발화한다', () => {
  vi.useFakeTimers();
  try {
    const onDone = vi.fn();
    render(
      <StudioChatLog {...baseProps({ summaryRecallCards: CARDS, onRecallFirstPassDone: onDone })} />,
    );
    expect(onDone).not.toHaveBeenCalled();
    // 카드 2장 × 2600ms — 상한(3장) 아래라 전량 대기
    vi.advanceTimersByTime(5199);
    expect(onDone).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2);
    expect(onDone).toHaveBeenCalledTimes(1);
    // 계속 돌아도 신호는 1회 (게이트는 멱등이지만 신호는 1회가 계약)
    vi.advanceTimersByTime(20_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});
