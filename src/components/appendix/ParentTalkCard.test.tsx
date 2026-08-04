import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ParentTalkCard } from './ParentTalkCard';
import type { WordEntry } from '@/lib/appendix/appendixTypes';

afterEach(() => cleanup());

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '시냇물'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];
const PAGES = [{ number: 3, content: '졸졸졸 시냇물이 흘렀어요.' }, { number: 5, content: '둥지가 기울었어요.' }];

const P = (o = {}) => ({ words: WORDS, authorName: '지우', pages: PAGES, ...o });

test('CROWD 질문 세 개가 보인다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.textContent).toContain('떠올리기');
  expect(container.textContent).toContain('상상하기');
  expect(container.textContent).toContain('내 삶과 잇기');
});

test('아이 이름이 질문에 들어간다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.textContent).toContain('지우');
});

test('오늘의 낱말 다섯이 뜻과 함께 나온다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.querySelectorAll('[data-testid="today-word"]')).toHaveLength(5);
  expect(container.textContent).toContain('시냇물의 뜻이에요');
});

test('본문에 나온 낱말만 "쪽 보기"가 붙는다 — 없는 쪽으로 보내지 않는다', () => {
  const onGoToPage = vi.fn();
  const { container } = render(<ParentTalkCard {...P({ onGoToPage })} />);
  const links = container.querySelectorAll('[data-testid="go-to-page"]');
  expect(links).toHaveLength(2); // 시냇물(3쪽) · 둥지(5쪽)만
  expect(links[0].textContent).toContain('3쪽');
});

test('쪽 보기를 누르면 그 쪽으로 보낸다 — 부모가 다시 읽어준다(§1.2 반복 읽기)', () => {
  const onGoToPage = vi.fn();
  const { container } = render(<ParentTalkCard {...P({ onGoToPage })} />);
  fireEvent.click(container.querySelector('[data-testid="go-to-page"]')!);
  expect(onGoToPage).toHaveBeenCalledWith(3);
});

test('채점 요소가 없다 — 정답·점수·틀림이 화면에 없다(스펙 §3.5)', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.textContent).not.toMatch(/정답|점수|틀렸|맞혔/);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});

test('본문이 없으면 쪽 링크가 하나도 없다 — 복원 경로에서 죽지 않는다', () => {
  const { container } = render(<ParentTalkCard {...P({ pages: [], onGoToPage: vi.fn() })} />);
  expect(container.querySelectorAll('[data-testid="today-word"]')).toHaveLength(5);
  expect(container.querySelector('[data-testid="go-to-page"]')).toBeNull();
});
