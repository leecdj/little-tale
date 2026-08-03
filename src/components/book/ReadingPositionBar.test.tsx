import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ReadingPositionBar } from './ReadingPositionBar';

afterEach(() => cleanup());

/**
 * ⚠️ jsdom은 레이아웃을 계산하지 않아 getBoundingClientRect가 전부 0을 준다.
 *    폭이 0이면 탭 → 페이지 계산이 성립하지 않으므로 트랙 rect를 직접 심는다.
 *    (실제 브라우저에선 필요 없다 — jsdom 한계를 메우는 것이지 로직 우회가 아니다.)
 */
function stubTrackRect(container: HTMLElement, width = 200, left = 0) {
  const track = container.querySelector<HTMLElement>('[data-testid="reading-bar-track"]');
  if (!track) throw new Error('트랙을 찾지 못했다 — 구조가 바뀌었다');
  track.getBoundingClientRect = () =>
    ({
      width,
      left,
      right: left + width,
      top: 0,
      bottom: 12,
      height: 12,
      x: left,
      y: 0,
      toJSON: () => ({}),
    }) as DOMRect;
  return track;
}

function baseProps(overrides: Record<string, unknown> = {}) {
  return {
    currentPage: 2,
    storyPageCount: 20,
    freePreviewPages: 4,
    hasPaid: true,
    onJump: vi.fn(),
    ...overrides,
  };
}

test('슬라이더 역할과 현재 페이지를 접근성 속성으로 노출한다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps()} />);
  const slider = container.querySelector('[role="slider"]');
  expect(slider).not.toBeNull();
  expect(slider!.getAttribute('aria-valuenow')).toBe('2');
  expect(slider!.getAttribute('aria-valuemin')).toBe('0');
  expect(slider!.getAttribute('aria-valuemax')).toBe('20');
});

test('결제자가 트랙 오른쪽을 탭하면 그 위치의 페이지로 점프한다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const track = stubTrackRect(container, 210); // 슬롯 폭 = 210/21 = 10px
  fireEvent.pointerDown(track, { clientX: 65 }); // 65/210 → 슬롯 6 = 6쪽
  expect(onJump).toHaveBeenCalledWith(6);
});

test('미결제가 잠긴 위치를 탭하면 CTA 게이트 페이지로 보낸다 (본문 깊숙이 X)', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump, hasPaid: false })} />);
  const track = stubTrackRect(container, 210);
  fireEvent.pointerDown(track, { clientX: 185 }); // 18쪽 근처 = 잠김
  expect(onJump).toHaveBeenCalledWith(5); // freePreviewPages + 1
});

test('부록이 0이면 부록 세그먼트를 그리지 않는다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps()} />);
  expect(container.querySelector('[data-testid="appendix-segment"]')).toBeNull();
});

test('음성 대조 — 부록이 5면 부록 세그먼트를 그린다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps({ appendixCount: 5 })} />);
  expect(container.querySelector('[data-testid="appendix-segment"]')).not.toBeNull();
});

test('부록이 있으면 aria-valuemax가 부록 끝까지 늘어난다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps({ appendixCount: 5 })} />);
  expect(container.querySelector('[role="slider"]')!.getAttribute('aria-valuemax')).toBe('25');
});

test('키보드 →로 다음 페이지, ←로 이전 페이지', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const slider = container.querySelector('[role="slider"]')!;
  fireEvent.keyDown(slider, { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(3);
  fireEvent.keyDown(slider, { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(1);
});

test('표지(0)에서 ←를 눌러도 음수로 안 간다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump, currentPage: 0 })} />);
  fireEvent.keyDown(container.querySelector('[role="slider"]')!, { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(0);
});

test('마지막 페이지에서 →를 눌러도 범위를 넘지 않는다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump, currentPage: 20 })} />);
  fireEvent.keyDown(container.querySelector('[role="slider"]')!, { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(20);
});

test('화살표 외의 키는 무시한다 — 점프가 발생하지 않는다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  fireEvent.keyDown(container.querySelector('[role="slider"]')!, { key: 'Enter' });
  expect(onJump).not.toHaveBeenCalled();
});

test('좌표가 아예 없는 pointerdown이 와도 onJump(NaN)을 내보내지 않는다', () => {
  // NaN은 진짜 포인터 이벤트로는 못 들어온다 — MouseEvent가 webidl 단계에서 거부한다.
  // 들어오는 경로는 **포인터 이벤트가 아닌 것**이 pointerdown으로 올라올 때다
  // (폴리필 전 jsdom이 만들던 맨 Event가 정확히 그랬고, 그때 onJump(NaN)이 나갔다).
  // 그 값이 흘러나가면 flipbook이 엉뚱한 곳으로 간다.
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const track = stubTrackRect(container, 210);
  track.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(onJump).not.toHaveBeenCalled();
});

test('트랙 폭이 0이면(레이아웃 전) 탭해도 죽지 않고 아무 일도 안 한다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const track = container.querySelector<HTMLElement>('[data-testid="reading-bar-track"]')!;
  fireEvent.pointerDown(track, { clientX: 50 }); // jsdom 기본 rect = 폭 0
  expect(onJump).not.toHaveBeenCalled();
});
