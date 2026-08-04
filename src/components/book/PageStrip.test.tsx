import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { PageStrip } from './PageStrip';

afterEach(() => cleanup());

/**
 * ⚠️ jsdom엔 scrollIntoView가 없다 — 있는 척만 시킨다. 이 컴포넌트의 계약은 "어느 칸을
 *    가운데로 데려오나"가 아니라 "어느 칸을 탭하면 어디로 가나"라, 스크롤은 관심사가 아니다.
 */
Element.prototype.scrollIntoView = vi.fn();

const PAGES = Array.from({ length: 20 }, (_, i) => ({
  number: i + 1,
  imageUrl: i < 4 ? `https://img/${i + 1}.webp` : undefined,
}));

function props(overrides: Record<string, unknown> = {}) {
  return {
    currentPage: 2,
    storyPageCount: 20,
    freePreviewPages: 4,
    hasPaid: false,
    pages: PAGES,
    coverImageUrl: 'https://img/cover.webp',
    appendixCount: 5,
    appendixEntry: 21,
    freeAppendixSlots: 1,
    onJump: vi.fn(),
    ...overrides,
  };
}

const tabs = (c: HTMLElement) => Array.from(c.querySelectorAll<HTMLElement>('[role="tab"]'));
const byLabel = (c: HTMLElement, label: string) => {
  const el = c.querySelector<HTMLElement>(`[aria-label="${label}"]`);
  if (!el) throw new Error(`"${label}" 칸을 못 찾았다 — 구조가 바뀌었다`);
  return el;
};

/* ── 칸 구성 ─────────────────────────────────────────────── */

test('미결제는 8칸으로 접힌다 — 자물쇠 벽 대신 접힌 칸 하나', () => {
  const { container } = render(<PageStrip {...props()} />);
  expect(tabs(container)).toHaveLength(8);
});

test('결제자는 26칸이 전부 펼쳐진다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true })} />);
  expect(tabs(container)).toHaveLength(26);
});

test('접힌 잠금 칸이 남은 장수를 라벨로 말한다 — 안내 텍스트 줄의 대체물', () => {
  const { container } = render(<PageStrip {...props()} />);
  expect(byLabel(container, '잠긴 16장 — 열어보기')).toBeTruthy();
  expect(byLabel(container, '잠긴 낱말놀이 4개')).toBeTruthy();
});

/* ── 이동 ───────────────────────────────────────────────── */

test('열린 쪽을 탭하면 그 쪽으로 간다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '3쪽'));
  expect(onJump).toHaveBeenCalledWith(3);
});

test('표지 칸은 0쪽으로 간다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '표지'));
  expect(onJump).toHaveBeenCalledWith(0);
});

test('접힌 잠금 칸은 본문 깊숙이가 아니라 CTA 게이트 쪽으로 보낸다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '잠긴 16장 — 열어보기'));
  expect(onJump).toHaveBeenCalledWith(5);
});

test('무료 낱말놀이 칸은 실제로 부록 첫 쪽으로 이동한다 — 잠금 밖이다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump })} />);
  fireEvent.click(byLabel(container, '낱말놀이 1번째'));
  expect(onJump).toHaveBeenCalledWith(21);
});

test('잠긴 낱말놀이 칸은 이동하지 않고 안내를 연다 (결정 A-1)', () => {
  const onJump = vi.fn();
  const onLockedAppendix = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, onLockedAppendix })} />);
  fireEvent.click(byLabel(container, '잠긴 낱말놀이 4개'));
  expect(onLockedAppendix).toHaveBeenCalledTimes(1);
  expect(onJump).not.toHaveBeenCalled();
});

test('onLockedAppendix가 없어도 잠긴 칸 탭이 이동을 일으키지 않는다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, onLockedAppendix: undefined })} />);
  fireEvent.click(byLabel(container, '잠긴 낱말놀이 4개'));
  expect(onJump).not.toHaveBeenCalled();
});

/* ── 현재 칸 · 키보드 ────────────────────────────────────── */

test('현재 칸만 탭 정지점이다 — 26칸이 키보드를 막지 않는다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true, currentPage: 7 })} />);
  const focusable = tabs(container).filter((t) => t.getAttribute('tabindex') === '0');
  expect(focusable).toHaveLength(1);
  expect(focusable[0].getAttribute('aria-label')).toBe('7쪽');
  expect(focusable[0].getAttribute('aria-selected')).toBe('true');
});

test('미결제가 CTA 게이트 쪽에 서면 접힌 잠금 칸이 현재 칸이 된다', () => {
  const { container } = render(<PageStrip {...props({ currentPage: 5 })} />);
  expect(byLabel(container, '잠긴 16장 — 열어보기').getAttribute('aria-selected')).toBe('true');
});

test('→ 키가 다음 칸으로 이동시킨다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, hasPaid: true, currentPage: 7 })} />);
  fireEvent.keyDown(container.querySelector('[role="tablist"]')!, { key: 'ArrowRight' });
  expect(onJump).toHaveBeenCalledWith(8);
});

test('← 키가 이전 칸으로 이동시킨다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, hasPaid: true, currentPage: 7 })} />);
  fireEvent.keyDown(container.querySelector('[role="tablist"]')!, { key: 'ArrowLeft' });
  expect(onJump).toHaveBeenCalledWith(6);
});

test('양 끝에서 화살표는 아무 일도 하지 않는다 — 목록 밖으로 안 샌다', () => {
  const onJump = vi.fn();
  const { container } = render(<PageStrip {...props({ onJump, currentPage: 0 })} />);
  fireEvent.keyDown(container.querySelector('[role="tablist"]')!, { key: 'ArrowLeft' });
  expect(onJump).not.toHaveBeenCalled();
});

/* ── 칸의 얼굴 ───────────────────────────────────────────── */

test('그려진 쪽은 그림을, 아직 안 그려진 쪽은 빈 칸을 보여준다 — 이게 삽화 진행 표시다', () => {
  const { container } = render(<PageStrip {...props({ hasPaid: true })} />);
  // 무료 4장 + 표지 = 그림 5개. 나머지 16쪽은 빈 칸.
  expect(container.querySelectorAll('img')).toHaveLength(5);
});

test('부록이 없으면 낱말놀이 칸 자체가 안 생긴다', () => {
  const { container } = render(<PageStrip {...props({ appendixCount: 0, appendixEntry: undefined })} />);
  expect(container.querySelector('[aria-label^="낱말놀이"]')).toBeNull();
  expect(container.querySelector('[aria-label^="잠긴 낱말놀이"]')).toBeNull();
});

test('본문 15장으로 바뀌어도 같은 컴포넌트가 성립한다 — 상수 결합 0', () => {
  const { container } = render(
    <PageStrip {...props({ storyPageCount: 15, freePreviewPages: 3, appendixEntry: 16 })} />,
  );
  expect(byLabel(container, '잠긴 12장 — 열어보기')).toBeTruthy();
  expect(tabs(container)).toHaveLength(7); // 표지 + 3 + 접힌본문 + 부록1 + 접힌부록
});
