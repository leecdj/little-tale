import { test, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { StudioChatLog } from './StudioChatLog';
import type { Message } from '@/pages/StoryStudio';
import type { BuiltInCharacter } from '@/lib/characterModels';
import { createRef } from 'react';

/**
 * [초상 탭-공개] **링은 한 턴에 한 번, 마지막 버블에서만** (2026-08-01 CEO 실사용 관찰).
 *
 * ## 왜 이 테스트가 존재하는가
 * 종전엔 대기 인디케이터(하단 TypingIndicator)에도 `revealable`을 넘겼다. 그 아바타는
 * 다음 AI 버블이 들어설 **바로 그 자리**에 같은 48px 크롬으로 뜬다 — 그래서 화면상으로는
 * "첫 버블에 링이 켜졌다가 → (버블 reveal 시작) 꺼졌다가 → 3번째 버블에서 다시 켜지는"
 * 깜빡임이었다. 어포던스는 "여기를 눌러라"인데, 두 번 옮겨 다니면 어디를 누르라는 건지 없다.
 *
 * 소스 정규식으로는 이 **위치 이동**을 잡을 수 없어서(어느 아바타가 받았는지가 관건)
 * 실제 렌더로 고정한다. 고정하는 건 문구가 아니라 **링을 받는 아바타가 정확히 하나이고,
 * 그게 마지막 버블이라는 것**이다.
 */

const AI_NAME = '밀리';
const REVEAL_BTN = /그림 보기/;

const CHARACTER = {
  id: 'custom',
  name: AI_NAME,
  description: '',
  color: '',
  imageUrl: '/characters/author-face.webp',
} as BuiltInCharacter;

const THREE_BUBBLES = ['첫번째 버블이야', '두번째 버블이야', '세번째 버블이야?'];

const AI_TURN: Message[] = [
  { id: 'm1', text: THREE_BUBBLES.join(' '), isAI: true, sayBubbles: THREE_BUBBLES },
];

function baseProps(over: Partial<Parameters<typeof StudioChatLog>[0]> = {}) {
  return {
    messages: AI_TURN,
    sayBubbles: [],
    revealedBubbleCount: 0,
    character: CHARACTER,
    isLoading: false,
    portraitRevealable: true,
    onPortraitReveal: () => {},
    messagesEndRef: createRef<HTMLDivElement>(),
    containerRef: createRef<HTMLDivElement>(),
    onPreviewGenerate: () => {},
    onPreviewSkip: () => {},
    onPreviewContinue: () => {},
    ...over,
  } as Parameters<typeof StudioChatLog>[0];
}

/**
 * 어포던스는 초상이 **실제로 그려진 뒤에만** 뜬다(AvatarPortrait: status === 'loaded').
 * jsdom은 이미지를 로드하지 않으므로 load를 직접 발화시켜 실앱과 같은 상태를 만든다.
 */
function loadAllPortraits(container: HTMLElement) {
  for (const img of Array.from(container.querySelectorAll('img'))) {
    fireEvent.load(img);
  }
}

/**
 * ⚠️ 이 파일의 **모든** 테스트는 companion 플래그 ON이 전제다 — 편의가 아니라 전제다.
 *
 * 초상 아바타 자체가 companion 경로에만 존재한다(`StudioChatLog.tsx` `aiAvatarUrl = companion
 * ? character?.imageUrl : undefined`). 플래그가 꺼지면 `AvatarPortrait`는 `<img>` 없이 마스코트만
 * 그리고, 링(`offerReveal`은 `status === 'loaded'` 필요)은 **원래부터** 뜰 수 없다. 그래서
 * 플래그 OFF에서는 "링 0개" 단정이 이유 없이 통과한다 — 회귀 가드가 아니라 가짜 GREEN이다.
 *
 * 로컬은 `.env`에 `VITE_COMPANION_CHAT=on`이 있어 vitest(vite env 로딩)가 초록이었고,
 * CI에는 `.env`가 없어 같은 커밋이 빨갰다(2026-08-01 CI run 30688554186). 환경으로 갈리는
 * 테스트는 테스트가 아니므로 파일이 스스로 환경을 못박는다.
 *
 * 🚫 `vi.stubEnv`를 파일 최상단(모듈 스코프)에 한 번만 두는 방식은 **작동하지 않는다**(실측)
 *    — 아래 `afterEach`의 `unstubAllEnvs()`가 첫 테스트 직후 되돌려서 2번째부터 다시 꺼진다.
 */
beforeEach(() => {
  vi.stubEnv('VITE_COMPANION_CHAT', 'on');
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

// ── 핵심 회귀: 생각 중(대기 인디케이터)에는 링이 없다 ──────────────────────────
test('🔴 AI가 생각 중이면 링을 받는 아바타가 하나도 없다 (첫 버블 자리 깜빡임 원인)', () => {
  const { container } = render(<StudioChatLog {...baseProps({ isLoading: true })} />);
  loadAllPortraits(container);

  // 대기 인디케이터는 떠 있어야 한다(로딩 표시 회귀 0)
  expect(screen.getByLabelText('입력 중')).toBeTruthy();
  // 그런데 링(=탭-공개 버튼)은 어디에도 없어야 한다 — 인디케이터에도, 직전 버블에도.
  expect(screen.queryAllByRole('button', { name: REVEAL_BTN })).toHaveLength(0);
});

// ── 턴이 끝나면 링은 마지막 버블 하나에만 ────────────────────────────────────
test('턴이 끝나면 링은 정확히 하나, 마지막(3번째) 버블 아바타에 붙는다', () => {
  const { container } = render(<StudioChatLog {...baseProps()} />);
  loadAllPortraits(container);

  const btns = screen.getAllByRole('button', { name: REVEAL_BTN });
  expect(btns).toHaveLength(1);
  // ChatBubble 루트 = 아바타(버튼) + 본문 컬럼 → 그 안의 텍스트로 몇 번째 버블인지 판정
  const bubbleRoot = btns[0].parentElement;
  expect(bubbleRoot?.textContent).toContain('세번째');
  expect(bubbleRoot?.textContent).not.toContain('첫번째');
});

// ── 순차 reveal 중간(1·2번째 버블)에도 링이 없다 ──────────────────────────────
test('버블 reveal 진행 중(1/3, 2/3)에는 링이 없다 — 신호가 버블을 따라다니지 않는다', () => {
  // 플래그는 beforeEach가 켠다(파일 전역 전제) — reveal 경로(sayBubbles 시퀀서)도 그 아래에 있다.
  for (const revealedBubbleCount of [1, 2]) {
    const { container } = render(
      <StudioChatLog {...baseProps({ sayBubbles: THREE_BUBBLES, revealedBubbleCount })} />,
    );
    loadAllPortraits(container);
    expect(screen.queryAllByRole('button', { name: REVEAL_BTN })).toHaveLength(0);
    cleanup();
  }

  // 3/3 = 시퀀스 완료 → 이때 비로소 하나 뜬다
  const { container } = render(
    <StudioChatLog {...baseProps({ sayBubbles: THREE_BUBBLES, revealedBubbleCount: 3 })} />,
  );
  loadAllPortraits(container);
  expect(screen.getAllByRole('button', { name: REVEAL_BTN })).toHaveLength(1);
});
