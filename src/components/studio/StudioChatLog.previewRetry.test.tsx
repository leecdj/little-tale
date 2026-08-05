import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { StudioChatLog } from './StudioChatLog';
import type { Message } from '@/pages/StoryStudio';
import { createRef } from 'react';

/**
 * [ADR-0037] 티저 뒤 배달이 끝내 실패했을 때의 **탈출구**가 실제로 그려지는가.
 *
 * ## 왜 렌더 테스트인가
 * 진행 버튼("계속 이야기하기")은 두 가지 일을 하고 있었다 — 다음 질문으로 가기, 그리고
 * **실패하면 그 자리에 남아 다시 누르게 하기**(옛 `onContinue`는 flush 성공 시에만 버튼을
 * 감췄다). 자동 진행으로 바꾸며 첫 번째 일만 옮기고 두 번째를 빠뜨린 것을 검수가 잡았다.
 *
 * 이 제품엔 입력창이 없다(D2 — 선택 카드가 유일한 진행 수단). 그래서 이 버블에 버튼이
 * 안 뜨면 그 자리는 **부모의 새로고침 말고는 나갈 길이 없는 막다른 골목**이다. 소스 정규식은
 * "분기가 있다"까지만 보고 "버튼이 실제로 그려지고 눌린다"는 못 본다 — 그래서 렌더로 고정한다.
 */

afterEach(cleanup);

const RETRY_BTN = /응, 다시!/;

function props(messages: Message[], over: Record<string, unknown> = {}) {
  return {
    messages,
    sayBubbles: [],
    revealedBubbleCount: 0,
    character: undefined,
    isLoading: false,
    messagesEndRef: createRef<HTMLDivElement>(),
    containerRef: createRef<HTMLDivElement>(),
    ...over,
  } as Parameters<typeof StudioChatLog>[0];
}

const noticeMsg: Message = {
  id: 'preview-advance-retry-1',
  text: '앗, 잠깐 멈췄네. 다시 해볼까?',
  isAI: true,
  block: 'retry-notice',
  retryAction: 'preview-advance',
};

test('배달 실패 안내에 재시도 버튼이 그려지고, 누르면 핸들러가 불린다', () => {
  const onRetryPreviewAdvance = vi.fn();
  render(<StudioChatLog {...props([noticeMsg], { onRetryPreviewAdvance })} />);

  const btn = screen.getByRole('button', { name: RETRY_BTN });
  fireEvent.click(btn);
  expect(onRetryPreviewAdvance).toHaveBeenCalledTimes(1);
});

test('핸들러가 없으면 버튼을 그리지 않는다 — 눌러도 아무 일 없는 버튼 금지', () => {
  render(<StudioChatLog {...props([noticeMsg])} />);
  expect(screen.queryByRole('button', { name: RETRY_BTN })).toBeNull();
});

test('두 재시도가 서로의 버튼을 훔치지 않는다 — Q1 실패는 Q1 핸들러로', () => {
  // 핸들러 선택을 `retryAction`으로 분기하도록 바꿨으므로, 한쪽만 넘겼을 때 다른 쪽
  // 버블이 그 버튼을 주워가면 아이가 엉뚱한 재시도를 부른다.
  const onRetryFirstQuestion = vi.fn();
  const onRetryPreviewAdvance = vi.fn();
  const q1Msg: Message = {
    id: 'ai-q1-retry-1',
    text: '앗, 잠깐 멈췄네. 다시 해볼까?',
    isAI: true,
    block: 'retry-notice',
    retryAction: 'first-question',
  };
  render(
    <StudioChatLog {...props([q1Msg], { onRetryFirstQuestion, onRetryPreviewAdvance })} />,
  );
  fireEvent.click(screen.getByRole('button', { name: RETRY_BTN }));
  expect(onRetryFirstQuestion).toHaveBeenCalledTimes(1);
  expect(onRetryPreviewAdvance).not.toHaveBeenCalled();
});

test('done 카드에는 진행 버튼이 없다 — ADR-0037의 본문', () => {
  const doneCard: Message = {
    id: 'preview-offer-1',
    text: '',
    isAI: true,
    block: 'preview-offer',
    previewPhase: 'done',
    previewImageUrl: '/assets/sample.webp',
    previewStoryText: '루비는 숲길 끝에서 반짝이는 무언가를 보았어요.',
  };
  render(<StudioChatLog {...props([doneCard])} />);
  expect(screen.getByText(/루비는 숲길 끝에서/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /계속 이야기하기/ })).toBeNull();
});
