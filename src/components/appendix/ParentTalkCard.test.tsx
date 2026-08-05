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

const pick = (c: HTMLElement, i: number) =>
  fireEvent.click(c.querySelectorAll('[data-testid="pick-word"]')[i]);

test('오늘의 낱말 다섯이 고를 수 있게 서 있다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.querySelectorAll('[data-testid="today-word"]')).toHaveLength(5);
  expect(container.querySelectorAll('[data-testid="pick-word"]')).toHaveLength(5);
});

/**
 * 🔴 이 장의 핵심 계약 — **고르기 전에는 질문이 없다.**
 * 미리 띄워 두면 아이가 고르는 일이 장식이 되고 부모는 이미 뜬 질문을 읽어 버린다.
 */
test('고르기 전에는 질문이 뜨지 않는다 — 아이가 여는 것이다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeNull();
  expect(container.textContent).not.toContain('떠올리기');
});

test('낱말을 고르면 그 낱말의 질문 하나가 열린다 — 한 화면에 하나만', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeTruthy();
  expect(container.textContent).toContain('떠올리기');
  // 세 개가 한꺼번에 서지 않는다 — 그게 이 장이 폰에서 넘치던 이유였다
  expect(container.textContent).not.toContain('상상하기');
  expect(container.textContent).not.toContain('내 삶과 잇기');
});

test('낱말마다 다른 질문이 걸린다 — 다섯을 다 골라도 같은 말만 나오지 않는다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0);
  expect(container.textContent).toContain('떠올리기');
  pick(container, 1);
  expect(container.textContent).toContain('상상하기');
  pick(container, 2);
  expect(container.textContent).toContain('내 삶과 잇기');
});

test('아이 이름이 질문에 들어간다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 2); // '내 삶과 잇기' = 이름이 들어가는 질문
  expect(container.textContent).toContain('지우');
});

test('고른 낱말의 뜻이 부모에게 함께 보인다 — 부모가 설명해 줄 수 있어야 한다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0);
  expect(container.textContent).toContain('시냇물의 뜻이에요');
});

test('본문에 나온 낱말에만 "다시 읽기"가 붙는다 — 없는 쪽으로 보내지 않는다', () => {
  const onGoToPage = vi.fn();
  const { container } = render(<ParentTalkCard {...P({ onGoToPage })} />);
  pick(container, 0); // 시냇물 = 3쪽
  expect(container.querySelector('[data-testid="go-to-page-label"]')!.textContent).toContain('3쪽');
  pick(container, 2); // 풀숲 = 본문에 없다
  expect(container.querySelector('[data-testid="go-to-page"]')).toBeNull();
});

test('다시 읽기를 누르면 그 쪽으로 보낸다 — 부모가 다시 읽어준다(§1.2 반복 읽기)', () => {
  const onGoToPage = vi.fn();
  const { container } = render(<ParentTalkCard {...P({ onGoToPage })} />);
  pick(container, 0);
  fireEvent.click(container.querySelector('[data-testid="go-to-page"]')!);
  expect(onGoToPage).toHaveBeenCalledWith(3);
});

test('채점 요소가 없다 — 고르는 데 정답이 없다(스펙 §3.5)', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 3);
  expect(container.textContent).not.toMatch(/정답|점수|틀렸|맞혔/);
  expect(container.querySelector('[data-testid="choice-card"]')).toBeNull();
});

test('본문이 없으면 쪽 링크가 하나도 없다 — 복원 경로에서 죽지 않는다', () => {
  const { container } = render(<ParentTalkCard {...P({ pages: [], onGoToPage: vi.fn() })} />);
  expect(container.querySelectorAll('[data-testid="today-word"]')).toHaveLength(5);
  pick(container, 0);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeTruthy();
  expect(container.querySelector('[data-testid="go-to-page"]')).toBeNull();
});
