import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ListenAndFind } from './ListenAndFind';
import type { ListenQuestion } from '@/lib/appendix/appendixQuestions';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const A = W('a', '시냇물'), B = W('b', '둥지'), C = W('c', '풀숲');
const QS: ListenQuestion[] = [{ answer: A, choices: [A, B, C] }, { answer: B, choices: [B, C, A] }];

const cards = (c: HTMLElement) => [...c.querySelectorAll('[data-testid="choice-card"]')];
const pickText = (c: HTMLElement, t: string) =>
  fireEvent.click(cards(c).find((el) => el.textContent?.includes(t))!);

test('보기 카드가 3장 뜬다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  expect(cards(container)).toHaveLength(3);
});

test('정답을 고르면 뜻풀이가 화면에 나온다 — 불변식 1(S4)', () => {
  const { container, getByText } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  expect(getByText(/시냇물의 뜻이에요/)).toBeTruthy();
});

test('오답을 골라도 "틀렸어요"가 안 나온다 — 오답 개념 없음(불변식 2)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '둥지');
  expect(container.textContent).not.toMatch(/틀렸|오답|실패|아니에요/);
});

test('오답 2번이면 보기가 3 → 2로 준다 (지원 2단계)', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => !el.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());
  expect(cards(container)).toHaveLength(2);
});

test('보기가 줄어도 정답 카드는 남는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => !el.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong());
  expect(container.textContent).toContain('시냇물');
});

test('정답을 맞히면 다음 문항으로 넘어간다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(container.querySelector('[data-testid="q-index"]')!.textContent).toContain('2');
});

test('다음 문항에서 지원 단계가 처음으로 돌아간다 — 앞 문항의 실수가 따라오지 않는다', () => {
  const { container } = render(<ListenAndFind questions={QS} />);
  const wrong = () => cards(container).find((el) => !el.textContent?.includes('시냇물'))!;
  fireEvent.click(wrong());
  fireEvent.click(wrong()); // 보기 2장으로 줄어든 상태
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(cards(container)).toHaveLength(3);
});

test('마지막 문항을 맞히면 onAllDone이 불린다', () => {
  const onAllDone = vi.fn();
  const { container } = render(<ListenAndFind questions={QS} onAllDone={onAllDone} />);
  pickText(container, '시냇물');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  pickText(container, '둥지');
  fireEvent.click(container.querySelector('[data-testid="next-question"]')!);
  expect(onAllDone).toHaveBeenCalled();
});

test('문항이 없으면 아무것도 그리지 않는다', () => {
  const { container } = render(<ListenAndFind questions={[]} />);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});
