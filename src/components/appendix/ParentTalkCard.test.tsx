import { test, expect, afterEach, vi } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { ParentTalkCard } from './ParentTalkCard';
import type { WordEntry } from '@/lib/appendix/appendixTypes';
import { getAppendixProgress, resetAppendixProgress, solvedWordsIn } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const MIMETIC = (id: string, word: string): WordEntry => ({ ...W(id, word), pos: '의태어' });
const ADV = (id: string, word: string): WordEntry => ({ ...W(id, word), pos: '부사' });
const EXCL = (id: string, word: string): WordEntry => ({ ...W(id, word), pos: '감탄사' });
/** 품사가 갈래를 정하므로(`kindForPos`) 셋이 다 나오게 섞어 둔다 — 명사·의태어·부사. */
const WORDS = [W('a', '시냇물'), W('b', '둥지'), MIMETIC('c', '찰방찰방'), ADV('d', '도무지'), EXCL('e', '고마워')];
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
  expect(container.textContent).not.toContain('찾아오기');
});

test('낱말을 고르면 그 낱말의 심부름 하나가 열린다 — 한 화면에 하나만', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0);
  expect(container.querySelector('[data-testid="picked-talk"]')).toBeTruthy();
  expect(container.textContent).toContain('찾아오기');
  // 세 개가 한꺼번에 서지 않는다 — 그게 이 장이 폰에서 넘치던 이유였다
  expect(container.textContent).not.toContain('해 보기');
  expect(container.textContent).not.toContain('이야기하기');
});

/**
 * 🔴 갈래는 **품사**가 정한다(2026-08-06). 종전엔 고른 자리(`pickedAt % 3`)로 돌렸는데,
 *    그러면 `찰방찰방`(소리)에 "집에서 찾아와 볼까?"가 걸린다.
 */
test('품사가 갈래를 고른다 — 명사는 찾아오기, 의태어는 해 보기', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  pick(container, 0); // 시냇물 = 명사
  expect(container.textContent).toContain('찾아오기');
  expect(container.textContent).toContain('찾아와 볼까');
  pick(container, 2); // 찰방찰방 = 의태어
  expect(container.textContent).toContain('해 보기');
  expect(container.textContent).toContain('흉내를 한 번');
  expect(container.textContent).not.toContain('찾아와 볼까');
});

/** 🔴 되돌아가기 방지 — 인출 시험 문구가 이 장에 다시 서면 안 된다. */
test('정답이 있는 질문을 하지 않는다 — "어디서 나왔는지 기억나?" 금지', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  for (let i = 0; i < 5; i++) {
    pick(container, i);
    expect(container.textContent).not.toMatch(/기억나|어디서 나왔|무슨 뜻/);
  }
});

test('아이 이름이 질문에 들어간다', () => {
  const { container } = render(<ParentTalkCard {...P()} />);
  /* 🔴 이름이 실리는 갈래는 **감탄사**뿐이다(감사 EDU-P0-004 이후) — 부사는
     `"도무지"라는 말, 언제 쓰면 좋을까?`로 가서 이름 자리가 없다. */
  pick(container, 4); // 고마워 = 감탄사 → 이야기하기
  expect(container.textContent).toContain('지우');
});

/** 🔴 부록의 끝(결정 3-A) — 정답이 없는 장이라 **참여가 곧 완주**다. */
test('낱말을 하나라도 고르면 이 장이 완주로 기록된다 — 부록에 끝이 생긴다', () => {
  const { container } = render(<ParentTalkCard {...P()} slotIndex={4} />);
  expect(getAppendixProgress().solvedSlots).not.toContain(4);
  pick(container, 0);
  expect(getAppendixProgress().solvedSlots).toContain(4);
  expect(solvedWordsIn(getAppendixProgress(), 4)).toContain('a');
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
