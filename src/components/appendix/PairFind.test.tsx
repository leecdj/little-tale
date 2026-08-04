import { test, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { PairFind } from './PairFind';
import type { WordEntry } from '@/lib/appendix/appendixTypes';
import { getAppendixProgress, resetAppendixProgress } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string, partners: string[] = []): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: partners,
});
const CUE = W('a', '조개껍데기', ['b']);
const ANS = W('b', '사다리', ['a']);
const OTHERS = [W('c', '옹기종기'), W('d', '덩그러니')];

const setup = () => render(<PairFind pair={[CUE, ANS]} others={OTHERS} />);

test('제시어와 보기 세 개가 놓인다', () => {
  const { container, getByTestId } = setup();
  expect(getByTestId('pair-cue').textContent).toBe('조개껍데기');
  expect(container.querySelectorAll('[data-testid="pair-choice"]')).toHaveLength(3);
});

test('정답을 고르면 왜 짝인지 말해준다 — 맞혔다고 넘기면 관계를 못 배운다', () => {
  const { container, getByText } = setup();
  const right = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('사다리'))!;
  fireEvent.click(right);
  expect(getByText(/같은 장면에서 만난 짝꿍/)).toBeTruthy();
});

test('정답이면 그 슬롯이 풀린 것으로 기록된다 — 무대가 자란다', () => {
  const { container } = setup();
  const right = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('사다리'))!;
  fireEvent.click(right);
  expect(getAppendixProgress().solvedSlots).toContain(3);
});

test('오답은 벌이 아니다 — 부정 문구도 없고 슬롯도 안 닫힌다', () => {
  const { container, queryByText } = setup();
  const wrong = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('옹기종기'))!;
  fireEvent.click(wrong);
  expect(queryByText(/같은 장면에서 만난 짝꿍/)).toBeNull();
  expect(getAppendixProgress().solvedSlots).not.toContain(3);
  expect(container.textContent).not.toMatch(/틀렸|아니야|다시 해/);
});

test('맞힌 뒤에는 더 못 누른다 — 정답 화면이 뒤집히지 않는다', () => {
  const { container } = setup();
  const right = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('사다리'))!;
  fireEvent.click(right);
  for (const b of container.querySelectorAll('[data-testid="pair-choice"]')) {
    expect((b as HTMLButtonElement).disabled).toBe(true);
  }
});

test('낱말마다 그림이 걸린다 — 글자를 못 읽는 4세의 두 번째 단서', () => {
  const { container } = setup();
  const srcs = [...container.querySelectorAll('img')].map((i) => i.getAttribute('src'));
  expect(srcs).toContain('/assets/appendix/a.webp');
  expect(srcs).toContain('/assets/appendix/b.webp');
});
