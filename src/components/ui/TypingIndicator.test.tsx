import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { createRef } from 'react';
import { TypingIndicator } from './TypingIndicator';
import { StudioChatLog } from '@/components/studio/StudioChatLog';

/**
 * "…" 말풍선은 AI 말풍선과 **같은 면**이어야 한다 (2026-08-01 CEO).
 *
 * ## 왜 이 테스트가 존재하는가
 * 무대 모드에서 AI 버블만 유리(material-thick)였고 이 인디케이터는 불투명 `bg-card`였다.
 * 같은 화자의 같은 면인데 "…" → 첫 버블로 넘어가는 순간 배경 재질이 바뀌어 보였다.
 * 라운드도 12/6이라 버블(18/5)과 달랐다.
 *
 * 고정하는 건 클래스 문자열이 아니라 **두 규칙이 하나라는 것** — 무대면 유리, 아니면 카드,
 * 그리고 그 판정을 StudioChatLog가 실제로 넘겨준다(옛 결함의 근본 원인 = prop 미전달).
 */
const dotsPill = () => screen.getByLabelText('입력 중').parentElement!;

function logProps(over: Partial<Parameters<typeof StudioChatLog>[0]> = {}) {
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

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

test('무대에서는 "…"도 AI 버블과 같은 유리(material-thick + 흰 테두리 + 18/5 라운드)', () => {
  render(<TypingIndicator onStage />);
  const cls = dotsPill().className;
  expect(cls).toContain('material-thick');
  expect(cls).toContain('border-white/60');
  expect(cls).toContain('rounded-[18px_18px_18px_5px]');
  expect(cls).not.toContain('bg-card');
});

test('무대가 아니면 기존 카드 면 — 라운드만 버블과 통일', () => {
  render(<TypingIndicator />);
  const cls = dotsPill().className;
  expect(cls).toContain('bg-card');
  expect(cls).not.toContain('material-thick');
  expect(cls).toContain('rounded-[18px_18px_18px_5px]');
});

// 근본 원인 가드: 컴포넌트가 옳아도 StudioChatLog가 안 넘기면 화면은 그대로 깨진다.
test('🔴 StudioChatLog가 하단 인디케이터에 onStage를 넘긴다', () => {
  render(<StudioChatLog {...logProps({ onStage: true })} />);
  expect(dotsPill().className).toContain('material-thick');
});

test('🔴 StudioChatLog가 버블 대기 인디케이터에도 onStage를 넘긴다', () => {
  // ⚠️ 이 경로는 companion 플래그가 켜져야 열린다. .env.local에만 있어 CI엔 없으므로 명시 stub.
  vi.stubEnv('VITE_COMPANION_CHAT', 'on');
  // sayBubbles 시퀀스 진행 중(1/2) → 그룹 안쪽 인디케이터가 뜨는 경로
  render(
    <StudioChatLog
      {...logProps({
        onStage: true,
        isLoading: false,
        messages: [{ id: 'm1', text: '하나 둘', isAI: true, sayBubbles: ['하나', '둘'] }],
        sayBubbles: ['하나', '둘'],
        revealedBubbleCount: 1,
      })}
    />,
  );
  expect(dotsPill().className).toContain('material-thick');
});
