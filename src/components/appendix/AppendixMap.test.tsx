import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { AppendixMap } from './AppendixMap';
import { APPENDIX_SLOTS } from '@/lib/appendix/appendixJourney';

afterEach(() => cleanup());

const P = (o = {}) => ({ slots: APPENDIX_SLOTS, solvedSlots: [1], hasPaid: false, ...o });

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
  const { container } = render(<AppendixMap slots={APPENDIX_SLOTS} solvedSlots={[]} hasPaid={false} />);
  expect([...container.querySelectorAll('[class*="animate-pulse"]')]).toHaveLength(0);
});

/**
 * 🔴 **잠긴 문도 그 장으로 간다**(편집장 지시 2026-08-14 — 결제 시트를 여는 갈래 폐기).
 *    도착지가 곧 판매대(`AppendixLockedCard`)라 데려다주는 편이 짧고 정직하다.
 *    읽기 위치 바·무대 레일이 같은 규칙으로 바뀌었고 이 지도가 마지막 예외였다.
 */
test('잠긴 문을 누르면 그 장으로 간다 — 결제 시트를 덮지 않는다', () => {
  const onSlotSelect = vi.fn();
  const { container } = render(<AppendixMap {...P({ onSlotSelect })} />);
  fireEvent.click(container.querySelector('[data-locked="true"]')!);
  expect(onSlotSelect).toHaveBeenCalledTimes(1);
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

test('잠긴 문은 서 있는 장이 아니면 언제나 이동이다 — 무료·유료 같은 규칙', () => {
  const onSlotSelect = vi.fn();
  const { container } = render(
    <AppendixMap {...P({ onSlotSelect, currentSlot: 1 })} />,
  );
  fireEvent.click(container.querySelector('[data-locked="true"]')!);
  expect(onSlotSelect).toHaveBeenCalledTimes(1);
});

test('열린 문도 같은 손잡이로 간다 — 잠금 여부가 이동을 가르지 않는다', () => {
  const onSlotSelect = vi.fn();
  const { container } = render(<AppendixMap {...P({ onSlotSelect })} />);
  fireEvent.click(container.querySelector('[data-locked="false"]')!);
  expect(onSlotSelect).toHaveBeenCalledTimes(1);
});
