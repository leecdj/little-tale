import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { PieceTracker } from './PieceTracker';
import { FINALE_TOKEN, TOTAL_PIECES, pieceColor } from '@/lib/rewardPieces';

afterEach(() => cleanup());

/**
 * 🔴 **이 파일이 없어서 사고가 났다**(2026-08-05 · reviewer 지적으로 신설).
 *
 * 조각 색 순서를 무지개로 바꿨을 때, gem은 `pieceColor`를 따라 하늘색이 됐는데 그 gem을
 * 감싸는 **완성 배지 테두리와 발광만 `--gold`로 하드코딩**돼 남아 한 컴포넌트 안에서 색이
 * 어긋났다. 이 컴포넌트에는 테스트가 하나도 없었고, 그때의 브라우저 검증은 부록 범위였다
 * — 자동도 수동도 못 잡는 사각지대였다. 여기서 "완성 = 마지막 조각 색"을 못박는다.
 */
const style = (el: Element | null | undefined) => el?.getAttribute('style') ?? '';

test('완성 전에는 완성 색이 안 쓰인다 — 아직 끝나지 않았다', () => {
  const { container } = render(<PieceTracker completed={TOTAL_PIECES - 1} />);
  expect(container.innerHTML).not.toContain(`var(${FINALE_TOKEN}) / 0.55`);
  expect(container.innerHTML).not.toContain(`var(${FINALE_TOKEN}) / 0.6`);
});

test('다 채우면 완성 배지·발광이 **마지막 조각 색**을 쓴다 — 색 이름을 박으면 순서가 바뀔 때 어긋난다', () => {
  const { container } = render(<PieceTracker completed={TOTAL_PIECES} />);
  const html = container.innerHTML;
  expect(html).toContain(`var(${FINALE_TOKEN}) / 0.55`); // 배지 테두리
  expect(html).toContain(`var(${FINALE_TOKEN}) / 0.6`);  // 발광
});

test('완성 색과 마지막 gem 색이 같은 토큰이다 — 둘이 갈리면 한 화면에 두 색이 뜬다', () => {
  const { container } = render(<PieceTracker completed={TOTAL_PIECES} />);
  const lastGem = container.querySelectorAll('svg path')[(TOTAL_PIECES - 1) * 2];
  expect(lastGem?.getAttribute('fill')).toBe(pieceColor(TOTAL_PIECES - 1));
  expect(pieceColor(TOTAL_PIECES - 1)).toBe(`hsl(var(${FINALE_TOKEN}))`);
});

test('채운 만큼만 조각이 찬다 — 진행 표시가 거짓이면 아이가 속는다', () => {
  const { container } = render(<PieceTracker completed={2} />);
  const bar = container.querySelector('[role="progressbar"]');
  expect(bar?.getAttribute('aria-valuenow')).toBe('2');
  expect(bar?.getAttribute('aria-valuemax')).toBe(String(TOTAL_PIECES));
});

test('범위 밖 값은 클램프된다 — 복원 경로에서 이상한 수가 와도 안 깨진다', () => {
  const { container } = render(<PieceTracker completed={99} />);
  expect(container.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe(String(TOTAL_PIECES));
  cleanup();
  const neg = render(<PieceTracker completed={-3} />);
  expect(neg.container.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('0');
  expect(style(neg.container.querySelector('[role="progressbar"]'))).not.toContain('drop-shadow(0 0 12px');
});
