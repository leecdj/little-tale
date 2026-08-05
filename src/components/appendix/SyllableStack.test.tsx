import { test, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { SyllableStack } from './SyllableStack';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';
import { getAppendixProgress, resetAppendixProgress , solvedWordsIn } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const SET = (ws: WordEntry[]): AppendixWordSet => ({ distinctive: ws, universal: [], all: ws });
const setup = () => render(<SyllableStack wordSet={SET([W('a', '조약돌'), W('b', '둥지')])} seed="k" />);

/** 조각을 정답 순서대로 눌러 완성시킨다. */
function solveWord(container: HTMLElement, word: string) {
  for (const syl of word.split('')) {
    const btn = [...container.querySelectorAll('[data-testid="stack-piece"]')]
      .find((b) => b.textContent === syl && (b as HTMLButtonElement).disabled === false)!;
    fireEvent.click(btn);
  }
}
const solve = (container: HTMLElement) => solveWord(container, '조약돌');

test('빈칸이 음절 수만큼 서고 조각도 그만큼 흩어진다', () => {
  const { container } = setup();
  expect(container.querySelectorAll('[data-testid="stack-hole"]')).toHaveLength(3);
  expect(container.querySelectorAll('[data-testid="stack-piece"]')).toHaveLength(3);
});

test('조각이 원래 순서대로 놓여 있지 않다 — 왼쪽부터 그냥 누르면 되는 판이 아니다', () => {
  const { container } = setup();
  const shown = [...container.querySelectorAll('[data-testid="stack-piece"]')].map((b) => b.textContent);
  expect(shown.join('')).not.toBe('조약돌');
});

test('순서대로 누르면 완성되고 뜻이 뜬다', () => {
  const { container, getByText } = setup();
  solve(container);
  expect(getByText('조약돌의 뜻이에요.')).toBeTruthy();
});

/**
 * 🔴 이 장은 **다섯 낱말**을 차례로 세운다(편집장 결정 2026-08-06). 낱말 하나를 세우면
 *    그 낱말만 기록되고, **마지막 낱말을 세워야** 장이 닫힌다.
 */
test('낱말 하나를 세우면 그 낱말만 기록된다 — 장은 아직 안 끝났다', () => {
  const { container } = setup();
  solve(container);
  expect(solvedWordsIn(getAppendixProgress(), 3)).toContain('a');
  expect(getAppendixProgress().solvedSlots).not.toContain(3);
  expect(container.querySelector('[data-testid="next-word"]')!.textContent).toBe('다음');
});

test('다음을 누르면 두 번째 낱말 판이 선다 — "하나만 되던" 자리', () => {
  const { container } = setup();
  solve(container);
  fireEvent.click(container.querySelector('[data-testid="next-word"]')!);
  expect(container.querySelectorAll('[data-testid="stack-hole"]')).toHaveLength(2); // 둥지
  expect([...container.querySelectorAll('[data-testid="stack-piece"]')].map((b) => b.textContent).sort())
    .toEqual(['둥', '지']);
});

test('마지막 낱말까지 세워야 장이 닫힌다', () => {
  const { container } = setup();
  solve(container);
  fireEvent.click(container.querySelector('[data-testid="next-word"]')!);
  solveWord(container, '둥지');
  expect(container.querySelector('[data-testid="next-word"]')!.textContent).toBe('다 했어요');
  fireEvent.click(container.querySelector('[data-testid="next-word"]')!);
  expect(getAppendixProgress().solvedSlots).toContain(3);
  expect(solvedWordsIn(getAppendixProgress(), 3)).toEqual(['a', 'b']);
});

/** 🔴 그림이 **판 안에** 있다 — 무엇을 세우는 중인지 글 못 읽는 아이도 알아야 한다. */
test('푸는 동안에도 그 낱말 그림이 보인다', () => {
  const { container } = setup();
  const art = container.querySelector('[data-testid="stack-word-art"]')!;
  expect(art.getAttribute('src')).toContain('/a.webp');
});

test('틀린 조각은 벌이 없다 — 빈칸이 그대로고 부정 문구도 없다', () => {
  const { container } = setup();
  const wrong = [...container.querySelectorAll('[data-testid="stack-piece"]')]
    .find((b) => b.textContent !== '조')! as HTMLButtonElement;
  fireEvent.click(wrong);
  expect(container.querySelectorAll('[data-filled="true"]')).toHaveLength(0);
  expect(container.textContent).not.toMatch(/틀렸|아니야|다시 해|실패/);
  expect(getAppendixProgress().solvedSlots).not.toContain(3);
});

test('틀린 조각은 흔들리기만 한다 — 사라지거나 잠기지 않는다', () => {
  const { container } = setup();
  const wrong = [...container.querySelectorAll('[data-testid="stack-piece"]')]
    .find((b) => b.textContent !== '조')! as HTMLButtonElement;
  fireEvent.click(wrong);
  expect(wrong.className).toContain('animate-wiggle');
  expect(wrong.disabled).toBe(false);
});

/**
 * 🔴 **파티클(BurstFx)을 뺐다**(결정 1-B · 2026-08-06). 아이가 안 건드려도 화면이 튀는 것을
 *    이 개편에서 전부 없앴고, 그 층은 절대 위치라 늘어나지 않는 종이의 스크롤 범위를 96px
 *    늘리고 있었다(실측). 완성은 낭독 1회 + 낱말·뜻 패널이 말한다.
 */
test('완성해도 파티클이 터지지 않는다 — 저 혼자 움직이는 것 0', () => {
  const { container } = setup();
  solve(container);
  expect(container.querySelectorAll('[data-fx="burst"]')).toHaveLength(0);
  expect(container.querySelector('[data-testid="next-word"]')).toBeTruthy();
});

test('완성 뒤에는 조각이 잠긴다 — 완성 화면이 뒤집히지 않는다', () => {
  const { container } = setup();
  solve(container);
  for (const b of container.querySelectorAll('[data-testid="stack-piece"]')) {
    expect((b as HTMLButtonElement).disabled).toBe(true);
  }
});

test('두 음절 이상인 낱말이 하나도 없으면 아무것도 그리지 않는다 — 빈 판을 세우지 않는다', () => {
  const { container } = render(<SyllableStack wordSet={SET([W('a', '돌')])} seed="k" />);
  expect(container.querySelector('[data-testid="syllable-stack"]')).toBeNull();
});
