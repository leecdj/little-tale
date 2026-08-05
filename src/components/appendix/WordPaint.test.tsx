import { test, expect, afterEach, vi } from 'vitest';

/** jsdom엔 오디오 재생이 없다 — 훅째로 대역(`ListenAndFind.test`와 같은 방식). */
const playSpy = vi.fn();
vi.mock('@/hooks/useAppendixAudio', () => ({
  useAppendixAudio: () => ({ play: (...args: unknown[]) => { playSpy(...args); return Promise.resolve(); } }),
}));
import { render, cleanup, fireEvent } from '@testing-library/react';
import { WordPaint } from './WordPaint';
import { resetAppendixProgress } from '@/lib/appendix/appendixBus';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => { cleanup(); resetAppendixProgress(); playSpy.mockClear(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '시냇물'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

/**
 * ⚠️ jsdom엔 캔버스 2D가 없어 **칠하기 자체는 여기서 못 돈다** — 판정은 `wordPaint.test.ts`
 * (순수 로직)가, 완주 흐름은 브라우저 실측(/_design)이 진다. 여기서는 화면 계약만 잠근다.
 */
test('칠하는 판과 안내가 선다 — 카피에 "손가락"이 없다(컴퓨터에선 마우스다)', () => {
  const { container } = render(<WordPaint words={WORDS} />);
  expect(container.querySelector('[data-testid="paint-canvas"]')).toBeTruthy();
  expect(container.textContent).toContain('칠해서 낱말을 깨워 봐');
  expect(container.textContent).not.toContain('손가락');
});

test('모은 낱말 자리 다섯이 서고, 지금 낱말 자리가 목표로 표시된다', () => {
  const { container } = render(<WordPaint words={WORDS} />);
  const slots = [...container.querySelectorAll('[data-testid="collected-slot"]')];
  expect(slots).toHaveLength(5);
  expect(slots[0].getAttribute('data-target')).toBe('true');
});

test('스피커는 지금 낱말을 읽어준다 — 무엇을 쓰는지 귀가 먼저 안다', () => {
  const { container } = render(<WordPaint words={WORDS} />);
  playSpy.mockClear();
  fireEvent.click(container.querySelector('[data-testid="speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('시냇물');
});

test('펼치지 않은 장은 조용하다 — 자동재생은 active에서만(형제 슬롯과 같은 규율)', () => {
  render(<WordPaint words={WORDS} />);
  expect(playSpy).not.toHaveBeenCalled();
});

test('채점·벌 문구가 없다 — 칠하기엔 오답이 없다(무벌)', () => {
  const { container } = render(<WordPaint words={WORDS} />);
  expect(container.textContent).not.toMatch(/틀렸|오답|실패|점수/);
});

test('낱말이 없으면 아무것도 그리지 않는다', () => {
  const { container } = render(<WordPaint words={[]} />);
  expect(container.querySelector('[data-testid="word-paint"]')).toBeNull();
});
