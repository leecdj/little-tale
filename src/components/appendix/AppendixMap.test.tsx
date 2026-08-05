import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { AppendixMap } from './AppendixMap';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';

afterEach(() => cleanup());

const P = (o = {}) => ({ slots: APPENDIX_SLOTS, solvedSlots: [1], hasPaid: false, onPayClick: vi.fn(), ...o });

test('문을 전부 보여준다 — 무엇이 남았는지가 정보다', () => {
  const { container } = render(<AppendixMap {...P()} />);
  expect(container.querySelectorAll('[data-testid="map-door"]')).toHaveLength(APPENDIX_SLOTS.length);
});

test('무료 유저에게 슬롯 1은 열림, 나머지는 잠김으로 표시된다', () => {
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

test('맥동하는 문이 하나도 없다 — 로드맵은 저 혼자 깜빡이지 않는다(2026-08-06)', () => {
  const { container } = render(<AppendixMap slots={APPENDIX_SLOTS} solvedSlots={[]} hasPaid={false} onPayClick={() => {}} />);
  expect([...container.querySelectorAll('[class*="animate-pulse"]')]).toHaveLength(0);
});

test('잠긴 문은 첫 탭에 CTA를 연다 — 안 눌리는 버튼을 두 번 두지 않는다', () => {
  const onPayClick = vi.fn();
  const { container } = render(<AppendixMap {...P({ onPayClick })} />);
  const locked = container.querySelector('[data-locked="true"]')!;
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

// ── 로드맵 계약(편집장 2026-08-06 "진짜 로드맵처럼 다 이어져야 한다") ──
test('문이 길로 이어진다 — 연결선은 문보다 하나 적고, 끝낸 문 뒤의 길에만 불이 켜진다', () => {
  const { container } = render(<AppendixMap {...P({ solvedSlots: [1] })} />);
  const links = [...container.querySelectorAll('[data-testid="map-link"]')];
  expect(links).toHaveLength(APPENDIX_SLOTS.length - 1);
  expect(links[0].getAttribute('data-lit')).toBe('true');
  for (const l of links.slice(1)) expect(l.getAttribute('data-lit')).toBe('false');
});

test('열린 문을 누르면 그 장으로 간다 — 로드맵은 목차가 아니라 이동 수단이다', () => {
  const onSlotSelect = vi.fn();
  const { container } = render(
    <AppendixMap {...P({ hasPaid: true, onSlotSelect, currentSlot: 1 })} />,
  );
  fireEvent.click(container.querySelectorAll('[data-testid="map-door"]')[2]);
  expect(onSlotSelect).toHaveBeenCalledWith(3);
});

test('지금 서 있는 장의 문은 눌리지 않는다 — 아무 일 없는 버튼을 만들지 않는다', () => {
  const onSlotSelect = vi.fn();
  const { container } = render(
    <AppendixMap {...P({ hasPaid: true, onSlotSelect, currentSlot: 1 })} />,
  );
  fireEvent.click(container.querySelectorAll('[data-testid="map-door"]')[0]);
  expect(onSlotSelect).not.toHaveBeenCalled();
});

test('잠긴 문은 이동이 아니라 CTA다 — onSlotSelect가 있어도 결제 안내가 우선한다', () => {
  const onSlotSelect = vi.fn();
  const onPayClick = vi.fn();
  const { container } = render(
    <AppendixMap {...P({ onPayClick, onSlotSelect, currentSlot: 1 })} />,
  );
  fireEvent.click(container.querySelector('[data-locked="true"]')!);
  expect(onPayClick).toHaveBeenCalledTimes(1);
  expect(onSlotSelect).not.toHaveBeenCalled();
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
