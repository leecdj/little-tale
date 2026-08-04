import { test, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { SyllableStack } from './SyllableStack';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';
import { getAppendixProgress, resetAppendixProgress } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: `${word}의 뜻이에요.`,
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const SET = (ws: WordEntry[]): AppendixWordSet => ({ distinctive: ws, universal: [], all: ws });
const setup = () => render(<SyllableStack wordSet={SET([W('a', '조약돌'), W('b', '둥지')])} seed="k" />);

/** 조각을 정답 순서대로 눌러 완성시킨다. */
function solve(container: HTMLElement) {
  const target = '조약돌'.split('');
  for (const syl of target) {
    const btn = [...container.querySelectorAll('[data-testid="stack-piece"]')]
      .find((b) => b.textContent === syl && (b as HTMLButtonElement).disabled === false)!;
    fireEvent.click(btn);
  }
}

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

test('완성하면 그 슬롯이 풀린 것으로 기록된다 — 무대가 자란다', () => {
  const { container } = setup();
  solve(container);
  expect(getAppendixProgress().solvedSlots).toContain(3);
  expect(getAppendixProgress().solvedWordIds).toContain('a');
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

test('완성 순간 연출이 터진다 — 하네스가 세는 data-fx', () => {
  const { container } = setup();
  solve(container);
  expect(container.querySelectorAll('[data-fx="burst"]').length).toBeGreaterThan(0);
});

test('완성 뒤에는 조각이 잠긴다 — 완성 화면이 뒤집히지 않는다', () => {
  const { container } = setup();
  solve(container);
  for (const b of container.querySelectorAll('[data-testid="stack-piece"]')) {
    expect((b as HTMLButtonElement).disabled).toBe(true);
  }
});

test('3음절 이상 낱말이 없으면 아무것도 그리지 않는다 — 빈 판을 세우지 않는다', () => {
  const { container } = render(<SyllableStack wordSet={SET([W('a', '둥지')])} seed="k" />);
  expect(container.querySelector('[data-testid="syllable-stack"]')).toBeNull();
});
