import { test, expect, afterEach } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { AppendixStage } from './AppendixStage';
import type { WordEntry } from '@/lib/appendix/appendixTypes';
import { markSlotSolved, markWordSolved, resetAppendixProgress, setActiveWord } from '@/lib/appendix/appendixBus';

afterEach(() => { cleanup(); resetAppendixProgress(); });

const W = (id: string, word: string): WordEntry => ({
  id, word, role: 'distinctive', pos: '명사', gloss: '뜻이에요.',
  syllables: word.split(''), onsetKey: word[0], partnerIds: [],
});
const WORDS = [W('a', '졸졸졸'), W('b', '둥지'), W('c', '풀숲'), W('d', '주먹'), W('e', '다행')];

test('낱말 다섯 개가 전부 무대에 놓인다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} />);
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(5);
});

test('성장 단계가 낱말마다 data 속성으로 드러난다 — 무대가 곧 진행 표시다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={3} />);
  for (const el of container.querySelectorAll('[data-testid="stage-word"]')) {
    expect(el.getAttribute('data-grown')).toBe('3');
  }
});

test('성장 단계는 1~5로 잘린다 — 범위 밖 값이 와도 깨지지 않는다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={99} />);
  expect(container.querySelector('[data-testid="stage-word"]')!.getAttribute('data-grown')).toBe('5');
});

test('낱말이 없으면 무대를 그리지 않는다 — 빈 무대는 무엇이 잘못됐는지 안 보여준다', () => {
  const { container } = render(<AppendixStage words={[]} slot={1} grownUpTo={1} />);
  expect(container.querySelector('[data-testid="appendix-stage"]')).toBeNull();
});

/**
 * ⚠️ 옛 테스트("테마 배경을 쓴다 — 신규 이미지 0")는 **결정이 뒤집혀 지웠다**(2026-08-04).
 * 테마 배경 한 장을 흰 막 아래 깔면 다섯 장을 넘겨도 그림이 안 바뀌고 거의 안 보인다 —
 * 편집장 반려. 지금은 장마다 다른 여정 삽화를 쓴다.
 */
test('장마다 다른 여정 삽화가 걸린다 — 배경 한 장 반복이 사라진 자리', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={3} grownUpTo={1} />);
  const img = container.querySelector<HTMLImageElement>('[data-testid="journey-art"] img')!;
  expect(img.getAttribute('src')).toBe('/assets/appendix/journey-3.webp');
});

/**
 * 🔴 계약이 뒤집혔다(2026-08-05). 종전엔 **넘겨 지나가기만 해도** 앞 칸이 `done`이었다.
 *    그러면 아무것도 안 한 아이의 레일이 다 끝낸 아이의 레일과 같아진다 — 무대(`stageGrowth`)는
 *    이미 "슬롯 번호가 아니라 **푼 만큼**"으로 교정돼 있었고(§4.1), 레일만 옛 규율에 남아 있었다.
 *    이제 불은 **실제로 끝낸 칸만** 켜진다. 그래야 색이 성취를 뜻하고, 꺼진 칸이 잠금을 말한다.
 */
test('여정 레일: 넘겨 지나가는 것만으로는 불이 안 켜진다 — 지금 칸은 자세로만 표시', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={3} grownUpTo={1} />);
  const steps = [...container.querySelectorAll('[data-testid="rail-step"]')];
  expect(steps).toHaveLength(5);
  expect(steps.map((s) => s.getAttribute('data-state')))
    .toEqual(['todo', 'todo', 'now', 'todo', 'todo']);
});

test('여정 레일: 끝낸 칸에만 불이 켜진다 — 무지개는 모으는 것이다', () => {
  markSlotSolved(1);
  markSlotSolved(2);
  const { container } = render(<AppendixStage words={WORDS} slot={4} grownUpTo={1} />);
  const steps = [...container.querySelectorAll('[data-testid="rail-step"]')];
  expect(steps.map((s) => s.getAttribute('data-state')))
    .toEqual(['done', 'done', 'todo', 'now', 'todo']);
  // 켜진 칸만 색이 박힌다 — 꺼진 칸은 인라인 색이 없다(중립 토큰).
  expect(steps[0].getAttribute('style')).toContain('background-color');
  expect(steps[2].getAttribute('style') ?? '').not.toContain('background-color');
});

test('레일은 그 장의 이름을 말한다 — 머리글과 같은 한 이름', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} />);
  const steps = [...container.querySelectorAll('[data-testid="rail-step"]')];
  expect(steps.map((s) => s.textContent))
    .toEqual(['1듣고 찾기', '2뜻 알기', '3글자 쌓기', '4기억하기', '5질문하기']);
});

test('지금 찾는 낱말은 무대에서 자리가 빈다 — 소리 없이 "저게 지금 저기 있다"를 말한다', () => {
  setActiveWord('b');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} linked />);
  const active = container.querySelector('[data-active="true"]')!;
  expect(active.textContent).toBe('둥지');
  expect(active.className).toContain('border-dashed');
  expect(container.querySelectorAll('[data-active="true"]')).toHaveLength(1);
});

test('맞힌 낱말은 색이 찬다 — 무대가 곧 진행 표시다(§4.1)', () => {
  markWordSolved('a'); markWordSolved('c');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} linked />);
  expect(container.querySelectorAll('[data-solved="true"]')).toHaveLength(2);
});

test('linked가 아니면 버스 상태를 무시한다 — 슬롯 2~5 무대는 활동이 없다', () => {
  setActiveWord('b'); markWordSolved('a');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} />);
  expect(container.querySelector('[data-active="true"]')).toBeNull();
  expect(container.querySelector('[data-solved="true"]')).toBeNull();
});

/**
 * 스펙 §4.1 슬롯 1 = "작고 흐린 **실루엣** → 또렷해짐".
 * 회귀 대상: `opacity-60`만 걸어 두면 글자가 그대로 읽혀 낱말을 만나는 사건이 사라진다
 * (편집장 QA 2026-08-04 — "왜 왼쪽에 미리 단어가 있는거야").
 */
test('슬롯 1에서 아직 못 만난 낱말은 흐려서 못 읽는다 — 미리 보여주면 만나는 사건이 사라진다', () => {
  markWordSolved('a');
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={1} linked />);
  const byId = (id: string) => container.querySelector(`[data-testid="stage-word"][data-solved="${id === 'a'}"]`)!;
  // 맞힌 낱말은 또렷하다
  expect(byId('a').getAttribute('data-revealed')).toBe('true');
  // 아직 못 만난 낱말은 흐림이 걸린다 — 글자 span에만
  const hidden = [...container.querySelectorAll('[data-revealed="false"]')];
  expect(hidden.length).toBe(4);
  for (const el of hidden) {
    expect(el.querySelector('[data-testid="stage-word-text"]')!.className).toContain('blur-');
  }
});

test('슬롯 1을 마치면 다섯 낱말이 전부 또렷해진다 — 슬롯 2는 이미 만난 낱말이다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={2} />);
  expect(container.querySelectorAll('[data-revealed="true"]')).toHaveLength(5);
  expect(container.querySelector('[data-revealed="false"]')).toBeNull();
});

/**
 * 폰은 한 리프에 무대와 활동이 같이 들어간다. 삽화까지 담으면 활동이 페이지 밖으로 나간다
 * (브라우저 실측 2026-08-04 · 아이폰 390: +216~432px). 레일만 남긴다.
 */
test('compact면 레일만 남고 삽화·낱말 무대는 접힌다 — 폰에서 활동이 페이지를 넘던 자리', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={2} compact />);
  expect(container.querySelector('[data-testid="journey-rail"]')).not.toBeNull();
  expect(container.querySelector('[data-testid="journey-art"]')).toBeNull();
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(0);
});

test('compact가 아니면 삽화와 낱말 무대가 그대로 선다 — 데스크탑은 접지 않는다', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={2} grownUpTo={2} />);
  expect(container.querySelector('[data-testid="journey-art"]')).not.toBeNull();
  expect(container.querySelectorAll('[data-testid="stage-word"]')).toHaveLength(5);
});

test('낱말 테두리는 조각 토큰 색이다 — 새 hex 발명 0 (DESIGN.md §0-1)', () => {
  const { container } = render(<AppendixStage words={WORDS} slot={1} grownUpTo={5} />);
  const first = container.querySelector<HTMLElement>('[data-testid="stage-word"]')!;
  expect(first.style.borderColor).toContain('var(--');
});
