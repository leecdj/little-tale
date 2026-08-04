import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { AppendixStage } from './AppendixStage';
import type { WordEntry } from '@/lib/appendix/appendixTypes';
import { markWordSolved, resetAppendixProgress, setActiveWord } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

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

test('지금 찾는 낱말은 무대에서 자리가 빈다 — 소리 없이 "저게 지금 저기 있다"를 말한다', () => {
  setActiveWord('b');
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} linked />);
  const active = container.querySelector('[data-active="true"]')!;
  expect(active.textContent).toBe('둥지');
  expect(active.className).toContain('border-dashed');
  expect(container.querySelectorAll('[data-active="true"]')).toHaveLength(1);
});

test('맞힌 낱말은 색이 찬다 — 무대가 곧 진행 표시다(§4.1)', () => {
  markWordSolved('a'); markWordSolved('c');
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} linked />);
  expect(container.querySelectorAll('[data-solved="true"]')).toHaveLength(2);
});

test('linked가 아니면 버스 상태를 무시한다 — 슬롯 2~5 무대는 활동이 없다', () => {
  setActiveWord('b'); markWordSolved('a');
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={1} />);
  expect(container.querySelector('[data-active="true"]')).toBeNull();
  expect(container.querySelector('[data-solved="true"]')).toBeNull();
});

test('낱말 테두리는 조각 토큰 색이다 — 새 hex 발명 0 (DESIGN.md §0-1)', () => {
  const { container } = render(<AppendixStage words={WORDS} theme="nature" grownUpTo={5} />);
  const first = container.querySelector<HTMLElement>('[data-testid="stage-word"]')!;
  expect(first.style.borderColor).toContain('var(--');
});
