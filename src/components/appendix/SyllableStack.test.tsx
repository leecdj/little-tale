import { test, expect, afterEach, vi } from 'vitest';

/** jsdom엔 오디오 재생이 없다(`HTMLMediaElement.play` 미구현) — 훅째로 대역(`ListenAndFind.test`와 같은 방식). */
const playSpy = vi.fn();
vi.mock('@/hooks/useAppendixAudio', () => ({
  /* 🔴 `prewarm` 도 내준다 — 2026-10-07에 미리 굽기가 붙었다(편집장 ⑤).
     모의가 그 열쇠를 빠뜨리면 **컴포넌트가 마운트에서 터진다**(실제로 50건이 그렇게 빨개졌다).
     데운 내용은 여기서 안 센다 — 미리 굽기의 계약은 `useAppendixAudio` 쪽 테스트가 본다. */
  useAppendixAudio: () => ({
    play: (...args: unknown[]) => { playSpy(...args); return Promise.resolve(); },
    prewarm: () => Promise.resolve(),
  }),
}));
import { render, cleanup, fireEvent } from '@testing-library/react';
import { SyllableStack } from './SyllableStack';
import type { AppendixWordSet, WordEntry } from '@/lib/appendix/appendixTypes';
import { getAppendixProgress, resetAppendixProgress , solvedWordsIn } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); playSpy.mockClear(); });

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

/** 🔊 그림 옆 스피커 — 그림이 "무엇"을 보여주고 버튼이 그 이름을 말한다(형제 슬롯의 듣기와 같은 계약). */
test('스피커를 누르면 지금 세우는 낱말을 읽어준다', () => {
  const { container } = setup();
  fireEvent.click(container.querySelector('[data-testid="speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('조약돌');
});

test('렌더만으로는 소리가 없다 — 부록 침묵 규율(소리는 버튼을 눌러야만)', () => {
  setup();
  expect(playSpy).not.toHaveBeenCalled();
});

test('다음 낱말로 넘어가면 스피커도 그 낱말을 말한다', () => {
  const { container } = setup();
  solve(container);
  playSpy.mockClear();
  fireEvent.click(container.querySelector('[data-testid="next-word"]')!);
  fireEvent.click(container.querySelector('[data-testid="speak"]')!);
  expect(playSpy).toHaveBeenCalledWith('둥지');
});

/** 🔴 폰에서 그림은 **완성 보상**이다(편집장 결정 1-B · 2026-08-07) — 놀이 중 단서는 스피커가 맡는다. */
test('폰: 놀이 중엔 그림이 없고, 다 세우면 보상으로 나타난다 — 스피커는 물러난다', () => {
  const { container } = render(
    <SyllableStack wordSet={SET([W('a', '조약돌'), W('b', '둥지')])} seed="k" roomy={false} />,
  );
  expect(container.querySelector('[data-testid="stack-word-art"]')).toBeNull();
  expect(container.querySelector('[data-testid="speak"]')).toBeTruthy();
  solve(container);
  expect(container.querySelector('[data-testid="stack-word-art"]')).toBeTruthy();
  expect(container.querySelector('[data-testid="speak"]')).toBeNull();
});

/** 넓은 페이지는 자리가 있어 놀이 중에도 그림이 그대로다(1-B는 폰 한정). */
test('넓은 페이지: 놀이 중에도 그림이 보인다', () => {
  const { container } = setup();
  expect(container.querySelector('[data-testid="stack-word-art"]')).toBeTruthy();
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

/** 6음절(바스락바스락)은 폰에서 조각 줄이 두 줄로 접혀 페이지를 32px 뚫었다(실측 2026-08-07) — 밀도 분기를 잠근다. */
test('폰 6음절 판은 조각 틈·폭을 한 치수 접는다 — 한 줄 유지', () => {
  const { container } = render(
    <SyllableStack wordSet={SET([W('a', '바스락바스락'), W('b', '둥지')])} seed="k" roomy={false} />,
  );
  const piece = container.querySelector('[data-testid="stack-piece"]')!;
  expect(piece.closest('ul')!.className).toContain('gap-1.5');
  expect(piece.className).toContain('min-w-[2.9rem]');
  // 보통 판(≤5조각)은 종전 밀도 그대로다
  const { container: normal } = render(
    <SyllableStack wordSet={SET([W('c', '조약돌'), W('d', '둥지')])} seed="k" roomy={false} />,
  );
  const normalPiece = normal.querySelector('[data-testid="stack-piece"]')!;
  expect(normalPiece.closest('ul')!.className).toContain('gap-2');
  /* 보통 판은 세로 폰에서 한 치수 크다(2026-08-14 · 편집장 "+10%") — 6조각 판(2.9rem)보다
     확실히 넓다는 것이 이 테스트의 계약이고, 그 관계는 그대로다. */
  expect(normalPiece.className).toContain('min-w-[3.6rem]');
});

test('두 음절 이상인 낱말이 하나도 없으면 아무것도 그리지 않는다 — 빈 판을 세우지 않는다', () => {
  const { container } = render(<SyllableStack wordSet={SET([W('a', '돌')])} seed="k" />);
  expect(container.querySelector('[data-testid="syllable-stack"]')).toBeNull();
});
