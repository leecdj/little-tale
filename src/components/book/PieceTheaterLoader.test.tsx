import { test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, act } from '@testing-library/react';
import { PieceTheaterLoader } from './PieceTheaterLoader';
import { THEATER_CAPTION, type TheaterPiece } from '@/lib/pieceTheater';

/**
 * [조각 극장] 연출 회귀 가드 — CSS 애니메이션 자체는 jsdom이 못 돌린다. 여기서 고정하는 건
 * **애니메이션이 없을 때도 성립해야 하는 것들**, 즉 정지 프레임의 계약이다.
 *
 * ① 아이가 고른 문장(`piece.label`)이 실제로 화면까지 온다. 이 필드는 2026-08-05 전까지
 *    만들어지기만 하고 아무도 안 읽었다(producer만 있고 consumer 0 = orphan). 다시 끊기면
 *    "아이 말이 돌아온다"는 연출이 조용히 죽으므로 소비를 테스트로 못박는다.
 * ② 조각 5장의 정지 좌표가 서로 다르다. 순회는 transform 애니메이션이 만들고 위치를
 *    left/top이 아니라 transform이 쥐고 있어서, 애니메이션이 꺼지는 순간(모션 감소)
 *    5장이 한가운데 겹쳐 쌓일 수 있다 — 인라인 정지 좌표가 그 사고를 막는 유일한 장치다.
 * ③ 편집장 확정 대기 문구는 그대로 남는다(연출을 얹되 문구를 갈아치우지 않았다).
 */
const PIECES: TheaterPiece[] = [
  { id: 'adventure.advance.2', label: '숲길로 더 깊이 들어가기' },
  { id: 'adventure.celebrate.0', label: '친구와 손뼉 마주치기' },
  { id: 'adventure.advance.0', label: '지도를 펼쳐 보기' },
  { id: 'adventure.celebrate.2', label: '노래를 부르며 걷기' },
  { id: 'adventure.advance.3', label: '반짝이는 돌 줍기' },
];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('🔴 [연출①] 아이가 고른 문장이 화면에 뜬다 — label은 orphan이 아니다', () => {
  render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  expect(screen.getByText(PIECES[0].label)).toBeTruthy();
});

test('🔴 [연출①] 문장은 조각을 옮겨 가며 계속 다시 떠오른다 (1장짜리 포함)', () => {
  vi.useFakeTimers();
  const { rerender } = render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  act(() => { vi.advanceTimersByTime(3400); });
  expect(screen.getByText(PIECES[1].label)).toBeTruthy();

  // 조각이 1장이면 바꿀 상대가 없다 — 그래도 사라진 채 굳지 않고 같은 말이 다시 떠야 한다.
  rerender(<PieceTheaterLoader pieces={[PIECES[0]]} theme="adventure" />);
  act(() => { vi.advanceTimersByTime(3400 * 3); });
  expect(screen.getByText(PIECES[0].label)).toBeTruthy();
});

test('🔴 [연출②] 애니메이션이 꺼져도 조각 5장이 서로 다른 자리에 선다', () => {
  const { container } = render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  const tours = container.querySelectorAll<HTMLElement>('.animate-piece-tour');
  expect(tours.length).toBe(PIECES.length);
  const spots = new Set([...tours].map((el) => el.style.transform));
  expect(spots.size).toBe(PIECES.length);
  // 한가운데(변환 없음)에 주저앉은 조각이 없어야 한다
  expect([...spots].every((t) => /translate\(/.test(t))).toBe(true);
});

test('🔴 [연출③] 편집장 확정 대기 문구는 그대로다', () => {
  render(<PieceTheaterLoader pieces={PIECES} theme="adventure" />);
  expect(screen.getByText(THEATER_CAPTION)).toBeTruthy();
});
