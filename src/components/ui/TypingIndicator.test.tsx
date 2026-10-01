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

/* ════════════════════════════════════════════════════════════════════════════
 * [살아 있는 무대] 띠 안에서는 **찢은 종이** — 편집장 2026-10-01 (실기기 스크린샷)
 *
 * 🔴 위 네 테스트가 지키던 계약(「…」과 버블은 같은 면이다)이 **띠에서 다시 깨졌다.**
 *    띠의 말풍선은 종이가 됐는데 「…」만 옛 유리+아바타로 남아서다 — 원인도 그때와 똑같은
 *    **prop 미전달**이었다(띠 안에서 그려지는 여섯 중 `TypingIndicator` 만 `banded` 미수신).
 *    그래서 같은 모양의 가드를 «종이» 축에도 세운다.
 * ════════════════════════════════════════════════════════════════════════════ */

import { readFileSync } from 'fs';
import { join } from 'path';

const paperOf = (c: HTMLElement) => c.querySelector('[data-stage-paper]');

test('🔴 paper 면 아바타가 없다 — 밀리 본인이 무대 아래에 선다', () => {
  const { container } = render(<TypingIndicator paper avatarUrl="/x.webp" />);
  expect(container.querySelector('img')).toBeNull();
  expect(container.innerHTML).not.toContain('/x.webp');
});

test('🔴 paper 면 말풍선과 같은 종이 클래스 — 유리는 한 장도 없다', () => {
  const { container } = render(<TypingIndicator paper />);
  const el = paperOf(container)!;
  expect(el).toBeTruthy();
  expect(el.className).toContain('stage-paper');
  expect(el.className).toContain('stage-paper-torn');
  expect(container.querySelectorAll('.material-thick-milli').length).toBe(0);
});

test('🔴 종이 여백이 ChatBubble 의 paper 분기와 한 글자도 다르지 않다', () => {
  /* 다르면 「…」→첫 줄로 넘어갈 때 종이가 한 번 들썩인다 — 위 네 테스트와 같은 병이다. */
  const pad = /px-\[19px\] pt-\[14px\] pb-\[22px\]/;
  const base = join(process.cwd(), 'src', 'components');
  expect(readFileSync(join(base, 'ui', 'TypingIndicator.tsx'), 'utf8')).toMatch(pad);
  expect(readFileSync(join(base, 'ChatBubble.tsx'), 'utf8')).toMatch(pad);
});

test('점 셋이 글자 한 줄 높이를 차지한다 — 「…」→첫 줄에서 종이가 안 들썩이게', () => {
  const { container } = render(<TypingIndicator paper />);
  const dots = container.querySelector('[aria-label="입력 중"]')!;
  expect(dots.children).toHaveLength(3);
  expect(dots.className).toContain('h-[29px]');
});

test('🔴 paper 가 아니면 종전 모습 그대로 — flag OFF 경로 불변(절대룰 #6)', () => {
  const { container } = render(<TypingIndicator avatarUrl="/x.webp" onStage />);
  expect(paperOf(container)).toBeNull();
  expect(container.innerHTML).toContain('material-thick-milli');
});

// 근본 원인 가드(위 두 개의 «종이» 판) — 컴포넌트가 옳아도 안 넘기면 화면은 그대로 깨진다.
test('🔴 StudioChatLog 가 `paper={banded}` 를 **두 호출부 모두** 넘긴다', () => {
  const src = readFileSync(
    join(process.cwd(), 'src', 'components', 'studio', 'StudioChatLog.tsx'),
    'utf8',
  );
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const sites = code.match(/<TypingIndicator[^/]*\/>/g) ?? [];
  expect(sites.length).toBeGreaterThanOrEqual(2);
  for (const s of sites) expect(s).toContain('paper={banded}');
});
