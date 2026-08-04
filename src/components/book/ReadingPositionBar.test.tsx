import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ReadingPositionBar } from './ReadingPositionBar';

afterEach(() => cleanup());

/**
 * ⚠️ jsdom은 레이아웃을 계산하지 않아 getBoundingClientRect가 전부 0을 준다.
 *    폭이 0이면 탭 → 페이지 계산이 성립하지 않으므로 트랙 rect를 직접 심는다.
 *    (실제 브라우저에선 필요 없다 — jsdom 한계를 메우는 것이지 로직 우회가 아니다.)
 */
function stubRect(container: HTMLElement, testid: string, width = 200, left = 0) {
  const track = container.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
  if (!track) throw new Error(`${testid}를 찾지 못했다 — 구조가 바뀌었다`);
  track.getBoundingClientRect = () =>
    ({
      width, left, right: left + width, top: 0, bottom: 12, height: 12, x: left, y: 0,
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

/** 부록 트랙까지 켜는 표준 props — 본문 20 + 부록 5, 부록은 21쪽부터. */
function withAppendix(overrides: Record<string, unknown> = {}) {
  return baseProps({ appendixCount: 5, appendixEntry: 21, ...overrides });
}

const sliders = (c: HTMLElement) => Array.from(c.querySelectorAll('[role="slider"]'));

/* ── 본문 트랙 ───────────────────────────────────────────── */

test('본문 슬라이더가 현재 페이지를 접근성 속성으로 노출한다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps()} />);
  const slider = sliders(container)[0];
  expect(slider.getAttribute('aria-valuenow')).toBe('2');
  expect(slider.getAttribute('aria-valuemin')).toBe('0');
  expect(slider.getAttribute('aria-valuemax')).toBe('20');
});

test('본문 aria-valuemax는 부록이 붙어도 본문 장수 그대로다 — 트랙이 다르다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix()} />);
  expect(sliders(container)[0].getAttribute('aria-valuemax')).toBe('20');
});

test('결제자가 본문 트랙 오른쪽을 탭하면 그 위치의 페이지로 점프한다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const track = stubRect(container, 'reading-bar-track', 210); // 슬롯 폭 = 210/21 = 10px
  fireEvent.pointerDown(track, { clientX: 65 }); // 65/210 → 슬롯 6 = 6쪽
  expect(onJump).toHaveBeenCalledWith(6);
});

test('미결제가 잠긴 본문을 탭하면 CTA 게이트 페이지로 보낸다 (본문 깊숙이 X)', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump, hasPaid: false })} />);
  const track = stubRect(container, 'reading-bar-track', 210);
  fireEvent.pointerDown(track, { clientX: 185 }); // 18쪽 근처 = 잠김
  expect(onJump).toHaveBeenCalledWith(5); // freePreviewPages + 1
});

test('키보드 →로 다음 페이지, ←로 이전 페이지', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  fireEvent.keyDown(sliders(container)[0], { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(3);
  fireEvent.keyDown(sliders(container)[0], { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(1);
});

test('표지(0)에서 ←, 마지막에서 →를 눌러도 범위를 넘지 않는다', () => {
  const a = vi.fn();
  const { container: c1 } = render(<ReadingPositionBar {...baseProps({ onJump: a, currentPage: 0 })} />);
  fireEvent.keyDown(sliders(c1)[0], { key: 'ArrowLeft' });
  expect(a).toHaveBeenCalledWith(0);
  const b = vi.fn();
  const { container: c2 } = render(<ReadingPositionBar {...baseProps({ onJump: b, currentPage: 20 })} />);
  fireEvent.keyDown(sliders(c2)[0], { key: 'ArrowRight' });
  expect(b).toHaveBeenCalledWith(20);
});

test('화살표 외의 키는 무시한다 — 점프가 발생하지 않는다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  fireEvent.keyDown(sliders(container)[0], { key: 'Enter' });
  expect(onJump).not.toHaveBeenCalled();
});

test('좌표가 아예 없는 pointerdown이 와도 onJump(NaN)을 내보내지 않는다', () => {
  // NaN은 진짜 포인터 이벤트로는 못 들어온다 — MouseEvent가 webidl 단계에서 거부한다.
  // 들어오는 경로는 **포인터 이벤트가 아닌 것**이 pointerdown으로 올라올 때다.
  // 그 값이 흘러나가면 flipbook이 엉뚱한 곳으로 간다.
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...baseProps({ onJump })} />);
  const track = stubRect(container, 'reading-bar-track', 210);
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

/* ── 부록 트랙 ───────────────────────────────────────────── */

test('부록이 0이면 부록 트랙 자체가 없다 — 슬라이더는 하나뿐', () => {
  const { container } = render(<ReadingPositionBar {...baseProps()} />);
  expect(container.querySelector('[data-testid="appendix-bar-track"]')).toBeNull();
  expect(sliders(container)).toHaveLength(1);
});

test('음성 대조 — 부록이 5면 트랙이 생기고 슬라이더가 둘이 된다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix()} />);
  expect(container.querySelector('[data-testid="appendix-bar-track"]')).not.toBeNull();
  expect(sliders(container)).toHaveLength(2);
});

test('appendixEntry가 없으면 부록 장수가 있어도 트랙을 그리지 않는다 — 갈 곳을 모른다', () => {
  const { container } = render(<ReadingPositionBar {...baseProps({ appendixCount: 5 })} />);
  expect(container.querySelector('[data-testid="appendix-bar-track"]')).toBeNull();
});

test('🔴 미결제라도 부록 무료 구간이 그려진다 — 옛 구조는 여기를 통째로 잠갔다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix({ hasPaid: false })} />);
  const open = container.querySelector<HTMLElement>('[data-testid="appendix-open-zone"]')!;
  const lock = container.querySelector<HTMLElement>('[data-testid="appendix-lock-zone"]')!;
  // 무료 1/5 → 열린 구간이 20%에서 끝나고 거기서 잠금이 시작된다
  expect(open.style.width).toBe('20%');
  expect(lock.style.left).toBe('20%');
});

test('결제자에겐 부록 잠금 구간이 없다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix({ hasPaid: true })} />);
  expect(container.querySelector('[data-testid="appendix-lock-zone"]')).toBeNull();
  expect(container.querySelector<HTMLElement>('[data-testid="appendix-open-zone"]')!.style.width).toBe('100%');
});

test('미결제가 부록 **무료 슬롯**을 탭하면 부록 첫 장으로 간다 — 티저 도달 경로', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...withAppendix({ onJump, hasPaid: false })} />);
  const track = stubRect(container, 'appendix-bar-track', 100); // 슬롯 폭 20px
  fireEvent.pointerDown(track, { clientX: 10 }); // 슬롯 1
  expect(onJump).toHaveBeenCalledWith(21);
});

test('미결제가 **잠긴** 부록 슬롯을 탭하면 이동하지 않고 CTA를 부른다 (결정 A-1)', () => {
  const onJump = vi.fn();
  const onLockedAppendix = vi.fn();
  const { container } = render(
    <ReadingPositionBar {...withAppendix({ onJump, onLockedAppendix, hasPaid: false })} />,
  );
  const track = stubRect(container, 'appendix-bar-track', 100);
  fireEvent.pointerDown(track, { clientX: 70 }); // 슬롯 4 = 잠김
  expect(onLockedAppendix).toHaveBeenCalledTimes(1);
  expect(onJump).not.toHaveBeenCalled();
});

test('CTA 핸들러가 없으면 잠긴 슬롯 탭은 무료 슬롯으로 모인다 — 잠긴 곳으로 안 보낸다', () => {
  const onJump = vi.fn();
  const { container } = render(<ReadingPositionBar {...withAppendix({ onJump, hasPaid: false })} />);
  const track = stubRect(container, 'appendix-bar-track', 100);
  fireEvent.pointerDown(track, { clientX: 90 }); // 슬롯 5 = 잠김
  expect(onJump).toHaveBeenCalledWith(21);
});

test('결제자는 부록 안쪽 슬롯으로 그대로 간다 — 음성 대조', () => {
  const onJump = vi.fn();
  const onLockedAppendix = vi.fn();
  const { container } = render(
    <ReadingPositionBar {...withAppendix({ onJump, onLockedAppendix, hasPaid: true })} />,
  );
  const track = stubRect(container, 'appendix-bar-track', 100);
  fireEvent.pointerDown(track, { clientX: 70 }); // 슬롯 4
  expect(onJump).toHaveBeenCalledWith(24);
  expect(onLockedAppendix).not.toHaveBeenCalled();
});

test('부록에 들어가 있으면 본문 핸들은 마지막 장에 머문다 — 어디까지 읽었나가 안 지워진다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix({ currentPage: 23 })} />);
  const [story, apx] = sliders(container);
  expect(story.getAttribute('aria-valuenow')).toBe('20');
  expect(apx.getAttribute('aria-valuenow')).toBe('3'); // 23 - 21 + 1
});

test('부록 밖이면 부록 슬라이더는 "아직 안 열어봤어요"로 읽힌다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix({ currentPage: 2 })} />);
  expect(sliders(container)[1].getAttribute('aria-valuetext')).toContain('아직');
});

test('부록 트랙 키보드 →는 다음 슬롯으로 간다 (결제자)', () => {
  const onJump = vi.fn();
  const { container } = render(
    <ReadingPositionBar {...withAppendix({ onJump, currentPage: 22, hasPaid: true })} />,
  );
  fireEvent.keyDown(sliders(container)[1], { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(23); // 슬롯 2 → 3
});

test('부록 이름표는 바뀔 수 있다 — 카피가 코드에 박혀 있지 않다', () => {
  const { container } = render(<ReadingPositionBar {...withAppendix({ appendixLabel: '놀이터' })} />);
  expect(container.textContent).toContain('놀이터');
});
