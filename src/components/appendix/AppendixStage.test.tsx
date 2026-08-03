import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { AppendixStage } from './AppendixStage';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '졸졸졸'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

test('낱말 다섯 개가 전부 무대에 놓인다', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} />);
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(5);
});

test('성장 단계가 낱말마다 data 속성으로 드러난다 — 무대가 곧 진행 표시다', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={3} />);
  for (const el of container.querySelectorAll('[data-testid="stage-word"]')) {
    expect(el.getAttribute('data-grown')).toBe('3');
  }
});

test('성장 단계는 1~5로 잘린다 — 범위 밖 값이 와도 깨지지 않는다', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={99} />);
  expect(container.querySelector('[data-testid="stage-word"]')!.getAttribute('data-grown')).toBe('5');
});

test('낱말이 없으면 무대를 그리지 않는다 — 빈 무대는 무엇이 잘못됐는지 안 보여준다', () => {
  const { container } = render(<AppendixStage words={[]} theme="nature" grownUpTo={1} />);
  expect(container.querySelector('[data-testid="appendix-stage"]')).toBeNull();
});

test('테마 배경을 배경 이미지로 쓴다 — 신규 이미지 생성 0(S9)', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} />);
  const stage = container.querySelector<HTMLElement>('[data-testid="appendix-stage-bg"]')!;
  expect(stage.style.backgroundImage).toContain('/assets/scenes/nature.webp');
});

test('낱말 테두리는 조각 토큰 색이다 — 새 hex 발명 0 (DESIGN.md §0-1)', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={5} />);
  const first = container.querySelector<HTMLElement>('[data-testid="stage-word"]')!;
  expect(first.style.borderColor).toContain('var(--');
});
