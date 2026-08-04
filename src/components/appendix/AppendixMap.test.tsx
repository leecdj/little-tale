import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { AppendixMap } from './AppendixMap';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';

afterEach(() => cleanup());

const P = (o = {}) => ({ slots: APPENDIX_SLOTS, solvedSlots: [1], hasPaid: false, onPayClick: vi.fn(), ...o });

test('다섯 문을 전부 보여준다 — 무엇이 남았는지가 정보다', () => {
  const { container } = render(<AppendixMap {...P()} />);
  expect(container.querySelectorAll('[data-testid="map-door"]')).toHaveLength(5);
});

test('무료 유저에게 슬롯 1은 열림, 2~5는 잠김으로 표시된다', () => {
  const { container } = render(<AppendixMap {...P()} />);
  const doors = [...container.querySelectorAll('[data-testid="map-door"]')];
  expect(doors[0].getAttribute('data-locked')).toBe('false');
  for (const d of doors.slice(1)) expect(d.getAttribute('data-locked')).toBe('true');
});

test('잠긴 문에 blur를 쓰지 않는다 — 흐림은 품질이 낮다는 신호다(§7.2 ③)', () => {
  const { container } = render(<AppendixMap {...P()} />);
  for (const d of container.querySelectorAll('[data-locked="true"]')) {
    expect(d.className).not.toMatch(/blur/);
  }
});

test('맥동하는 문은 하나뿐이다 — 넷을 다 움직이면 "한 화면 최대 2개"(§6.2) 위반', () => {
  const { container } = render(<AppendixMap {...P()} />);
  const pulsing = [...container.querySelectorAll('[data-testid="map-door"]')]
    .filter((d) => d.className.includes('animate-pulse'));
  expect(pulsing).toHaveLength(1);
});

test('잠긴 문을 세 번 눌러야 CTA가 뜬다 — 한 번에 결제창을 열지 않는다(§7.2 ⑤)', () => {
  const onPayClick = vi.fn();
  const { container } = render(<AppendixMap {...P({ onPayClick })} />);
  const locked = container.querySelector('[data-locked="true"]')!;
  fireEvent.click(locked);
  fireEvent.click(locked);
  expect(onPayClick).not.toHaveBeenCalled();
  fireEvent.click(locked);
  expect(onPayClick).toHaveBeenCalledTimes(1);
});

test('결제자에겐 잠긴 문이 없다', () => {
  const { container } = render(<AppendixMap {...P({ hasPaid: true })} />);
  expect(container.querySelector('[data-locked="true"]')).toBeNull();
});

test('푼 슬롯이 표시된다 — 무엇을 했는지가 보여야 남은 것이 욕망이 된다', () => {
  const { container } = render(<AppendixMap {...P({ solvedSlots: [1] })} />);
  expect(container.querySelector('[data-testid="map-door"]')!.getAttribute('data-solved')).toBe('true');
});

test('열린 문은 눌러도 CTA를 열지 않는다 — 이미 할 수 있는 것을 팔지 않는다', () => {
  const onPayClick = vi.fn();
  const { container } = render(<AppendixMap {...P({ onPayClick })} />);
  const open = container.querySelector('[data-locked="false"]')!;
  fireEvent.click(open);
  fireEvent.click(open);
  fireEvent.click(open);
  expect(onPayClick).not.toHaveBeenCalled();
});
